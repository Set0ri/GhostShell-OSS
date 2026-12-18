"""
GhostNShell 2.0 Pipeline SDK — Sprite Quality Arbiter (`quality_arbiter.py`).

Validates frame jitter, semi-transparent white alpha halos, bounding-box clipping,
and ground-anchor baseline drift across all animation formats.
"""

from __future__ import annotations

import math
from dataclasses import dataclass, field
from typing import Dict, List, Sequence, Tuple

from .formats import FrameBuffer


@dataclass
class QualityReport:
    passed: bool
    frame_count: int
    max_baseline_drift_px: int
    max_centroid_jitter_px: float
    halo_ratio: float
    clipped_frame_indices: List[int] = field(default_factory=list)
    empty_frame_indices: List[int] = field(default_factory=list)
    warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> Dict[str, object]:
        return {
            "passed": self.passed,
            "frame_count": self.frame_count,
            "max_baseline_drift_px": self.max_baseline_drift_px,
            "max_centroid_jitter_px": round(self.max_centroid_jitter_px, 3),
            "halo_ratio": round(self.halo_ratio, 5),
            "clipped_frame_indices": self.clipped_frame_indices,
            "empty_frame_indices": self.empty_frame_indices,
            "warnings": self.warnings,
        }


class QualityArbiter:
    """Deterministic frame quality validator for GhostNShell 2.0 sprites."""

    @staticmethod
    def evaluate(
        frames: Sequence[FrameBuffer],
        max_allowed_baseline_drift_px: int = 4,
        max_allowed_jitter_px: float = 48.0,
        max_allowed_halo_ratio: float = 0.05,
        allow_vertical_arc: bool = False,
    ) -> QualityReport:
        if not frames:
            return QualityReport(
                passed=False,
                frame_count=0,
                max_baseline_drift_px=0,
                max_centroid_jitter_px=0.0,
                halo_ratio=0.0,
                warnings=["Sequence contains 0 frames"],
            )

        w0 = frames[0].width
        h0 = frames[0].height
        baselines: List[int] = []
        centroids: List[Tuple[float, float]] = []
        empty_indices: List[int] = []
        clipped_indices: List[int] = []
        warnings: List[str] = []

        total_visible_px = 0
        halo_fringe_px = 0

        for idx, fr in enumerate(frames):
            if fr.width != w0 or fr.height != h0:
                warnings.append(f"Frame {idx} dimensions {fr.width}x{fr.height} != {w0}x{h0}")

            bbox = fr.bounding_box(alpha_threshold=16)
            if bbox is None:
                empty_indices.append(idx)
                warnings.append(f"Frame {idx} has no visible opaque pixels")
                continue

            min_x, min_y, max_x, max_y = bbox
            baselines.append(max_y)
            if min_x == 0 or max_x == fr.width - 1 or min_y == 0:
                clipped_indices.append(idx)

            c = fr.centroid(alpha_threshold=16)
            if c is not None:
                centroids.append(c)

            px = fr.pixels
            for p in range(0, len(px), 4):
                a = px[p + 3]
                if a > 0:
                    total_visible_px += 1
                    if 8 <= a <= 80 and px[p] >= 240 and px[p + 1] >= 240 and px[p + 2] >= 240:
                        halo_fringe_px += 1

        max_drift = (max(baselines) - min(baselines)) if len(baselines) >= 2 else 0
        max_jitter = 0.0
        for i in range(1, len(centroids)):
            step = math.hypot(centroids[i][0] - centroids[i - 1][0], centroids[i][1] - centroids[i - 1][1])
            max_jitter = max(max_jitter, step)

        halo_ratio = (halo_fringe_px / total_visible_px) if total_visible_px > 0 else 0.0

        if not allow_vertical_arc and max_drift > max_allowed_baseline_drift_px:
            warnings.append(
                f"Baseline drift {max_drift}px exceeds max allowed {max_allowed_baseline_drift_px}px"
            )
        if max_jitter > max_allowed_jitter_px:
            warnings.append(
                f"Centroid step jitter {max_jitter:.2f}px exceeds max allowed {max_allowed_jitter_px:.2f}px"
            )
        if halo_ratio > max_allowed_halo_ratio:
            warnings.append(
                f"White alpha halo ratio {halo_ratio:.4f} exceeds max allowed {max_allowed_halo_ratio:.4f}"
            )

        passed = (
            len(empty_indices) == 0
            and (allow_vertical_arc or max_drift <= max_allowed_baseline_drift_px)
            and max_jitter <= max_allowed_jitter_px
            and halo_ratio <= max_allowed_halo_ratio
            and not any("dimensions" in w_msg for w_msg in warnings)
        )

        return QualityReport(
            passed=passed,
            frame_count=len(frames),
            max_baseline_drift_px=max_drift,
            max_centroid_jitter_px=max_jitter,
            halo_ratio=halo_ratio,
            clipped_frame_indices=clipped_indices,
            empty_frame_indices=empty_indices,
            warnings=warnings,
        )
