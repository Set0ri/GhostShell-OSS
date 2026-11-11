"""
Deterministic Post-Matting & Post-Slice Auto-Repair (`imaging/repair.py`).

Implements `Spec v3.2` Section 3.3:
1. `strip_separator_grid_lines`: Strips 1–2px uniform AI grid/separator lines near nominal cell seams.
2. Neighbor sliver filter: Removes tiny border-hugging fragments (`area < 2%` of main body and
   `>=80%` pixels within `3px` of cell border) while preserving 100% of legitimate interior detached
   FX (sleep bubbles, sparks, lightning).
3. Inward two-harmonic sinusoidal cloud contour feathering for flat-clipped ground steam cliffs (`<=6px`).
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import List, Sequence, Tuple

import cv2
import numpy as np
from PIL import Image


@dataclass(frozen=True)
class RepairStats:
    grid_lines_stripped: int
    border_slivers_removed: int
    steam_cliffs_feathered: int


def strip_separator_grid_lines(sheet_rgba: Image.Image, cols: int, rows: int) -> Tuple[Image.Image, int]:
    """Detects and clears 1–2px full-span uniform grid lines within `3px` of nominal cell boundaries."""
    if cols <= 1 and rows <= 1:
        return sheet_rgba, 0
    arr = np.array(sheet_rgba.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    stripped = 0

    for c_i in range(1, cols):
        nom_x = int(round(c_i * w / float(cols)))
        for x in range(max(0, nom_x - 3), min(w, nom_x + 4)):
            col_alpha = arr[:, x, 3] > 32
            if float(col_alpha.mean()) >= 0.96:
                rgb_col = arr[col_alpha, x, :3].astype(np.float32)
                std_max = float(rgb_col.std(axis=0).max()) if len(rgb_col) else 999.0
                if std_max < 12.0:
                    arr[:, x, 3] = 0
                    stripped += 1

    for r_i in range(1, rows):
        nom_y = int(round(r_i * h / float(rows)))
        for y in range(max(0, nom_y - 3), min(h, nom_y + 4)):
            row_alpha = arr[y, :, 3] > 32
            if float(row_alpha.mean()) >= 0.96:
                rgb_row = arr[y, row_alpha, :3].astype(np.float32)
                std_max = float(rgb_row.std(axis=0).max()) if len(rgb_row) else 999.0
                if std_max < 12.0:
                    arr[y, :, 3] = 0
                    stripped += 1

    return Image.fromarray(arr, "RGBA"), stripped


def _soften_flat_steam_cliff(cell_arr: np.ndarray, seed: int) -> bool:
    """
    If a bright low-chroma bottom/side cloud edge forms an unnatural straight seam cliff (`>=15%` cell span),
    feathers it inward by `<= 5px` using a deterministic two-harmonic cloud contour (`Spec v3.2` §3.3).
    """
    h, w, _ = cell_arr.shape
    alpha = cell_arr[:, :, 3]
    rgb = cell_arr[:, :, :3].astype(np.float32)
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    chroma = np.max(rgb, axis=-1) - np.min(rgb, axis=-1)
    is_steam_edge = (alpha > 160) & (luma > 205.0) & (chroma < 32.0)

    modified = False
    # Check left and right vertical cell borders (`x=0` and `x=w-1`)
    for side_x, direction in ((0, 1), (w - 1, -1)):
        ys = np.where(is_steam_edge[:, side_x])[0]
        if len(ys) >= max(16, int(0.15 * h)):
            y_lo, y_hi = int(ys.min()), int(ys.max())
            span = max(1, y_hi - y_lo + 1)
            for y in range(y_lo, y_hi + 1):
                u = float(y - y_lo)
                scallop = (
                    4.5
                    * (math.sin(math.pi * u / span) ** 2)
                    * (0.65 + 0.20 * math.cos(2.0 * math.pi * u / 18.0) + 0.15 * math.cos(2.0 * math.pi * u / 30.6 + seed))
                )
                depth = int(min(5, max(0, round(scallop))))
                for d in range(depth):
                    px = side_x + direction * d
                    if 0 <= px < w and is_steam_edge[y, px]:
                        fade = float(d) / float(max(1, depth))
                        cell_arr[y, px, 3] = int(round(cell_arr[y, px, 3] * fade * 0.35))
                        modified = True
    return modified


def auto_repair_sliced_cells(cells: Sequence[Image.Image]) -> Tuple[Tuple[Image.Image, ...], RepairStats]:
    """Cleans border neighbor slivers and flat-clipped steam cliffs while preserving legitimate detached FX."""
    out: List[Image.Image] = []
    slivers_removed = 0
    cliffs_feathered = 0

    for idx, cell in enumerate(cells):
        arr = np.array(cell.convert("RGBA"), dtype=np.uint8)
        h, w, _ = arr.shape
        fg = (arr[:, :, 3] > 20).astype(np.uint8)
        n_cc, labels, stats, _ = cv2.connectedComponentsWithStats(fg, connectivity=8)

        if n_cc > 1:
            areas = stats[1:, cv2.CC_STAT_AREA]
            main_area = int(areas.max())
            border_band = np.zeros((h, w), dtype=bool)
            border_band[:3, :] = True
            border_band[-3:, :] = True
            border_band[:, :3] = True
            border_band[:, -3:] = True

            for lbl in range(1, n_cc):
                area = int(stats[lbl, cv2.CC_STAT_AREA])
                comp = labels == lbl
                if area < max(12, int(0.02 * main_area)):
                    in_border_frac = float((comp & border_band).sum()) / float(max(1, area))
                    # Delete ONLY tiny border slivers (`>=80%` inside 3px border) or `<8px` dust specks!
                    if in_border_frac >= 0.80 or area < 8:
                        arr[comp, 3] = 0
                        slivers_removed += 1

        if _soften_flat_steam_cliff(arr, seed=idx + 1):
            cliffs_feathered += 1

        out.append(Image.fromarray(arr, "RGBA"))

    return tuple(out), RepairStats(
        grid_lines_stripped=0,
        border_slivers_removed=slivers_removed,
        steam_cliffs_feathered=cliffs_feathered,
    )
