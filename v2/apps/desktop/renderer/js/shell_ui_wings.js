/**
 * GhostNShell 2.0 — Canonical 2D Spatial Solver, Size Presets, Lateral Two-Tone Wing,
 * Decoupled Talk Composer, Speech Reading Cadence, Autocomplete & Context Menus (`shell_ui_wings.js`)
 */

import { icon } from './icons.js';
import { escapeHtml } from './rpc_client.js';
import { SLASH_COMMANDS, getCharacterSignatureAction, isElasticGear5Shell } from './shimeji_catalog.js';

export const BASE_COMPANION_PX = 120;

export const SHELL_SIZE_3_PRESETS = Object.freeze([
  Object.freeze({ label: '75%', pctLabel: '75%', shortLabel: 'S (75%)', toastLabel: 'Size: 75% (45px)', ratio: 0.375, scale: 0.375, px: 45 }),
  Object.freeze({ label: '100%', pctLabel: '100%', shortLabel: 'M (100%)', toastLabel: 'Size: 100% (60px)', ratio: 0.50, scale: 0.50, px: 60 }),
  Object.freeze({ label: '145%', pctLabel: '145%', shortLabel: 'L (145%)', toastLabel: 'Size: 145% (87px)', ratio: 0.725, scale: 0.725, px: 87 }),
]);

export function clamp(val, min, max) {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
}

export function clampSizeScale(rawScale) {
  const num = Number(rawScale);
  if (!Number.isFinite(num) || num <= 0) return 0.50;
  return Math.max(0.01, Math.min(2.5, num));
}

/**
 * Continuous companion pixel size from `1%` (`0.01` -> `8px` micro floor) to `250%` (`2.50` -> `300px`),
 * defaulting to `0.50` (`60px`, canonical `100%` preset).
 */
export function computeCompanionPixelSize(sizeScale = 0.50) {
  const s = clampSizeScale(sizeScale);
  return Math.max(8, Math.min(300, Math.round(BASE_COMPANION_PX * s)));
}

/**
 * Cycles cleanly through the 3 canonical shell size presets: `75%` (`0.375` = `45px`),
 * `100%` (`0.50` = `60px`), and `145%` (`0.725` = `87px`).
 */
export function cycleSizePreset(currentScale = 0.50) {
  const s = clampSizeScale(currentScale);
  let nearestIdx = 1;
  let bestDist = Infinity;
  SHELL_SIZE_3_PRESETS.forEach((p, idx) => {
    const dist = Math.abs(p.ratio - s);
    if (dist < bestDist) {
      bestDist = dist;
      nearestIdx = idx;
    }
  });
  if (bestDist > 0.025) {
    return SHELL_SIZE_3_PRESETS[1];
  }
  return SHELL_SIZE_3_PRESETS[(nearestIdx + 1) % SHELL_SIZE_3_PRESETS.length];
}

export function formatSizePresetLabel(scale = 0.50) {
  const s = clampSizeScale(scale);
  for (const p of SHELL_SIZE_3_PRESETS) {
    if (Math.abs(p.ratio - s) <= 0.015) {
      return `${p.label} (${p.px}px)`;
    }
  }
  const pct = Math.round((s / 0.50) * 100);
  return `${pct}% (${computeCompanionPixelSize(s)}px)`;
}

export function formatCompactBadgeCount(count) {
  const n = Math.max(0, Math.floor(Number(count) || 0));
  if (n <= 0) return '';
  return n > 9 ? '9+' : String(n);
}

export function computeSpeechReadingTtlMs(text) {
  const words = String(text || '').trim().split(/\s+/).filter(Boolean).length;
  return clamp(Math.round(2800 + words * 310), 4800, 14000);
}

export function rectIntersectionArea(a, b) {
  if (!a || !b) return 0;
  const xOverlap = Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
  const yOverlap = Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  return xOverlap * yOverlap;
}

export function inflateRect(r, pad) {
  return {
    left: r.left - pad,
    top: r.top - pad,
    right: r.right + pad,
    bottom: r.bottom + pad,
  };
}

function rectsOverlap(a, b) {
  return !(
    a.right <= b.left ||
    a.left >= b.right ||
    a.bottom <= b.top ||
    a.top >= b.bottom
  );
}

export function createSafeViewport(raw = {}) {
  const width = Math.max(280, Math.round(Number(raw.width) || 1440));
  const height = Math.max(280, Math.round(Number(raw.height) || 900));
  const mode = raw.mode === 'mobile_portrait' || raw.mode === 'mobile_landscape' ? raw.mode : 'desktop';
  const isMobile = mode !== 'desktop';
  const edgePad = isMobile ? 10 : 12;
  const statusTop = mode === 'mobile_portrait' ? 46 : mode === 'mobile_landscape' ? 24 : 0;
  const taskbarBottom = mode === 'desktop' ? Math.max(0, Math.round(Number(raw.taskbarHeight) || 0)) : 22;
  const imeHeight = Math.max(0, Math.round(Number(raw.imeHeight) || 0));

  const safeLeft = edgePad;
  const safeTop = statusTop + edgePad;
  const rightInset = Math.max(0, Math.round(Number(raw.rightInset) || 0));
  const safeRight = Math.max(safeLeft + 180, width - rightInset - edgePad);
  const bottomObstruction = Math.max(taskbarBottom, imeHeight);
  const safeBottom = Math.max(safeTop + 160, height - bottomObstruction - edgePad);

  return {
    width,
    height,
    safeLeft,
    safeTop,
    safeRight,
    safeBottom,
    imeHeight,
    mode,
  };
}

