"""Quantitative Gate-1 & Gate-3 QA telemetry (`qa/metrics.py`)."""

from __future__ import annotations

from dataclasses import asdict, dataclass
from typing import Any, Dict, Mapping, Sequence

import numpy as np
from PIL import Image


@dataclass(frozen=True)
class Gate1BaselineMetrics:
    views_present: Tuple[str, ...]
    heights_px: Dict[str, int]
    height_spread_pct: float
    border_clipped_views: Tuple[str, ...]
    prior_cluster_count: int
    semantic_class_counts: Dict[str, int]

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


@dataclass(frozen=True)
class SheetQAMetrics:
    frame_count: int
    empty_frames: int
    green_spill_pct: float
    seam_clip_px: int
    pin_drift_px: float
    loop_snap_delta_px: float
    max_disp_256_px: float

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


from typing import Tuple


def compute_gate1_metrics(
    views_rgba: Mapping[str, Image.Image],
    semantic_labels: Sequence[str],
) -> Gate1BaselineMetrics:
    heights: Dict[str, int] = {}
    clipped: list[str] = []

    for name, im in views_rgba.items():
        arr = np.array(im.convert("RGBA"), dtype=np.uint8)
        h, w, _ = arr.shape
        ys, xs = np.where(arr[:, :, 3] > 28)
        if len(ys) == 0:
            heights[name] = 0
            clipped.append(name)
            continue
        heights[name] = int(ys.max() - ys.min() + 1)
        if int(ys.min()) <= 1 or int(ys.max()) >= h - 2 or int(xs.min()) <= 1 or int(xs.max()) >= w - 2:
            clipped.append(name)

    orth_heights = [v for k, v in heights.items() if k in {"front", "side", "back"} and v > 0]
    if len(orth_heights) >= 2:
        med_h = float(np.median(orth_heights))
        spread_pct = round(100.0 * (max(orth_heights) - min(orth_heights)) / max(1.0, med_h), 3)
    else:
        spread_pct = 0.0

    sem_counts: Dict[str, int] = {}
    for lbl in semantic_labels:
        sem_counts[lbl] = sem_counts.get(lbl, 0) + 1

    return Gate1BaselineMetrics(
        views_present=tuple(views_rgba.keys()),
        heights_px=heights,
        height_spread_pct=spread_pct,
        border_clipped_views=tuple(clipped),
        prior_cluster_count=len(semantic_labels),
        semantic_class_counts=sem_counts,
    )


def compute_sheet_qa_metrics(
    *,
    staged_frames_768: Sequence[Image.Image],
    green_spill_pct: float,
    seam_clip_px: int,
    pin_drift_px: float,
    loop_snap_delta_px: float,
    max_disp_256_px: float,
) -> SheetQAMetrics:
    empty = 0
    for fr in staged_frames_768:
        arr = np.array(fr.convert("RGBA"), dtype=np.uint8)
        if int((arr[:, :, 3] > 28).sum()) < 64:
            empty += 1

    return SheetQAMetrics(
        frame_count=len(staged_frames_768),
        empty_frames=empty,
        green_spill_pct=round(float(green_spill_pct), 4),
        seam_clip_px=int(seam_clip_px),
        pin_drift_px=round(float(pin_drift_px), 4),
        loop_snap_delta_px=round(float(loop_snap_delta_px), 6),
        max_disp_256_px=round(float(max_disp_256_px), 4),
    )
