"""Automated Gate 1–4 deterministic evaluators (`qa/gates.py`)."""

from __future__ import annotations

from ..domain.errors import SheetQAError
from .metrics import Gate1BaselineMetrics, SheetQAMetrics


def evaluate_gate1_readiness(metrics: Gate1BaselineMetrics) -> None:
    """Verifies quantitative Gate-1 integrity before presenting the Turnkey Sheet for human sign-off."""
    required = {"hero_3q", "front", "side", "back"}
    missing = required - set(metrics.views_present)
    if missing:
        raise SheetQAError(f"Gate 1 missing required turnaround views: {sorted(missing)}", details=metrics.to_dict())
    if any(v <= 64 for v in metrics.heights_px.values()):
        raise SheetQAError("Gate 1 detected empty or tiny (<64px) character silhouette.", details=metrics.to_dict())
    if metrics.height_spread_pct > 12.0:
        raise SheetQAError(
            f"Gate 1 orthographic height spread ({metrics.height_spread_pct:.2f}%) exceeds 12% tolerance.",
            details=metrics.to_dict(),
        )


def evaluate_gate3_sheet(action_name: str, expected_frames: int, metrics: SheetQAMetrics) -> None:
    """Enforces Gate-3 quantitative invariants on every sliced & rendered action."""
    if metrics.frame_count != expected_frames:
        raise SheetQAError(
            f"Action '{action_name}' produced {metrics.frame_count} frames; expected {expected_frames}.",
            details=metrics.to_dict(),
        )
    if metrics.empty_frames > 0:
        raise SheetQAError(
            f"Action '{action_name}' contains {metrics.empty_frames} blank frame(s).",
            details=metrics.to_dict(),
        )
    if metrics.green_spill_pct > 1.50:
        raise SheetQAError(
            f"Action '{action_name}' residual green spill ({metrics.green_spill_pct:.2f}%) > 1.50% budget.",
            details=metrics.to_dict(),
        )
    if metrics.pin_drift_px > 0.01:
        raise SheetQAError(
            f"Action '{action_name}' pin_drift_px={metrics.pin_drift_px:.4f} violates 0.00px pin lock.",
            details=metrics.to_dict(),
        )
    if metrics.loop_snap_delta_px > 0.01:
        raise SheetQAError(
            f"Action '{action_name}' loop_snap_delta_px={metrics.loop_snap_delta_px:.4f} violates 0.000px C^2 dead-time lock.",
            details=metrics.to_dict(),
        )