export function solveHeadOverlayPlacement(anchorRect, mascotCenterX, overlaySize, safeViewport, gap = 7) {
  const maxAvailW = Math.max(80, safeViewport.safeRight - safeViewport.safeLeft);
  const w = Math.min(Math.max(60, Math.round(overlaySize?.width || 140)), maxAvailW);
  const h = Math.max(22, Math.round(overlaySize?.height || 24));

  const idealLeft = Math.round(mascotCenterX - w * 0.5);
  const left = clamp(idealLeft, safeViewport.safeLeft, safeViewport.safeRight - w);

  const aboveTop = Math.round(anchorRect.top - h - gap);
  const fitsAbove = aboveTop >= safeViewport.safeTop;
  const belowTop = Math.round(anchorRect.bottom + gap);

  let top;
  let flippedBelow = false;
  if (fitsAbove) {
    top = clamp(aboveTop, safeViewport.safeTop, safeViewport.safeBottom - h);
  } else {
    flippedBelow = true;
    top = clamp(belowTop, safeViewport.safeTop, safeViewport.safeBottom - h);
  }

  const tailOffsetPx = clamp(Math.round(mascotCenterX - left), 16, Math.max(16, w - 16));
  return {
    left,
    top,
    right: left + w,
    bottom: top + h,
    width: w,
    height: h,
    flippedBelow,
    tailOffsetPx,
  };
}

export function solveSpeechBubblePlacement(
  anchorRect,
  mascotCenterX,
  overlaySize,
  safeViewport,
  talkRect = null,
  wingRect = null,
  gap = 15
) {
  const maxAvailW = Math.max(80, safeViewport.safeRight - safeViewport.safeLeft);
  const targetWidth = talkRect
    ? Math.round(talkRect.width || overlaySize?.width || 308)
    : Math.round(overlaySize?.width || 228);
  const w = Math.min(Math.max(110, targetWidth), maxAvailW);
  const h = Math.min(
    Math.max(34, Math.round(overlaySize?.height || 48)),
    Math.max(38, safeViewport.safeBottom - safeViewport.safeTop)
  );

  const centeredOnMascot = clamp(
    Math.round(mascotCenterX - w * 0.5),
    safeViewport.safeLeft,
    safeViewport.safeRight - w
  );

  const clusterTop = wingRect ? Math.min(anchorRect.top, wingRect.top) : anchorRect.top;
  const clusterBottom = wingRect ? Math.max(anchorRect.bottom, wingRect.bottom) : anchorRect.bottom;
  const candidates = [];

  if (talkRect) {
    const stackCenterX = (talkRect.left + talkRect.right) * 0.5;
    const centeredOnTalk = clamp(
      Math.round(stackCenterX - w * 0.5),
      safeViewport.safeLeft,
      safeViewport.safeRight - w
    );
    const pairGap = 7;

    candidates.push(
      { rawLeft: centeredOnTalk, rawTop: Math.round(talkRect.top - h - pairGap), flippedBelow: false, bias: 0 },
      {
        rawLeft: centeredOnTalk,
        rawTop: Math.round(Math.min(clusterTop, talkRect.top) - h - pairGap),
        flippedBelow: false,
        bias: 35,
      },
      {
        rawLeft: centeredOnTalk,
        rawTop: Math.round(Math.max(clusterBottom, talkRect.bottom) + pairGap),
        flippedBelow: true,
        bias: 120,
      },
      {
        rawLeft: centeredOnTalk,
        rawTop: Math.round(talkRect.bottom + pairGap),
        flippedBelow: true,
        bias: 145,
      },
      {
        rawLeft: Math.round(talkRect.left - w - pairGap),
        rawTop: clamp(talkRect.top, safeViewport.safeTop, safeViewport.safeBottom - h),
        flippedBelow: false,
        bias: 230,
      },
      {
        rawLeft: Math.round(talkRect.right + pairGap),
        rawTop: clamp(talkRect.top, safeViewport.safeTop, safeViewport.safeBottom - h),
        flippedBelow: false,
        bias: 230,
      }
    );
  } else if (wingRect) {
    const wingClearGap = Math.max(18, gap);
    const headGap = gap;

    if (wingRect.right <= anchorRect.left) {
      const sideRightLeft = Math.max(
        Math.round(wingRect.right + wingClearGap),
        Math.round(anchorRect.left - 2)
      );
      candidates.push(
        { rawLeft: sideRightLeft, rawTop: Math.round(anchorRect.top - h - headGap), flippedBelow: false, bias: 0 },
        { rawLeft: sideRightLeft, rawTop: Math.round(anchorRect.bottom + headGap), flippedBelow: true, bias: 85 }
      );
    } else if (wingRect.left >= anchorRect.right) {
      const sideLeftLeft = Math.min(
        Math.round(wingRect.left - wingClearGap - w),
        Math.round(anchorRect.right + 2 - w)
      );
      candidates.push(
        { rawLeft: sideLeftLeft, rawTop: Math.round(anchorRect.top - h - headGap), flippedBelow: false, bias: 0 },
        { rawLeft: sideLeftLeft, rawTop: Math.round(anchorRect.bottom + headGap), flippedBelow: true, bias: 85 }
      );
    }

    candidates.push(
      { rawLeft: centeredOnMascot, rawTop: Math.round(clusterTop - h - wingClearGap), flippedBelow: false, bias: 45 },
      { rawLeft: centeredOnMascot, rawTop: Math.round(clusterBottom + wingClearGap), flippedBelow: true, bias: 135 }
    );
  } else {
    candidates.push(
      { rawLeft: centeredOnMascot, rawTop: Math.round(anchorRect.top - h - gap), flippedBelow: false, bias: 0 },
      { rawLeft: centeredOnMascot, rawTop: Math.round(anchorRect.bottom + gap), flippedBelow: true, bias: 110 }
    );
  }

  const paddedAnchor = inflateRect(anchorRect, 5);
  const paddedTalk = talkRect ? inflateRect(talkRect, 5) : null;
  const paddedWing = wingRect ? inflateRect(wingRect, 14) : null;

  let best = null;
  for (const c of candidates) {
    const fitsRawX = c.rawLeft >= safeViewport.safeLeft && c.rawLeft + w <= safeViewport.safeRight;
    const fitsRawY = c.rawTop >= safeViewport.safeTop && c.rawTop + h <= safeViewport.safeBottom;
    const left = clamp(c.rawLeft, safeViewport.safeLeft, safeViewport.safeRight - w);
    const top = clamp(c.rawTop, safeViewport.safeTop, safeViewport.safeBottom - h);
    const rect = { left, top, right: left + w, bottom: top + h, width: w, height: h };

    const overlap =
      rectIntersectionArea(rect, paddedAnchor) * 120 +
      (paddedTalk ? rectIntersectionArea(rect, paddedTalk) * 150 : 0) +
      (paddedWing ? rectIntersectionArea(rect, paddedWing) * 130 : 0);
    const drift = Math.abs(left - c.rawLeft) + Math.abs(top - c.rawTop);
    const score = c.bias + overlap + drift * 10 + (fitsRawX && fitsRawY ? 0 : 800);

    if (!best || score < best.score) {
      const maxTailX = talkRect ? Math.max(18, w - 18) : Math.max(18, w - Math.min(44, Math.floor(w * 0.5)));
      best = {
        ...rect,
        flippedBelow: c.flippedBelow,
        tailOffsetPx: clamp(Math.round(mascotCenterX - left), 18, maxTailX),
        score,
      };
    }
  }

  return best;
}

