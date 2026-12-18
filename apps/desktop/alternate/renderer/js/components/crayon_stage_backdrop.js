/**
 * GhostShell 2.0 — Textured Child-Illustration Hand-Drawn Crayon Backdrop (`crayon_stage_backdrop.js`)
 *
 * Procedurally renders a warm, tactile, storybook wax-crayon illustration & pattern
 * onto a HiDPI `<canvas>` tailored to each companion's color palette and theme.
 *
 * Visual layers:
 *  1. Heavy cold-press drawing paper with multi-octave fiber & dimple tooth.
 *  2. Soft angled wax-crayon sky coloring-in washes skipping naturally over paper valleys.
 *  3. Rolling hand-colored crayon hills & meadow horizon so the companion stands grounded
 *     without any floating synthetic pedestal saucer.
 *  4. Per-character hand-drawn child-illustration pattern motifs (wobbly 5-point stars,
 *     puffy crayon clouds, sunburst/crescent moon, spiral swirls, squiggles, and archetype
 *     doodles such as blossoms, leaves, flames, waves, bolts, or sparkles).
 */

import { resolveShellPastelPalette } from '../shimeji_catalog.js';

const CANVAS_W = 840;
const CANVAS_H = 480;
const CACHE_LIMIT = 24;
const backdropDataUrlCache = new Map();

/* --------------------------------------------------------- Color Helpers */

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function hexToRgb(hex) {
  const clean = String(hex || '').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return { r: 99, g: 102, b: 241 };
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  };
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) * 0.5;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }
  return { h, s: s * 100, l: l * 100 };
}

