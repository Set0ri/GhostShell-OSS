"""Canonical `768x768` staging, dual-set renderers (`pure_cel` & `subtle_motion`), `24fps_on2s` timing, and GIF encoder."""

from __future__ import annotations

from .gif_encoder import EncodedDeliverables, encode_variant_deliverables
from .pure_cel import render_pure_cel_set
from .staging import StagedSequence768, downsample_premultiplied_lanczos, stage_cells_to_canonical_768
from .subtle_motion import SubtleMotionResult, render_subtle_motion_set
from .timing import compute_24fps_on2s_delays_ms

__all__ = [
    "EncodedDeliverables",
    "StagedSequence768",
    "SubtleMotionResult",
    "compute_24fps_on2s_delays_ms",
    "downsample_premultiplied_lanczos",
    "encode_variant_deliverables",
    "render_pure_cel_set",
    "render_subtle_motion_set",
    "stage_cells_to_canonical_768",
]