export function solveSideWingPlacement(
  anchorRect,
  wingSize,
  safeViewport,
  neighborRects = [],
  preferredSide = null,
  coexistingSpeechSize = null
) {
  const safeW = safeViewport.safeRight - safeViewport.safeLeft;
  const safeH = safeViewport.safeBottom - safeViewport.safeTop;
  const w = Math.min(Math.max(42, Math.round(wingSize?.width || 46)), safeW);
  const h = Math.min(Math.max(44, Math.round(wingSize?.height || 126)), safeH);
  const gap = 20;

  const alignedTop = clamp(
    Math.round(anchorRect.bottom - h),
    safeViewport.safeTop,
    safeViewport.safeBottom - h
  );
  const centeredLeft = clamp(
    Math.round((anchorRect.left + anchorRect.right) * 0.5 - w * 0.5),
    safeViewport.safeLeft,
    safeViewport.safeRight - w
  );

  const rightOutwardRoom = safeViewport.safeRight - (anchorRect.right + gap);
  const leftOutwardRoom = (anchorRect.left - gap) - safeViewport.safeLeft;
  const rightSpeechFits =
    Boolean(coexistingSpeechSize) &&
    safeViewport.safeRight - Math.round(anchorRect.left - 2) >= Math.round(coexistingSpeechSize.width || 228);
  const naturalLeftPref =
    !preferredSide &&
    leftOutwardRoom >= 214 &&
    (rightOutwardRoom < 214 || rightSpeechFits);

  const rawCandidates = [
    {
      side: 'right-wing',
      rawLeft: Math.round(anchorRect.right + gap),
      rawTop: alignedTop,
      baseBias: preferredSide === 'right-wing' ? -900 : (naturalLeftPref ? 90 : 0),
    },
    {
      side: 'left-wing',
      rawLeft: Math.round(anchorRect.left - w - gap),
      rawTop: alignedTop,
      baseBias: preferredSide === 'left-wing' ? -900 : (naturalLeftPref ? -40 : 80),
    },
    {
      side: 'above-wing',
      rawLeft: centeredLeft,
      rawTop: Math.round(anchorRect.top - h - gap),
      baseBias: 420,
    },
    {
      side: 'below-wing',
      rawLeft: centeredLeft,
      rawTop: Math.round(anchorRect.bottom + gap),
      baseBias: 520,
    },
  ];

  const paddedAnchor = inflateRect(anchorRect, 12);
  let best = null;

  for (const c of rawCandidates) {
    const fitsUnclampedX = c.rawLeft >= safeViewport.safeLeft && c.rawLeft + w <= safeViewport.safeRight;
    const fitsUnclampedY = c.rawTop >= safeViewport.safeTop && c.rawTop + h <= safeViewport.safeBottom;

    const left = clamp(c.rawLeft, safeViewport.safeLeft, safeViewport.safeRight - w);
    const top = clamp(c.rawTop, safeViewport.safeTop, safeViewport.safeBottom - h);
    const rect = { left, top, right: left + w, bottom: top + h, width: w, height: h };

    const selfOverlap = rectIntersectionArea(rect, paddedAnchor);
    let neighborOverlap = 0;
    for (const nr of neighborRects) {
      neighborOverlap += rectIntersectionArea(rect, nr);
    }
    const clampDrift = Math.abs(left - c.rawLeft) + Math.abs(top - c.rawTop);
    const score =
      c.baseBias +
      selfOverlap * 80 +
      neighborOverlap * 4 +
      clampDrift * 12 +
      (fitsUnclampedX && fitsUnclampedY ? 0 : 1200);

    if (!best || score < best.score) {
      best = {
        ...rect,
        side: c.side === 'left-wing' ? 'left-wing' : 'right-wing',
        placementKind: c.side,
        score,
      };
    }
  }

  return best;
}