function hslToRgb(h, s, l) {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let r1 = 0;
  let g1 = 0;
  let b1 = 0;
  if (hn < 60) {
    r1 = c; g1 = x; b1 = 0;
  } else if (hn < 120) {
    r1 = x; g1 = c; b1 = 0;
  } else if (hn < 180) {
    r1 = 0; g1 = c; b1 = x;
  } else if (hn < 240) {
    r1 = 0; g1 = x; b1 = c;
  } else if (hn < 300) {
    r1 = x; g1 = 0; b1 = c;
  } else {
    r1 = c; g1 = 0; b1 = x;
  }
  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

function rgbCss(rgb, alpha = 1) {
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1).toFixed(3)})`;
}

function mixRgb(a, b, t) {
  const k = clamp(t, 0, 1);
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

/**
 * Derives a cohesive 7-crayon storybook palette + motif family for any companion shell.
 */
export function deriveCharacterCrayonTheme(shell) {
  const basePal = resolveShellPastelPalette(shell);
  const accentRgb = hexToRgb(basePal.accentHex);
  const pastelRgb = hexToRgb(basePal.pastelBgHex);
  const { h, s } = rgbToHsl(accentRgb.r, accentRgb.g, accentRgb.b);
  const satBoost = clamp(s, 38, 78);

  // Warm cream drawing paper gently tinted toward the character's pastel & accent hue
  const creamPaper = { r: 247, g: 242, b: 231 };
  const hueTint = hslToRgb(h, Math.min(48, satBoost * 0.62), 82);
  const paperCenter = mixRgb(mixRgb(creamPaper, pastelRgb, 0.42), hueTint, 0.48);
  const paperEdge = hslToRgb(h, Math.min(44, satBoost * 0.56), 73);

  // Companion warm secondary hue (sunny ochre/apricot/rose/mint depending on primary hue)
  const warmHue = h >= 32 && h <= 78 ? (h + 108) % 360 : h >= 140 && h <= 265 ? 43 : (h + 44) % 360;
  const secondaryHue = (h + 325) % 360;

  const crayonSky = hslToRgb(h, clamp(satBoost * 0.58, 34, 62), 68);
  const crayonHillBack = hslToRgb((h + 12) % 360, clamp(satBoost * 0.54, 32, 58), 65);
  const crayonHillFront = hslToRgb((h + 352) % 360, clamp(satBoost * 0.62, 36, 64), 58);
  const crayonPrimary = hslToRgb(h, clamp(satBoost * 0.82, 46, 76), 41);
  const crayonWarm = hslToRgb(warmHue, 74, 58);
  const crayonSecondary = hslToRgb(secondaryHue, clamp(satBoost * 0.68, 42, 68), 55);
  const crayonCream = mixRgb({ r: 255, g: 252, b: 244 }, hslToRgb(h, 35, 93), 0.35);
  const crayonInk = hslToRgb(h, clamp(satBoost * 0.64, 34, 58), 27);

  const idBlob = `${shell?.id || ''} ${shell?.name || ''} ${shell?.theme?.name || ''}`.toLowerCase();
  const fullBlob = `${idBlob} ${shell?.bio || ''}`.toLowerCase();
  let motifFamily = 'sparkles';
  let celestial = 'sun';

  if (/lavender|blossom|sakura|aria|kaori|pink|orbi_pink|rose|thorn|couple/.test(idBlob)) {
    motifFamily = 'blossom';
    celestial = 'sun';
  } else if (/serpent|duelist|heiress|emerald|clover|forest|pip|herb/.test(idBlob)) {
    motifFamily = 'botanical';
    celestial = 'sun';
  } else if (/ignis|fire|flame|ember|crimson|oni|dragon/.test(fullBlob)) {
    motifFamily = 'ember';
    celestial = 'sun';
  } else if (/pirate|water|sea|ocean|wave|shark|jinbe|korra/.test(fullBlob)) {
    motifFamily = 'waves';
    celestial = 'sun';
  } else if (/cyber|ta|plugsuit|holo|mech|viper|thunder|bolt/.test(idBlob)) {
    motifFamily = 'bolts';
    celestial = 'sun';
  } else if (/witch|vesper|starlight|cosmic|singularity|moon|night|ghost/.test(fullBlob)) {
    motifFamily = 'stars_leaves';
    celestial = 'moon';
  }

  return {
    accentHex: basePal.accentHex,
    paperCenter,
    paperEdge,
    crayonSky,
    crayonHillBack,
    crayonHillFront,
    crayonPrimary,
    crayonWarm,
    crayonSecondary,
    crayonCream,
    crayonInk,
    motifFamily,
    celestial,
  };
}

/* ------------------------------------------------ Deterministic PRNG & Tooth */

function hashString(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || 'ghostshell');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createPrng(seed) {
  let s = seed >>> 0 || 123456789;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2i(ix, iy, seed) {
  let n = (Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041)) >>> 0;
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function valueNoise2D(x, y, seed) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2i(ix, iy, seed);
  const b = hash2i(ix + 1, iy, seed);
  const c = hash2i(ix, iy + 1, seed);
  const d = hash2i(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function buildPaperToothField(w, h, seed) {
  const field = new Float32Array(w * h);
  const s1 = seed ^ 0x9e3779b9;
  const s2 = seed ^ 0x85ebca6b;
  const s3 = seed ^ 0xc2b2ae35;
  for (let y = 0; y < h; y += 1) {
    const fiberRow = (valueNoise2D(0.15, y * 0.42, s3) - 0.5) * 0.12;
    for (let x = 0; x < w; x += 1) {
      const coarse = valueNoise2D(x * 0.085, y * 0.085, s1);
      const medium = valueNoise2D(x * 0.27, y * 0.27, s2);
      const fine = hash2i(x, y, s3);
      field[y * w + x] = clamp(coarse * 0.44 + medium * 0.34 + fine * 0.22 + fiberRow, 0, 1);
    }
  }
  return field;
}

/* ------------------------------------------------ Wax Crayon Brush Engine */

function createCrayonPainter(ctx, w, h, tooth, seed) {
  const wobbleSeed = seed ^ 0x27d4eb2f;
  const grainSeed = seed ^ 0x165667b1;

  function toothAt(x, y) {
    const ix = clamp(Math.round(x), 0, w - 1);
    const iy = clamp(Math.round(y), 0, h - 1);
    return tooth[iy * w + ix];
  }

  /**
   * Renders a polyline with realistic child hand-wobble and dry wax-crayon texture
   * that skips over valleys in the cold-press paper tooth.
   */
  function strokePolyline(points, rgb, width = 3.2, alpha = 0.85, wobbleAmp = 1.6) {
    if (!points || points.length < 2) return;
    ctx.fillStyle = rgbCss(rgb, 1);
    let distAcc = 0;

    for (let i = 0; i < points.length - 1; i += 1) {
      const [x0, y0] = points[i];
      const [x1, y1] = points[i + 1];
      const dx = x1 - x0;
      const dy = y1 - y0;
      const segLen = Math.hypot(dx, dy);
      if (segLen < 0.4) continue;
      const nx = -dy / segLen;
      const ny = dx / segLen;
      const steps = Math.max(1, Math.ceil(segLen / 1.15));

      for (let s = 0; s <= steps; s += 1) {
        const t = s / steps;
        const d = distAcc + t * segLen;
        const wob =
          (valueNoise2D(d * 0.045, i * 1.7, wobbleSeed) - 0.5) * 2 * wobbleAmp +
          (valueNoise2D(d * 0.16, i * 3.1 + 7, wobbleSeed) - 0.5) * wobbleAmp * 0.55;
        const cx = x0 + dx * t + nx * wob;
        const cy = y0 + dy * t + ny * wob;
        const radius = width * 0.5 * (0.86 + 0.28 * valueNoise2D(d * 0.09, 4.2, wobbleSeed));
        const nibSamples = Math.max(3, Math.ceil(width * 1.55));

        for (let k = 0; k < nibSamples; k += 1) {
          const r1 = hash2i(Math.round(d * 3) + k * 17, i * 31 + k, grainSeed);
          const r2 = hash2i(Math.round(d * 3) + k * 29 + 5, i * 19 + k, grainSeed);
          const ang = r1 * Math.PI * 2;
          const rad = Math.sqrt(r2) * radius;
          const px = cx + Math.cos(ang) * rad;
          const py = cy + Math.sin(ang) * rad;
          if (px < 0 || px >= w || py < 0 || py >= h) continue;

          const edgeFalloff = 1 - (rad / Math.max(0.5, radius)) * 0.42;
          const paperPeak = toothAt(px, py);
          // Wax catches on raised paper peaks and skips shallow paper valleys
          if (paperPeak * edgeFalloff + r1 * 0.18 > 0.36) {
            ctx.globalAlpha = clamp(alpha * (0.42 + paperPeak * 0.58) * edgeFalloff, 0.05, 0.96);
            const fleck = 1.15 + (paperPeak > 0.62 ? 0.65 : 0);
            ctx.fillRect(px - fleck * 0.5, py - fleck * 0.5, fleck, fleck);
          }
        }
      }
      distAcc += segLen;
    }
    ctx.globalAlpha = 1;
  }

  /**
   * Colors inside a 2D point-in-region predicate `(x, y) => boolean` using back-and-forth
   * angled parallel crayon strokes just like a child coloring with wax crayons.
   */
  function crayonHatchRegion(bounds, insideFn, rgb, opts = {}) {
    const angleDeg = opts.angleDeg ?? -22;
    const spacing = opts.spacing ?? 5.2;
    const strokeWidth = opts.width ?? 4.6;
    const alpha = opts.alpha ?? 0.52;
    const wobble = opts.wobble ?? 1.4;

    const rad = (angleDeg * Math.PI) / 180;
    const dirX = Math.cos(rad);
    const dirY = Math.sin(rad);
    const perpX = -dirY;
    const perpY = dirX;

    const cx = (bounds.minX + bounds.maxX) * 0.5;
    const cy = (bounds.minY + bounds.maxY) * 0.5;
    const halfDiag = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.55;

    let flip = false;
    for (let offset = -halfDiag; offset <= halfDiag; offset += spacing) {
      const ox = cx + perpX * offset;
      const oy = cy + perpY * offset;
      let seg = [];
      const step = 3.5;
      const start = flip ? halfDiag : -halfDiag;
      const end = flip ? -halfDiag : halfDiag;
      const delta = flip ? -step : step;

      for (let s = start; flip ? s >= end : s <= end; s += delta) {
        const px = ox + dirX * s;
        const py = oy + dirY * s;
        if (
          px >= bounds.minX &&
          px <= bounds.maxX &&
          py >= bounds.minY &&
          py <= bounds.maxY &&
          insideFn(px, py)
        ) {
          seg.push([px, py]);
        } else if (seg.length >= 2) {
          strokePolyline(seg, rgb, strokeWidth, alpha, wobble);
          seg = [];
        } else {
          seg = [];
        }
      }
      if (seg.length >= 2) {
        strokePolyline(seg, rgb, strokeWidth, alpha, wobble);
      }
      flip = !flip;
    }
  }

  function pointInPolygon(px, py, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i, i += 1) {
      const xi = poly[i][0];
      const yi = poly[i][1];
      const xj = poly[j][0];
      const yj = poly[j][1];
      const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-6) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  function polygonBounds(poly, pad = 2) {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const [x, y] of poly) {
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
    }
    return { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };
  }

  return {
    strokePolyline,
    crayonHatchRegion,
    pointInPolygon,
    polygonBounds,
  };
}

/* ------------------------------------------------ Child Illustration Motifs */

function drawPuffyCloud(painter, cx, cy, scale, fillRgb, outlineRgb, rng) {
  const lobes = [
    [-26 * scale, 5 * scale, 18 * scale],
    [-8 * scale, -8 * scale, 22 * scale],
    [15 * scale, -5 * scale, 20 * scale],
    [30 * scale, 6 * scale, 16 * scale],
    [2 * scale, 9 * scale, 21 * scale],
  ];
  const bounds = {
    minX: cx - 50 * scale,
    maxX: cx + 52 * scale,
    minY: cy - 34 * scale,
    maxY: cy + 28 * scale,
  };
  painter.crayonHatchRegion(
    bounds,
    (px, py) => lobes.some(([lx, ly, lr]) => Math.hypot(px - (cx + lx), py - (cy + ly)) <= lr),
    fillRgb,
    { angleDeg: -18 + rng() * 10, spacing: 4.4, width: 4.8, alpha: 0.72, wobble: 1.2 }
  );

  // Hand-drawn wobbly scalloped cloud contour
  const contour = [];
  const arcs = [
    [-26, 6, 17, Math.PI * 0.65, Math.PI * 1.42],
    [-8, -8, 21, Math.PI * 1.08, Math.PI * 1.88],
    [15, -5, 19, Math.PI * 1.25, Math.PI * 1.98],
    [29, 6, 15, -Math.PI * 0.35, Math.PI * 0.48],
  ];
  for (const [ax, ay, ar, a0, a1] of arcs) {
    for (let k = 0; k <= 8; k += 1) {
      const a = a0 + ((a1 - a0) * k) / 8;
      contour.push([cx + (ax + Math.cos(a) * ar) * scale, cy + (ay + Math.sin(a) * ar) * scale]);
    }
  }
  contour.push([cx - 34 * scale, cy + 19 * scale], contour[0]);
  painter.strokePolyline(contour, outlineRgb, 2.7, 0.78, 1.4);
}

function drawCrayonStar(painter, cx, cy, outerR, rot, fillRgb, outlineRgb) {
  const poly = [];
  const innerR = outerR * 0.46;
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    poly.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  poly.push([poly[0][0] + 1.2, poly[0][1] - 0.8]);
  const b = painter.polygonBounds(poly);
  painter.crayonHatchRegion(b, (px, py) => painter.pointInPolygon(px, py, poly), fillRgb, {
    angleDeg: -28,
    spacing: 3.6,
    width: 3.8,
    alpha: 0.74,
    wobble: 0.9,
  });
  painter.strokePolyline(poly, outlineRgb, 2.4, 0.82, 1.15);
}

function drawCrayonSunOrMoon(painter, kind, cx, cy, pal) {
  if (kind === 'moon') {
    const outerR = 24;
    const cutR = 20;
    const cutDx = 10;
    const cutDy = -6;
    const bounds = { minX: cx - 28, maxX: cx + 28, minY: cy - 28, maxY: cy + 28 };
    painter.crayonHatchRegion(
      bounds,
      (px, py) =>
        Math.hypot(px - cx, py - cy) <= outerR &&
        Math.hypot(px - (cx + cutDx), py - (cy + cutDy)) >= cutR,
      pal.crayonWarm,
      { angleDeg: -24, spacing: 3.6, width: 4.0, alpha: 0.78, wobble: 1.0 }
    );
    const outerArc = [];
    for (let i = 0; i <= 20; i += 1) {
      const a = Math.PI * 0.28 + (Math.PI * 1.48 * i) / 20;
      outerArc.push([cx + Math.cos(a) * outerR, cy + Math.sin(a) * outerR]);
    }
    painter.strokePolyline(outerArc, pal.crayonPrimary, 2.6, 0.8, 1.1);
    return;
  }

  // Hand-drawn crayon sun + wobbly radiating dash rays
  const r = 20;
  painter.crayonHatchRegion(
    { minX: cx - r - 2, maxX: cx + r + 2, minY: cy - r - 2, maxY: cy + r + 2 },
    (px, py) => Math.hypot(px - cx, py - cy) <= r,
    pal.crayonWarm,
    { angleDeg: -20, spacing: 3.8, width: 4.2, alpha: 0.78, wobble: 1.1 }
  );
  const ring = [];
  for (let i = 0; i <= 22; i += 1) {
    const a = (i / 22) * Math.PI * 2;
    ring.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  painter.strokePolyline(ring, pal.crayonPrimary, 2.5, 0.72, 1.3);

  for (let k = 0; k < 9; k += 1) {
    const a = (k / 9) * Math.PI * 2 + 0.18;
    const r0 = r + 6;
    const r1 = r + 15 + (k % 2) * 4;
    painter.strokePolyline(
      [
        [cx + Math.cos(a) * r0, cy + Math.sin(a) * r0],
        [cx + Math.cos(a) * r1, cy + Math.sin(a) * r1],
      ],
      pal.crayonWarm,
      2.8,
      0.82,
      1.1
    );
  }
}

function drawCrayonSwirl(painter, cx, cy, maxR, rgb, dir = 1) {
  const pts = [];
  const turns = 2.15;
  const steps = 32;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const a = dir * t * Math.PI * 2 * turns;
    const r = 2 + t * maxR;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  painter.strokePolyline(pts, rgb, 2.4, 0.68, 0.95);
}

function drawArchetypeDoodle(painter, family, cx, cy, scale, pal, rot = 0) {
  const cosR = Math.cos(rot);
  const sinR = Math.sin(rot);
  const tr = (lx, ly) => [cx + (lx * cosR - ly * sinR) * scale, cy + (lx * sinR + ly * cosR) * scale];

  if (family === 'botanical' || family === 'stars_leaves') {
    // Hand-drawn crayon leaf sprig
    const leaf = [];
    for (let i = 0; i <= 10; i += 1) {
      const t = i / 10;
      leaf.push(tr(Math.sin(t * Math.PI) * 9, (0.5 - t) * 24));
    }
    for (let i = 10; i >= 0; i -= 1) {
      const t = i / 10;
      leaf.push(tr(-Math.sin(t * Math.PI) * 9, (0.5 - t) * 24));
    }
    const b = painter.polygonBounds(leaf);
    painter.crayonHatchRegion(b, (px, py) => painter.pointInPolygon(px, py, leaf), pal.crayonSecondary, {
      angleDeg: 24,
      spacing: 3.4,
      width: 3.5,
      alpha: 0.68,
    });
    painter.strokePolyline(leaf, pal.crayonInk, 2.2, 0.76, 1.0);
    painter.strokePolyline([tr(0, 14), tr(0, -12)], pal.crayonInk, 2.0, 0.72, 0.8);
    return;
  }

  if (family === 'blossom') {
    // 5-petal hand-drawn crayon flower
    for (let p = 0; p < 5; p += 1) {
      const pa = rot + (p * Math.PI * 2) / 5;
      const px = cx + Math.cos(pa) * 9 * scale;
      const py = cy + Math.sin(pa) * 9 * scale;
      const pr = 6.8 * scale;
      const ring = [];
      for (let i = 0; i <= 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ring.push([px + Math.cos(a) * pr, py + Math.sin(a) * pr]);
      }
      painter.crayonHatchRegion(
        { minX: px - pr, maxX: px + pr, minY: py - pr, maxY: py + pr },
        (x, y) => Math.hypot(x - px, y - py) <= pr,
        pal.crayonSecondary,
        { angleDeg: -16, spacing: 3.2, width: 3.4, alpha: 0.66 }
      );
      painter.strokePolyline(ring, pal.crayonPrimary, 2.0, 0.72, 0.9);
    }
    const cr = 4.6 * scale;
    painter.crayonHatchRegion(
      { minX: cx - cr, maxX: cx + cr, minY: cy - cr, maxY: cy + cr },
      (x, y) => Math.hypot(x - cx, y - cy) <= cr,
      pal.crayonWarm,
      { spacing: 2.6, width: 3.2, alpha: 0.85 }
    );
    return;
  }

  if (family === 'ember') {
    const flame = [
      tr(0, -15),
      tr(8, -4),
      tr(10, 6),
      tr(5, 13),
      tr(0, 15),
      tr(-6, 13),
      tr(-10, 5),
      tr(-6, -3),
      tr(0, -15),
    ];
    const b = painter.polygonBounds(flame);
    painter.crayonHatchRegion(b, (px, py) => painter.pointInPolygon(px, py, flame), pal.crayonWarm, {
      angleDeg: -30,
      spacing: 3.4,
      width: 3.6,
      alpha: 0.74,
    });
    painter.strokePolyline(flame, pal.crayonPrimary, 2.3, 0.8, 1.1);
    return;
  }

  if (family === 'waves') {
    for (let row = -1; row <= 1; row += 2) {
      const wave = [];
      for (let i = 0; i <= 18; i += 1) {
        const t = i / 18;
        wave.push(tr((t - 0.5) * 34, row * 4 + Math.sin(t * Math.PI * 3) * 4.5));
      }
      painter.strokePolyline(wave, row < 0 ? pal.crayonPrimary : pal.crayonSecondary, 2.5, 0.74, 1.0);
    }
    return;
  }

  if (family === 'bolts') {
    const bolt = [tr(3, -15), tr(-7, 1), tr(1, 1), tr(-4, 15), tr(8, -2), tr(0, -2), tr(3, -15)];
    const b = painter.polygonBounds(bolt);
    painter.crayonHatchRegion(b, (px, py) => painter.pointInPolygon(px, py, bolt), pal.crayonWarm, {
      angleDeg: -20,
      spacing: 3.2,
      width: 3.4,
      alpha: 0.78,
    });
    painter.strokePolyline(bolt, pal.crayonPrimary, 2.2, 0.82, 0.95);
    return;
  }

  // Default: 4-point hand-drawn sparkle + dots
  painter.strokePolyline([tr(0, -12), tr(0, 12)], pal.crayonWarm, 2.6, 0.82, 0.9);
  painter.strokePolyline([tr(-11, 0), tr(11, 0)], pal.crayonWarm, 2.6, 0.82, 0.9);
  painter.strokePolyline([tr(-5, -5), tr(5, 5)], pal.crayonPrimary, 2.0, 0.68, 0.8);
}

/* ------------------------------------------------ Full Stage Composition */

function renderBackdropToDataUrl(shell) {
  if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
    return '';
  }
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = typeof canvas.getContext === 'function' ? canvas.getContext('2d') : null;
  if (!ctx || typeof ctx.createImageData !== 'function') {
    return '';
  }

  const pal = deriveCharacterCrayonTheme(shell);
  const seed = hashString(`${shell?.id || 'ghostshell'}:${pal.accentHex}`);
  const rng = createPrng(seed);
  const tooth = buildPaperToothField(CANVAS_W, CANVAS_H, seed);

  // 1. Cold-press textured paper base
  const img = ctx.createImageData(CANVAS_W, CANVAS_H);
  const data = img.data;
  for (let y = 0; y < CANVAS_H; y += 1) {
    const ny = (y / CANVAS_H - 0.46) * 1.15;
    for (let x = 0; x < CANVAS_W; x += 1) {
      const nx = (x / CANVAS_W - 0.5) * 1.08;
      const vignette = clamp(Math.hypot(nx, ny) * 0.82, 0, 1);
      const base = mixRgb(pal.paperCenter, pal.paperEdge, vignette * vignette);
      const t = tooth[y * CANVAS_W + x];
      const grain = (t - 0.5) * 17;
      const idx = (y * CANVAS_W + x) * 4;
      data[idx] = clamp(Math.round(base.r + grain * 1.05), 0, 255);
      data[idx + 1] = clamp(Math.round(base.g + grain * 0.98), 0, 255);
      data[idx + 2] = clamp(Math.round(base.b + grain * 0.86), 0, 255);
      data[idx + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const painter = createCrayonPainter(ctx, CANVAS_W, CANVAS_H, tooth, seed);

  // 2. Feathered child-colored angled wax-crayon sky shading (no geometric oval edges;
  //    naturally clears around the companion center so the character silhouette pops)
  const skySeed = seed ^ 0x517cc1b7;
  painter.crayonHatchRegion(
    { minX: -6, maxX: CANVAS_W + 6, minY: -6, maxY: 342 },
    (px, py) => {
      const clearDist = Math.hypot((px - CANVAS_W * 0.5) / 215, (py - 216) / 142);
      const feather = (valueNoise2D(px * 0.032, py * 0.032, skySeed) - 0.5) * 0.48;
      return clearDist + feather > 0.92;
    },
    pal.crayonSky,
    { angleDeg: -20, spacing: 6.8, width: 5.2, alpha: 0.24, wobble: 2.2 }
  );
  painter.crayonHatchRegion(
    { minX: 160, maxX: CANVAS_W - 160, minY: 18, maxY: 312 },
    (px, py) => {
      const d = Math.hypot((px - CANVAS_W * 0.5) / 175, (py - 212) / 118);
      const feather = (valueNoise2D(px * 0.04, py * 0.04, skySeed ^ 0x1337) - 0.5) * 0.42;
      return d + feather < 0.95;
    },
    pal.crayonCream,
    { angleDeg: -15, spacing: 7.4, width: 5.6, alpha: 0.34, wobble: 1.9 }
  );

  // 3. Rolling storybook hills colored with angled crayon strokes
  const backHillY = (x) =>
    336 - Math.sin((x / CANVAS_W) * Math.PI * 1.35 + 0.25) * 28 - Math.cos((x / CANVAS_W) * 4.2) * 9;
  painter.crayonHatchRegion(
    { minX: -6, maxX: CANVAS_W + 6, minY: 292, maxY: CANVAS_H + 6 },
    (px, py) => py >= backHillY(px) && py <= 388,
    pal.crayonHillBack,
    { angleDeg: 22, spacing: 5.4, width: 5.2, alpha: 0.44, wobble: 1.7 }
  );
  const backCrest = [];
  for (let x = -8; x <= CANVAS_W + 8; x += 18) {
    backCrest.push([x, backHillY(x)]);
  }
  painter.strokePolyline(backCrest, pal.crayonPrimary, 2.5, 0.52, 1.5);

  // Front meadow horizon aligned right under the companion's feet (~70% height = y ~ 336)
  const frontHillY = (x) => {
    const norm = (x - CANVAS_W * 0.5) / (CANVAS_W * 0.5);
    return 334 + norm * norm * 22 + Math.sin((x / CANVAS_W) * Math.PI * 2.4) * 6;
  };
  painter.crayonHatchRegion(
    { minX: -6, maxX: CANVAS_W + 6, minY: 322, maxY: CANVAS_H + 6 },
    (px, py) => py >= frontHillY(px),
    pal.crayonHillFront,
    { angleDeg: -19, spacing: 5.0, width: 5.4, alpha: 0.52, wobble: 1.6 }
  );
  // Subtle warm cross-hatch accent on the meadow
  painter.crayonHatchRegion(
    { minX: 40, maxX: CANVAS_W - 40, minY: 350, maxY: CANVAS_H - 10 },
    (px, py) => py >= frontHillY(px) + 18,
    pal.crayonWarm,
    { angleDeg: 16, spacing: 11.5, width: 4.2, alpha: 0.18, wobble: 1.8 }
  );
  const frontCrest = [];
  for (let x = -8; x <= CANVAS_W + 8; x += 16) {
    frontCrest.push([x, frontHillY(x)]);
  }
  painter.strokePolyline(frontCrest, pal.crayonInk, 3.0, 0.68, 1.4);

  // Soft hand-scribbled crayon shadow right where the companion's feet plant on the hill
  painter.crayonHatchRegion(
    { minX: CANVAS_W * 0.5 - 52, maxX: CANVAS_W * 0.5 + 52, minY: 329, maxY: 349 },
    (px, py) => ((px - CANVAS_W * 0.5) / 48) ** 2 + ((py - 339) / 8.5) ** 2 <= 1,
    pal.crayonInk,
    { angleDeg: -8, spacing: 3.2, width: 3.8, alpha: 0.26, wobble: 1.1 }
  );

  // Little hand-drawn grass tufts & pebble dots along the meadow
  const grassSpots = [
    [108, 366], [198, 354], [286, 368], [552, 364], [648, 356], [738, 372], [235, 418], [612, 422],
  ];
  for (const [gx, gy] of grassSpots) {
    for (let b = -1; b <= 1; b += 1) {
      painter.strokePolyline(
        [
          [gx + b * 4, gy + 4],
          [gx + b * 7 + (rng() - 0.5) * 3, gy - 8 - rng() * 5],
        ],
        pal.crayonInk,
        2.1,
        0.62,
        0.9
      );
    }
  }

  // 4. Celestial corner doodle + puffy storybook clouds
  const sunOnRight = rng() > 0.45;
  drawCrayonSunOrMoon(painter, pal.celestial, sunOnRight ? 748 : 94, 76, pal);
  drawPuffyCloud(painter, sunOnRight ? 124 : 706, 86, 1.02, pal.crayonCream, pal.crayonPrimary, rng);
  drawPuffyCloud(painter, sunOnRight ? 642 : 208, 128, 0.78, pal.crayonCream, pal.crayonPrimary, rng);

  // 5. Hand-drawn child illustration pattern slots around the companion clearing
  const patternSlots = [
    { x: 68, y: 176, kind: 'star', size: 15 },
    { x: 214, y: 66, kind: 'archetype', size: 0.95 },
    { x: 622, y: 62, kind: 'star', size: 13 },
    { x: 772, y: 184, kind: 'archetype', size: 1.0 },
    { x: 66, y: 282, kind: 'swirl', size: 14 },
    { x: 238, y: 186, kind: 'sparkle', size: 0.82 },
    { x: 604, y: 192, kind: 'swirl', size: 13 },
    { x: 768, y: 286, kind: 'star', size: 14 },
    { x: 150, y: 232, kind: 'archetype', size: 0.9 },
    { x: 690, y: 236, kind: 'archetype', size: 0.88 },
    { x: 92, y: 422, kind: 'star', size: 12 },
    { x: 742, y: 420, kind: 'archetype', size: 0.88 },
    { x: 318, y: 426, kind: 'swirl', size: 11 },
    { x: 526, y: 428, kind: 'star', size: 11 },
  ];

  for (let i = 0; i < patternSlots.length; i += 1) {
    const slot = patternSlots[i];
    const jx = slot.x + (rng() - 0.5) * 18;
    const jy = slot.y + (rng() - 0.5) * 14;
    const rot = (rng() - 0.5) * 0.7;

    if (slot.kind === 'star') {
      const fill = i % 2 === 0 ? pal.crayonWarm : pal.crayonSecondary;
      drawCrayonStar(painter, jx, jy, slot.size, rot, fill, pal.crayonInk);
    } else if (slot.kind === 'swirl') {
      drawCrayonSwirl(painter, jx, jy, slot.size, i % 2 === 0 ? pal.crayonPrimary : pal.crayonSecondary, i % 2 === 0 ? 1 : -1);
    } else if (slot.kind === 'sparkle') {
      drawArchetypeDoodle(painter, 'sparkles', jx, jy, slot.size, pal, rot);
    } else {
      drawArchetypeDoodle(painter, pal.motifFamily, jx, jy, slot.size, pal, rot);
    }
  }

  // Playful scattered wax-crayon confetti dots
  const dotCoords = [
    [146, 152], [278, 122], [566, 126], [712, 156], [186, 294], [656, 296], [164, 398], [678, 396],
  ];
  for (let i = 0; i < dotCoords.length; i += 1) {
    const [dx, dy] = dotCoords[i];
    const rgb = i % 3 === 0 ? pal.crayonWarm : i % 3 === 1 ? pal.crayonPrimary : pal.crayonSecondary;
    painter.strokePolyline(
      [
        [dx - 2, dy - 1],
        [dx + 2, dy + 1],
        [dx, dy + 2],
      ],
      rgb,
      4.4,
      0.74,
      0.6
    );
  }

  return typeof canvas.toDataURL === 'function' ? canvas.toDataURL('image/png') : '';
}

/**
 * Applies a cached, character-palette hand-drawn crayon illustration backdrop to `el`.
 */
export function applyCrayonStageBackdrop(el, shell) {
  if (!el) return null;
  const pal = deriveCharacterCrayonTheme(shell);
  const key = `${shell?.id || 'ghostshell'}:${pal.accentHex}:${shell?.pastel_bg_hex || ''}`;

  let dataUrl = backdropDataUrlCache.get(key);
  if (dataUrl === undefined) {
    dataUrl = renderBackdropToDataUrl(shell);
    if (backdropDataUrlCache.size >= CACHE_LIMIT) {
      const oldest = backdropDataUrlCache.keys().next().value;
      backdropDataUrlCache.delete(oldest);
    }
    backdropDataUrlCache.set(key, dataUrl);
  }

  if (typeof el.style?.setProperty === 'function') {
    el.style.setProperty('--stage-crayon-accent', pal.accentHex);
    el.style.setProperty('--stage-crayon-paper', rgbCss(pal.paperCenter, 1));
    el.style.setProperty('--stage-crayon-ink', rgbCss(pal.crayonInk, 0.34));
  }
  if (el.style) {
    el.style.backgroundImage = dataUrl ? `url("${dataUrl}")` : 'none';
  }
  return pal;
}
