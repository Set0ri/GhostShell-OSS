// Shared desktop and Shell UI rig placement in viewport pixels.
export function clamp(val, min, max) {
  if (max < min) return min;
  return Math.max(min, Math.min(max, val));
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

// The studio preview reserves more space for its control hints.
const defaultHead = { width: 140, height: 24, minHeight: 22 };

export function solveHeadOverlayPlacement(anchorRect, mascotCenterX, overlaySize, safeViewport, gap = 7, head = defaultHead) {
  const maxAvailW = Math.max(80, safeViewport.safeRight - safeViewport.safeLeft);
  const w = Math.min(Math.max(60, Math.round(overlaySize?.width || head.width)), maxAvailW);
  const h = Math.max(head.minHeight, Math.round(overlaySize?.height || head.height));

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

export function resolveShellChromeLayout(input, head = defaultHead) {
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
    ? solveHeadOverlayPlacement(hoverAnchorRect, mascotCenterX, hoverSize, safeViewport, 7, head)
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