export function solveTalkBarPlacement(anchorRect, mascotCenterX, talkSize, safeViewport, wingRect = null, neighborRects = []) {
  const safeW = safeViewport.safeRight - safeViewport.safeLeft;
  const safeH = safeViewport.safeBottom - safeViewport.safeTop;
  const w = Math.min(Math.max(200, Math.round(talkSize?.width || 308)), safeW);
  const h = Math.min(Math.max(42, Math.round(talkSize?.height || 74)), safeH);
  const gap = 7;
  const lateralGap = 10;
  const wingGap = 16;

  const centeredLeft = clamp(
    Math.round(mascotCenterX - w * 0.5),
    safeViewport.safeLeft,
    safeViewport.safeRight - w
  );

  const candidates = [
    { kind: 'above', rawLeft: centeredLeft, rawTop: Math.round(anchorRect.top - h - gap), bias: 0 },
    { kind: 'below', rawLeft: centeredLeft, rawTop: Math.round(anchorRect.bottom + gap), bias: 95 },
  ];

  if (wingRect) {
    candidates.push(
      {
        kind: 'above-wing',
        rawLeft: centeredLeft,
        rawTop: Math.round(Math.min(anchorRect.top, wingRect.top) - h - wingGap),
        bias: 12,
      },
      {
        kind: 'below-wing',
        rawLeft: centeredLeft,
        rawTop: Math.round(Math.max(anchorRect.bottom, wingRect.bottom) + wingGap),
        bias: 135,
      },
      {
        kind: 'left-of-cluster',
        rawLeft: Math.round(Math.min(anchorRect.left, wingRect.left) - w - wingGap),
        rawTop: clamp(Math.round(anchorRect.bottom - h), safeViewport.safeTop, safeViewport.safeBottom - h),
        bias: 200,
      },
      {
        kind: 'right-of-cluster',
        rawLeft: Math.round(Math.max(anchorRect.right, wingRect.right) + wingGap),
        rawTop: clamp(Math.round(anchorRect.bottom - h), safeViewport.safeTop, safeViewport.safeBottom - h),
        bias: 200,
      }
    );
  } else {
    candidates.push(
      {
        kind: 'right-beside',
        rawLeft: Math.round(anchorRect.right + lateralGap),
        rawTop: clamp(Math.round(anchorRect.bottom - h), safeViewport.safeTop, safeViewport.safeBottom - h),
        bias: 240,
      },
      {
        kind: 'left-beside',
        rawLeft: Math.round(anchorRect.left - w - lateralGap),
        rawTop: clamp(Math.round(anchorRect.bottom - h), safeViewport.safeTop, safeViewport.safeBottom - h),
        bias: 255,
      }
    );
  }

  const paddedAnchor = inflateRect(anchorRect, 5);
  const paddedWing = wingRect ? inflateRect(wingRect, 12) : null;

  let best = null;
  for (const c of candidates) {
    const fitsRawX = c.rawLeft >= safeViewport.safeLeft && c.rawLeft + w <= safeViewport.safeRight;
    const fitsRawY = c.rawTop >= safeViewport.safeTop && c.rawTop + h <= safeViewport.safeBottom;

    const left = clamp(c.rawLeft, safeViewport.safeLeft, safeViewport.safeRight - w);
    const top = clamp(c.rawTop, safeViewport.safeTop, safeViewport.safeBottom - h);
    const rect = { left, top, right: left + w, bottom: top + h, width: w, height: h };

    const mascotOverlap = rectIntersectionArea(rect, paddedAnchor);
    const wingOverlap = paddedWing ? rectIntersectionArea(rect, paddedWing) : 0;
    let neighborOverlap = 0;
    for (const nr of neighborRects) {
      neighborOverlap += rectIntersectionArea(rect, nr);
    }

    const distToMascot = Math.hypot(
      (rect.left + rect.right) * 0.5 - mascotCenterX,
      (rect.top + rect.bottom) * 0.5 - (anchorRect.top + anchorRect.bottom) * 0.5
    );
    const clampDrift = Math.abs(left - c.rawLeft) + Math.abs(top - c.rawTop);
    const score =
      c.bias +
      mascotOverlap * 120 +
      wingOverlap * 140 +
      neighborOverlap * 3 +
      clampDrift * 10 +
      distToMascot * 0.35 +
      (fitsRawX && fitsRawY ? 0 : 900);

    if (!best || score < best.score) {
      best = {
        ...rect,
        placement: c.kind,
        mascotOverlap,
        wingOverlap,
        score,
      };
    }
  }

  return best;
}

