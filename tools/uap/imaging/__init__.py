"""Gate-1 Lab GMM `ForegroundColorPrior`, linear YCoCg alpha unmixing, hybrid slicers, and auto-repair."""

from __future__ import annotations

from .color_prior import ForegroundColorPrior, extract_clean_master_rgba, fit_foreground_color_prior
from .matting import MattingResult, key_greenscreen_sheet
from .repair import RepairStats, auto_repair_sliced_cells, strip_separator_grid_lines
from .slicers import SliceResult, slice_keyed_sheet

__all__ = [
    "ForegroundColorPrior",
    "MattingResult",
    "RepairStats",
    "SliceResult",
    "auto_repair_sliced_cells",
    "extract_clean_master_rgba",
    "fit_foreground_color_prior",
    "key_greenscreen_sheet",
    "slice_keyed_sheet",
    "strip_separator_grid_lines",
]
