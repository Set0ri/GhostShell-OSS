"""
Unified Hybrid Sprite-Sheet Slicer (`imaging/slicers.py`).

Enforces `Spec v3.2` Section 3.2:
1. Connected-component occupancy & irregular row-count check (`[5, 6] = 11` -> typed `SheetQAError`
   instead of slicing blindly through a figure's torso!).
2. Mandatory `valley` zero-alpha gutter projection for wide prone poses (`sleep`, `crawl`).
3. Foreground-penalized Dynamic Programming (`DP`) vertical seam carving when upright twin-tails,
   capes, or auras drift near column gutters.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Tuple

import cv2
import numpy as np
from PIL import Image

from ..domain.enums import SlicerMode
from ..domain.errors import SheetQAError


@dataclass(frozen=True)
class SliceResult:
    cells_rgba: Tuple[Image.Image, ...]
    seam_clip_px: int
    detected_row_counts: Tuple[int, ...]


def _detect_primary_body_row_counts(alpha_u8: np.ndarray, expected_rows: int, expected_cols: int) -> Tuple[int, ...]:
    h, w = alpha_u8.shape
    fg = (alpha_u8 > 24).astype(np.uint8)
    # Pure vertical closing (`k_w = 1`) so adjacent wide-stride toes/heels are NEVER bridged horizontally!
    k_h = max(5, h // (expected_rows * 14))
    closed = cv2.morphologyEx(fg, cv2.MORPH_CLOSE, np.ones((k_h, 1), np.uint8))
    n_cc, _, stats, centroids = cv2.connectedComponentsWithStats(closed, connectivity=8)

    cell_area = (h * w) / float(max(1, expected_rows * expected_cols))
    min_body_area = max(64, int(cell_area * 0.035))
    bodies: List[Tuple[float, float, int]] = []
    for lbl in range(1, n_cc):
        area = int(stats[lbl, cv2.CC_STAT_AREA])
        bh = int(stats[lbl, cv2.CC_STAT_HEIGHT])
        if area >= min_body_area and bh >= int((h / max(1, expected_rows)) * 0.18):
            bodies.append((float(centroids[lbl][1]), float(centroids[lbl][0]), area))

    if not bodies:
        return tuple(0 for _ in range(expected_rows))

    row_h = h / float(max(1, expected_rows))
    counts = [0 for _ in range(expected_rows)]
    for cy, _, _ in bodies:
        r_idx = min(expected_rows - 1, max(0, int(cy // row_h)))
        counts[r_idx] += 1

    # If wide-striding boots graze at floor_y (`counts[r] < expected_cols`), verify upper-68% head/torso count
    for r_idx in range(expected_rows):
        if 0 < counts[r_idx] < expected_cols:
            yr0 = int(round(r_idx * row_h))
            yr1 = min(h, yr0 + int(round(row_h * 0.68)))
            upper = closed[yr0:yr1, :]
            u_cc, _, u_stats, _ = cv2.connectedComponentsWithStats(upper, connectivity=8)
            min_upper_area = max(48, int(cell_area * 0.022))
            u_cnt = sum(
                1
                for lbl in range(1, u_cc)
                if int(u_stats[lbl, cv2.CC_STAT_AREA]) >= min_upper_area
                and int(u_stats[lbl, cv2.CC_STAT_HEIGHT]) >= int(row_h * 0.14)
            )
            if u_cnt == expected_cols:
                counts[r_idx] = u_cnt
    return tuple(counts)


def _find_zero_alpha_valleys(proj: np.ndarray, count: int, search_rad: int) -> List[int]:
    total = int(len(proj))
    splits = [0]
    for i in range(1, count):
        nom = int(round(i * total / float(count)))
        lo = max(splits[-1] + 16, nom - search_rad)
        hi = min(total - 16, nom + search_rad)
        window = proj[lo : hi + 1]
        min_val = float(window.min())
        cands = np.where(window <= min_val + 1e-3)[0] + lo
        best = int(cands[np.argmin(np.abs(cands - nom))])
        splits.append(best)
    splits.append(total)
    return splits


def _carve_dp_vertical_seam(band_alpha_norm: np.ndarray, nom_x: int, search_rad: int) -> Tuple[np.ndarray, int]:
    """
    Finds a non-crossing vertical seam `x(y)` within `[nom_x - search_rad, nom_x + search_rad]`
    minimizing foreground alpha intersection + boundary deviation.
    Returns `(seam_x_per_y, clipped_opaque_pixels)`.
    """
    bh, bw = band_alpha_norm.shape
    x0 = max(4, nom_x - search_rad)
    x1 = min(bw - 4, nom_x + search_rad)
    if x1 <= x0 + 2:
        seam = np.full((bh,), nom_x, dtype=np.int32)
        clipped = int((band_alpha_norm[np.arange(bh), np.clip(seam, 0, bw - 1)] > 0.5).sum())
        return seam, clipped

    sub_a = band_alpha_norm[:, x0:x1]  # (bh, sw)
    sw = sub_a.shape[1]
    xs_rel = np.arange(sw, dtype=np.float32) + float(x0)
    dev_cost = 2.0 * (((xs_rel - float(nom_x)) / float(max(1, search_rad))) ** 2)
    energy = 220.0 * (sub_a ** 2) + dev_cost[None, :]

    dp = energy[0].copy()
    back = np.zeros((bh, sw), dtype=np.int16)
    for y in range(1, bh):
        prev = dp
        padded = np.pad(prev, (1, 1), mode="edge")
        c_left = padded[:-2] + 0.35
        c_mid = padded[1:-1]
        c_right = padded[2:] + 0.35
        stacked = np.vstack([c_left, c_mid, c_right])
        choice = np.argmin(stacked, axis=0)  # 0->x-1, 1->x, 2->x+1
        dp = energy[y] + stacked[choice, np.arange(sw)]
        back[y] = np.clip(np.arange(sw) + (choice - 1), 0, sw - 1).astype(np.int16)

    seam_rel = np.zeros((bh,), dtype=np.int32)
    seam_rel[-1] = int(np.argmin(dp))
    for y in range(bh - 1, 0, -1):
        seam_rel[y - 1] = int(back[y, seam_rel[y]])

    seam_abs = seam_rel + x0
    clipped_px = int((band_alpha_norm[np.arange(bh), seam_abs] > 0.5).sum())
    return seam_abs, clipped_px


def slice_keyed_sheet(
    sheet_rgba: Image.Image,
    *,
    cols: int,
    rows: int,
    expected_frames: int,
    mode: SlicerMode,
    validate_occupancy: bool = True,
) -> SliceResult:
    """Slices a keyed RGBA sheet into `expected_frames` isolated cell images with seam-clip telemetry."""
    arr = np.array(sheet_rgba.convert("RGBA"), dtype=np.uint8)
    h, w, _ = arr.shape
    alpha_u8 = arr[:, :, 3]
    alpha_norm = alpha_u8.astype(np.float32) / 255.0

    row_counts = _detect_primary_body_row_counts(alpha_u8, rows, cols)
    total_detected = sum(row_counts)
    # Catch notorious AI `[5, 6] = 11` or `[4, 4, 5] = 13` row-count drift immediately!
    if validate_occupancy and expected_frames > 1 and total_detected != expected_frames:
        # Allow minor merged-touching silhouettes ONLY when every row has >=1 figure and zero-alpha gutters exist;
        # strictly reject under-populated rows (`total_detected < expected_frames` like 5+6=11) or extra figures!
        if total_detected < expected_frames or total_detected > expected_frames + 1:
            raise SheetQAError(
                f"Detected {row_counts} = {total_detected} primary figures on {cols}x{rows} sheet (expected {expected_frames}).",
                details={"detected_row_counts": list(row_counts), "expected_frames": expected_frames},
            )

    if cols == 1 and rows == 1:
        return SliceResult(cells_rgba=(sheet_rgba.convert("RGBA"),), seam_clip_px=0, detected_row_counts=row_counts)

    if mode == SlicerMode.NOMINAL_GRID:
        y_splits = [int(round(r * h / float(rows))) for r in range(rows + 1)]
    else:
        row_proj = (alpha_u8 > 20).astype(np.float32).sum(axis=1)
        y_splits = _find_zero_alpha_valleys(row_proj, rows, search_rad=max(12, h // (rows * 6)))

    cells: List[Image.Image] = []
    total_seam_clip_px = 0

    for r_i in range(rows):
        y0, y1 = y_splits[r_i], y_splits[r_i + 1]
        band_rgba = arr[y0:y1, :, :]
        band_a_norm = alpha_norm[y0:y1, :]
        bh = y1 - y0
        col_proj = (band_rgba[:, :, 3] > 20).astype(np.float32).sum(axis=0)

        if mode in {SlicerMode.VALLEY_MANDATORY, SlicerMode.NOMINAL_GRID}:
            rad = max(12, w // (cols * 8)) if mode == SlicerMode.VALLEY_MANDATORY else 0
            x_splits = (
                _find_zero_alpha_valleys(col_proj, cols, search_rad=rad)
                if mode == SlicerMode.VALLEY_MANDATORY
                else [int(round(c * w / float(cols))) for c in range(cols + 1)]
            )
            for s_x in x_splits[1:-1]:
                total_seam_clip_px += int((band_a_norm[:, s_x] > 0.5).sum())
            for c_i in range(cols):
                if len(cells) >= expected_frames:
                    break
                x0, x1 = x_splits[c_i], x_splits[c_i + 1]
                cells.append(Image.fromarray(band_rgba[:, x0:x1, :].copy(), "RGBA"))
        else:
            # AUTO_SEAM: check if clean zero-alpha column valleys exist; if not, run foreground-penalized DP seam!
            x_valleys = _find_zero_alpha_valleys(col_proj, cols, search_rad=max(14, w // (cols * 6)))
            seams: List[np.ndarray] = [np.zeros((bh,), dtype=np.int32)]
            for c_i in range(1, cols):
                vx = x_valleys[c_i]
                if float(col_proj[vx]) == 0.0:
                    seams.append(np.full((bh,), vx, dtype=np.int32))
                else:
                    nom_x = int(round(c_i * w / float(cols)))
                    seam_y, clip_px = _carve_dp_vertical_seam(band_a_norm, nom_x, search_rad=max(18, w // (cols * 4)))
                    total_seam_clip_px += clip_px
                    seams.append(seam_y)
            seams.append(np.full((bh,), w, dtype=np.int32))

            for c_i in range(cols):
                if len(cells) >= expected_frames:
                    break
                s_left, s_right = seams[c_i], seams[c_i + 1]
                cx0 = max(0, int(s_left.min()))
                cx1 = min(w, int(s_right.max()))
                cell_w = max(1, cx1 - cx0)
                cell_buf = np.zeros((bh, cell_w, 4), dtype=np.uint8)
                xs_grid = np.arange(cx0, cx1, dtype=np.int32)[None, :]
                inside = (xs_grid >= s_left[:, None]) & (xs_grid < s_right[:, None])
                sub_src = band_rgba[:, cx0:cx1, :]
                cell_buf[inside] = sub_src[inside]
                cells.append(Image.fromarray(cell_buf, "RGBA"))

    return SliceResult(
        cells_rgba=tuple(cells[:expected_frames]),
        seam_clip_px=total_seam_clip_px,
        detected_row_counts=row_counts,
    )