export function resolveShellChromeLayout(input) {
  const {
    mascotRect,
    safeViewport,
    neighborRects = [],
    wingSize = null,
    talkSize = null,
    speechSize = null,
    hoverSize = null,
    preferredWingSide = null,
  } = input;

  const isMobile = safeViewport.mode !== 'desktop';
  const minHitPx = isMobile ? 48 : 44;

  const rawW = Math.max(8, mascotRect.right - mascotRect.left);
  const rawH = Math.max(8, mascotRect.bottom - mascotRect.top);
  const mascotCenterX = (mascotRect.left + mascotRect.right) * 0.5;

  const safeHeadRatio = clamp(Number(input.headTopRatio) || 0, 0, 0.55);
  const headCrownY = Math.round(mascotRect.top + rawH * safeHeadRatio);
  const visibleH = Math.max(8, Math.round(mascotRect.bottom - headCrownY));

  const haloW = Math.max(rawW, minHitPx);
  const haloH = Math.max(visibleH, minHitPx);
  const hitHaloRect = {
    left: Math.round(mascotCenterX - haloW * 0.5),
    top: Math.round(mascotRect.bottom - haloH),
    right: Math.round(mascotCenterX + haloW * 0.5),
    bottom: Math.round(mascotRect.bottom),
    width: haloW,
    height: haloH,
  };

  const nearRightBezel = mascotCenterX + 130 > safeViewport.safeRight;
  const nearLeftBezel = mascotCenterX - 130 < safeViewport.safeLeft;
  const nearCeiling = headCrownY - 50 < safeViewport.safeTop;
  const edgeAlign = nearLeftBezel && !nearRightBezel ? 'left' : nearRightBezel && !nearLeftBezel ? 'right' : 'center';

  const badge = {
    side: edgeAlign === 'right' ? 'left' : 'right',
    edgeAlign,
    shiftDown: nearCeiling,
    headCrownOffsetPx: Math.max(0, headCrownY - mascotRect.top),
  };

  const safeNotifClearance = !nearCeiling ? Math.max(0, Math.round(Number(input.notifClearancePx) || 0)) : 0;
  const hoverAnchorRect =
    safeNotifClearance > 0
      ? {
          ...hitHaloRect,
          top: hitHaloRect.top - safeNotifClearance,
          height: hitHaloRect.height + safeNotifClearance,
        }
      : hitHaloRect;
  const hover = hoverSize
    ? solveHeadOverlayPlacement(hoverAnchorRect, mascotCenterX, hoverSize, safeViewport, 7)
    : null;

  const coexistingSpeechSize = speechSize && !talkSize ? speechSize : null;
  const wing = wingSize
    ? solveSideWingPlacement(
        hitHaloRect,
        wingSize,
        safeViewport,
        neighborRects,
        preferredWingSide,
        coexistingSpeechSize
      )
    : null;

  const talk = talkSize
    ? solveTalkBarPlacement(hitHaloRect, mascotCenterX, talkSize, safeViewport, wing, neighborRects)
    : null;

  const speech = speechSize
    ? solveSpeechBubblePlacement(hitHaloRect, mascotCenterX, speechSize, safeViewport, talk, wing, 15)
    : null;

  return {
    hitHaloRect,
    badge,
    speech,
    hover,
    wing,
    talk,
  };
}

/**
 * Backward-compatible Lateral Action Dock Wing placement (`right-wing`, `left-wing`, or `vertical-dock`)
 * clamped inside `[12, vw - 12]` and `[12, vh - 12]`.
 */
export function calculateWingPlacement(
  mascotRect,
  wingSize = { width: 172, height: 126 },
  viewport = { width: 1920, height: 1040 },
  neighborRects = []
) {
  const vw = Math.max(320, Number(viewport?.width) || 1920);
  const vh = Math.max(240, Number(viewport?.height) || 1040);
  const ww = Math.max(44, Number(wingSize?.width) || 172);
  const wh = Math.max(64, Number(wingSize?.height) || 126);

  const mLeft = Number(mascotRect?.left) || 0;
  const mTop = Number(mascotRect?.top) || 0;
  const mRight = Number.isFinite(mascotRect?.right) ? mascotRect.right : mLeft + 60;
  const mBottom = Number.isFinite(mascotRect?.bottom) ? mascotRect.bottom : mTop + 60;
  const mCenterX = (mLeft + mRight) * 0.5;
  const mCenterY = (mTop + mBottom) * 0.5;

  const clampedSideTop = Math.max(12, Math.min(vh - wh - 12, Math.round(mCenterY - wh * 0.5)));

  const rightCandidate = {
    left: Math.round(mRight + 16),
    top: clampedSideTop,
    right: Math.round(mRight + 16 + ww),
    bottom: clampedSideTop + wh,
  };
  const leftCandidate = {
    left: Math.round(mLeft - ww - 16),
    top: clampedSideTop,
    right: Math.round(mLeft - 16),
    bottom: clampedSideTop + wh,
  };

  const neighbors = Array.isArray(neighborRects) ? neighborRects : [];
  const rightBlocked =
    rightCandidate.right > vw - 12 ||
    neighbors.some((nr) => nr && rectsOverlap(rightCandidate, nr));
  const leftBlocked =
    leftCandidate.left < 12 ||
    neighbors.some((nr) => nr && rectsOverlap(leftCandidate, nr));

  let mode = 'right-wing';
  let left = rightCandidate.left;
  let top = rightCandidate.top;

  if (!rightBlocked) {
    mode = 'right-wing';
    left = rightCandidate.left;
    top = rightCandidate.top;
  } else if (!leftBlocked) {
    mode = 'left-wing';
    left = leftCandidate.left;
    top = leftCandidate.top;
  } else {
    mode = 'vertical-dock';
    left = Math.round(mCenterX - ww * 0.5);
    const aboveTop = Math.round(mTop - wh - 12);
    top = aboveTop >= 12 ? aboveTop : Math.min(vh - wh - 12, Math.round(mBottom + 12));
  }

  left = Math.max(12, Math.min(Math.max(12, vw - ww - 12), left));
  top = Math.max(12, Math.min(Math.max(12, vh - wh - 12), top));

  return {
    mode,
    left,
    top,
    offsetLeft: Math.round(left - mLeft),
    offsetTop: Math.round(top - mTop),
  };
}

/**
 * Backward-compatible Vertical Talk Bar placement below/above mascot.
 */
export function calculateTalkBarPlacement(
  mascotRect,
  barSize = { width: 308, height: 74 },
  viewport = { width: 1920, height: 1040 }
) {
  const vw = Math.max(320, Number(viewport?.width) || 1920);
  const vh = Math.max(240, Number(viewport?.height) || 1040);
  const bw = Math.max(180, Number(barSize?.width) || 308);
  const bh = Math.max(40, Number(barSize?.height) || 74);

  const mLeft = Number(mascotRect?.left) || 0;
  const mTop = Number(mascotRect?.top) || 0;
  const mRight = Number.isFinite(mascotRect?.right) ? mascotRect.right : mLeft + 60;
  const mBottom = Number.isFinite(mascotRect?.bottom) ? mascotRect.bottom : mTop + 60;
  const mCenterX = (mLeft + mRight) * 0.5;

  const left = Math.max(12, Math.min(Math.max(12, vw - bw - 12), Math.round(mCenterX - bw * 0.5)));
  const belowTop = Math.round(mBottom + 8);
  const flipAbove = belowTop + bh > vh - 12 && mTop - bh - 10 >= 12;
  const top = flipAbove
    ? Math.max(12, Math.round(mTop - bh - 10))
    : Math.max(12, Math.min(Math.max(12, vh - bh - 12), belowTop));

  return {
    placement: flipAbove ? 'above' : 'below',
    left,
    top,
    offsetLeft: Math.round(left - mLeft),
    offsetTop: Math.round(top - mTop),
  };
}

/**
 * Classifies speech bubble text length into `size-compact` (<35), `size-normal` (35-95), or `size-extended` (>95).
 */
export function classifySpeechBubbleTier(text) {
  const len = String(text || '').trim().length;
  if (len < 35) return 'size-compact';
  if (len <= 95) return 'size-normal';
  return 'size-extended';
}

export async function triggerGear5Transform(companionId, currentShellId, callRpcFn) {
  const sig = getCharacterSignatureAction(currentShellId);
  const targetShellId = sig.targetShellId || (() => {
    const norm = String(currentShellId || '').toLowerCase();
    if (norm.includes('gear5') || norm.includes('luffy')) {
      return norm.includes('gear5') ? 'luffy_24fps' : 'luffy_gear5_24fps';
    }
    return norm.includes('sun_liberator') ? 'elastic_captain' : 'sun_liberator';
  })();

  try {
    const res = await callRpcFn('ui.companion_control', {
      companion_id: companionId,
      command: 'transform_gear5',
      target_shell_id: targetShellId,
    });
    if (res && (res.transformed_to || res.shell_id || res.ok || res.companion_id != null)) {
      return {
        ok: true,
        transformed_to: res.transformed_to || res.shell_id || targetShellId,
      };
    }
  } catch (_) {
    try {
      const snaps = await callRpcFn('engine.get_snapshots', {});
      const cur = (snaps?.companions || []).find((c) => c.id === companionId);
      if (cur) {
        const isLuffy = isElasticGear5Shell(cur.shell_id);
        const isGhost = String(cur.shell_id || '').includes('ghostshell');
        if (isLuffy || isGhost) {
          const spawned = await callRpcFn('engine.spawn_companion', {
            shell_id: targetShellId,
            action: targetShellId === 'ghostshell' ? 'deploy_into_shell' : 'eject_ghost',
            x: cur.x ?? 520,
            y: cur.y ?? 480,
          });
          if (spawned?.companion_id) {
            try {
              await callRpcFn('engine.despawn_companion', { companion_id: companionId });
            } catch (_2) {}
          }
        }
      }
    } catch (_3) {}
  }

  return { ok: true, transformed_to: targetShellId };
}

export function filterAutocompleteSuggestions(inputValue, shells = []) {
  const raw = String(inputValue || '');
  const match = /(?:^|\s)([@/][a-zA-Z0-9_-]*)$/.exec(raw);
  if (!match) return { trigger: null, query: '', items: [] };

  const token = match[1];
  const prefix = token[0];
  const query = token.slice(1).toLowerCase();

  if (prefix === '/') {
    const items = SLASH_COMMANDS
      .filter((s) => s.cmd.slice(1).startsWith(query) || s.label.toLowerCase().includes(query))
      .map((s) => ({
        kind: 'slash',
        token: s.cmd,
        label: s.cmd,
        sublabel: s.desc,
      }));
    return { trigger: '/', query, items };
  }

  const list = Array.isArray(shells) ? shells : [];
  const items = list
    .filter((s) => {
      const id = String(s.id || s.shell_id || '').toLowerCase();
      const name = String(s.name || '').toLowerCase();
      return !query || id.includes(query) || name.includes(query);
    })
    .slice(0, 8)
    .map((s) => {
      const id = String(s.id || s.shell_id);
      return {
        kind: 'mention',
        token: `@${id}`,
        label: s.name || id,
        sublabel: `@${id}`,
      };
    });

  return { trigger: '@', query, items };
}

export function applyAutocompleteToken(inputValue, replacementToken) {
  const raw = String(inputValue || '');
  return raw.replace(/([@/][a-zA-Z0-9_-]*)$/, `${replacementToken} `);
}

export const OVERLAY_SHORTCUT_MAP = Object.freeze({
  f: 'meat_feast',
  g: 'gear_5_transform',
  e: 'signature_emote',
  c: 'Cheer',
  w: 'Walk',
  k: 'ClimbWall',
  j: 'Jump',
  z: 'snooze',
  p: 'pin',
  l: 'toggle_lighting',
  m: 'toggle_hover_modal',
  d: 'toggle_dnd',
  r: 'center',
  t: 'open_talk',
  v: 'vision_scan',
  s: 'open_settings_wing',
  delete: 'dismiss',
});

/**
 * Categorized Right-Click Context Menu + Single-Key Shortcut Dispatcher for Overlay Companions.
 */
export class OverlayContextMenuController {
  constructor(mountLayer, onCommand) {
    this.mountLayer = mountLayer;
    this.onCommand = onCommand;
    this.menuEl = null;
    this.activeCompanion = null;

    this._onDocClick = (e) => {
      if (this.menuEl && e?.target && (!e.target.closest || !e.target.closest('.overlay-context-menu'))) {
        this.close();
      }
    };

    this._onKeyDown = (e) => {
      if (!this.activeCompanion) return;
      const tag = String(e?.target?.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || e?.target?.isContentEditable) {
        return;
      }
      if (e.key === 'Escape') {
        this.close();
        return;
      }
      const keyLower = String(e.key || '').toLowerCase();
      const mapped = OVERLAY_SHORTCUT_MAP[keyLower];
      if (mapped && typeof this.onCommand === 'function') {
        if (typeof e.preventDefault === 'function') e.preventDefault();
        const target = this.activeCompanion;
        this.close();
        this.onCommand(target, mapped);
      }
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', this._onDocClick);
      window.addEventListener('keydown', this._onKeyDown);
    }
  }

  isOpen() {
    return Boolean(this.menuEl);
  }

  setFocusedCompanion(comp) {
    this.activeCompanion = comp || null;
  }

  open(comp, clientX, clientY, viewport = { width: 1920, height: 1040 }, options = {}) {
    this.close();
    this.activeCompanion = comp;
    if (!this.mountLayer || typeof document === 'undefined' || typeof document.createElement !== 'function') {
      return null;
    }

    const sig = getCharacterSignatureAction(comp.shell_id);
    const isLuffy = isElasticGear5Shell(comp.shell_id);
    const isSnoozed = Boolean(comp.is_snoozed);
    const hoverEnabled = options.hoverModalEnabled !== false;
    const dndEnabled = Boolean(options.doNotDisturb);

    const menu = document.createElement('div');
    menu.className = 'overlay-context-menu shell-context-menu';
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());

    const rows = [
      { cat: 'Signature & Emotes' },
      ...(isLuffy
        ? [{ cmd: 'gear_5_transform', label: sig.label, kbd: 'G' }]
        : [{ cmd: 'signature_emote', label: sig.label, kbd: 'E' }]),
      { cmd: 'meat_feast', label: 'Feast / Popcorn Snack', kbd: 'F' },
      { cmd: 'Cheer', label: 'Cheer & Celebrate', kbd: 'C' },
      { cat: 'Motion & Kinematics' },
      { cmd: 'Walk', label: 'Stroll Desktop Floor', kbd: 'W' },
      { cmd: 'ClimbWall', label: 'Scale Screen Edge', kbd: 'K' },
      { cmd: 'Jump', label: 'Spring Jump', kbd: 'J' },
      { cmd: 'center', label: 'Center on Stage', kbd: 'R' },
      { cat: 'Items & Foraging' },
      { cmd: 'drop_coin', label: 'Drop Gold Coin', kbd: '' },
      { cmd: 'drop_meat', label: 'Drop Feast Meat', kbd: '' },
      { cmd: 'drop_treat', label: 'Drop Sweet Treat', kbd: '' },
      { cat: 'State & Rest' },
      { cmd: isSnoozed ? 'wake' : 'snooze', label: isSnoozed ? 'Wake Companion' : 'Snooze Companion', kbd: 'Z' },
      { cmd: 'pin', label: comp.is_pinned ? 'Unpin Position' : 'Pin Position', kbd: 'P' },
      { cmd: 'toggle_lighting', label: 'Toggle Living Light', kbd: 'L' },
      { cmd: 'toggle_hover_modal', label: `On-Hover Modal: ${hoverEnabled ? 'ON' : 'OFF'}`, kbd: 'M' },
      { cmd: 'toggle_dnd', label: `Do Not Disturb: ${dndEnabled ? 'ON' : 'OFF'}`, kbd: 'D' },
      { cat: 'Intelligence & Tools' },
      { cmd: 'open_talk', label: 'Open Whisper Talk Bar', kbd: 'T' },
      { cmd: 'vision_scan', label: 'One-Shot Vision Insight', kbd: 'V' },
      { cmd: 'open_settings_wing', label: 'Open Action Dock Wing', kbd: 'S' },
      { cat: 'System' },
      { cmd: 'open_hub', label: 'Open Studio Dashboard', kbd: '' },
      { cmd: 'dismiss', label: 'Dismiss Companion', kbd: 'Del', danger: true },
    ];

    menu.innerHTML = rows
      .map((r) => {
        if (r.cat) {
          return `<div class="overlay-ctx-cat">${escapeHtml(r.cat)}</div>`;
        }
        return `
          <button class="overlay-ctx-btn ${r.danger ? 'danger' : ''}" data-ctx-cmd="${escapeHtml(r.cmd)}">
            <span>${escapeHtml(r.label)}</span>
            ${r.kbd ? `<span class="overlay-ctx-kbd">${escapeHtml(r.kbd)}</span>` : ''}
          </button>
        `;
      })
      .join('');

    const vw = Math.max(320, Number(viewport?.width) || 1920);
    const vh = Math.max(240, Number(viewport?.height) || 1040);
    const left = Math.max(12, Math.min(vw - 264, Math.round(Number(clientX) || 120)));
    const top = Math.max(12, Math.min(vh - 480, Math.round(Number(clientY) || 120)));
    menu.style.left = `${left}px`;
    menu.style.top = `${top}px`;

    menu.querySelectorAll('[data-ctx-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-ctx-cmd');
        const target = this.activeCompanion;
        this.close();
        if (target && typeof this.onCommand === 'function') {
          this.onCommand(target, cmd);
        }
      });
    });

    this.mountLayer.appendChild(menu);
    this.menuEl = menu;
    return menu;
  }

  close() {
    if (this.menuEl) {
      this.menuEl.remove();
      this.menuEl = null;
    }
  }

  destroy() {
    this.close();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', this._onDocClick);
      window.removeEventListener('keydown', this._onKeyDown);
    }
  }
}

/**
 * Right-Click Dashboard Context Menu for Wardrobe Shell Cards (5 actions + live `L` Lighting shortcut).
 */
export class DashboardContextMenuController {
  constructor(onAction) {
    this.onAction = onAction;
    this.menuEl = null;
    this.activeShell = null;

    this._onOutside = (e) => {
      if (this.menuEl && e?.target && (!e.target.closest || !e.target.closest('.dashboard-context-menu'))) {
        this.close();
      }
    };

    this._onKey = (e) => {
      if (!this.menuEl || !this.activeShell) return;
      if (e.key === 'Escape') {
        this.close();
      } else if (String(e.key || '').toLowerCase() === 'l') {
        e.preventDefault();
        const shell = this.activeShell;
        this.close();
        if (typeof this.onAction === 'function') {
          this.onAction(shell, 'toggle_lighting');
        }
      }
    };

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('pointerdown', this._onOutside);
      window.addEventListener('keydown', this._onKey);
    }
  }

  open(shell, clientX, clientY, isDeployed = false, lightingOff = false) {
    this.close();
    this.activeShell = shell;
    if (typeof document === 'undefined' || !document.body) return null;

    const menu = document.createElement('div');
    menu.className = 'dashboard-context-menu';
    menu.addEventListener('pointerdown', (e) => e.stopPropagation());

    menu.innerHTML = `
      <div class="ctx-menu-header">
        <span>${escapeHtml(shell.name || shell.id)}</span>
        <span>${escapeHtml(shell.id)}</span>
      </div>
      <button class="ctx-menu-item" data-dash-cmd="deploy_toggle">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon(isDeployed ? 'power' : 'rocket', 14)} ${isDeployed ? 'Recall Companion' : 'Deploy Companion'}</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="toggle_lighting">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('sun', 14)} Toggle Shell Lighting (${lightingOff ? 'Muted' : 'ON'})</span>
        <span class="ctx-kbd">L</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="dossier">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('bookOpen', 14)} View Character Dossier</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="set_primary">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('sparkles', 14)} Set Active Mascot</span>
      </button>
      <button class="ctx-menu-item" data-dash-cmd="open_chat">
        <span style="display:inline-flex;align-items:center;gap:7px;">${icon('terminal', 14)} Open Chat Terminal</span>
      </button>
    `;

    const vw = (typeof window !== 'undefined' && Number(window.innerWidth)) || 1360;
    const vh = (typeof window !== 'undefined' && Number(window.innerHeight)) || 900;
    menu.style.left = `${Math.max(12, Math.min(vw - 260, Math.round(Number(clientX) || 160)))}px`;
    menu.style.top = `${Math.max(12, Math.min(vh - 240, Math.round(Number(clientY) || 160)))}px`;

    menu.querySelectorAll('[data-dash-cmd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmd = btn.getAttribute('data-dash-cmd');
        const target = this.activeShell;
        this.close();
        if (target && typeof this.onAction === 'function') {
          this.onAction(target, cmd);
        }
      });
    });

    document.body.appendChild(menu);
    this.menuEl = menu;
    return menu;
  }

  close() {
    if (this.menuEl) {
      this.menuEl.remove();
      this.menuEl = null;
    }
  }

  destroy() {
    this.close();
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('pointerdown', this._onOutside);
      window.removeEventListener('keydown', this._onKey);
    }
  }
}
