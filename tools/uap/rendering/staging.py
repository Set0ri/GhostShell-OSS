"""
Canonical `768x768` Master Staging & Premultiplied `LANCZOS` Downsampler (`rendering/staging.py`).

Both Set A (`pure_cel`) and Set B (`subtle_motion`) start from the exact same `768x768` RGBA
staged sequence (`>= 24px` outer safety margin) and downsample to `256x256` and `128x128` via
premultiplied-alpha `LANCZOS` so silhouette edges never darken or blur.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, List, Sequence, Tuple

import numpy as np
from PIL import Image, ImageOps

from ..domain.enums import AnchorX, AnchorY, ScaleMode
from ..domain.specs import AnchorSpec

CANONICAL_STAGE_PX: int = 768
FLOOR_Y_768: int = 688
SIT_CROWN_Y_768: int = 160
TOP_GRIP_Y_768: int = 80
CENTER_Y_768: int = 384
CENTER_X_768: int = 384
SAFE_MARGIN_768: int = 24


@dataclass(frozen=True)
class StagedSequence768:
    frames_768: Tuple[Image.Image, ...]
    pin_masks_768: Tuple[np.ndarray, ...]
    head_boxes_768: Tuple[Tuple[int, int, int, int], ...]  # (x0, y0, x1, y1) per frame


def _measure_cell(cell_rgba: Image.Image) -> Dict[str, float]:
    arr = np.array(cell_rgba.convert("RGBA"), dtype=np.uint8)
    ys, xs = np.where(arr[:, :, 3] > 28)
    if len(ys) == 0:
        cx = cell_rgba.width * 0.5
        return {
            "x0": 0.0,
            "y0": 0.0,
            "x1": float(cell_rgba.width),
            "y1": float(cell_rgba.height),
            "w": 1.0,
            "h": 1.0,
            "boots_cx": cx,
            "torso_cx": cx,
            "bbox_cx": cx,
            "cell_h": float(cell_rgba.height),
        }
    x0, x1 = float(xs.min()), float(xs.max() + 1)
    y0, y1 = float(ys.min()), float(ys.max() + 1)
    h = max(1.0, y1 - y0)
    w = max(1.0, x1 - x0)

    # Planted sole midpoint (bottom 12% of silhouette)
    sole_band = ys >= (y1 - max(3.0, 0.12 * h))
    boots_cx = float(np.median(xs[sole_band])) if np.any(sole_band) else 0.5 * (x0 + x1)

    # Anatomical pelvis/ribcage median (middle 35%..68% height), immune to trailing twin-tails/steam
    torso_band = (ys >= (y0 + 0.35 * h)) & (ys <= (y0 + 0.68 * h))
    torso_cx = float(np.median(xs[torso_band])) if np.any(torso_band) else 0.5 * (x0 + x1)

    return {
        "x0": x0,
        "y0": y0,
        "x1": x1,
        "y1": y1,
        "w": w,
        "h": h,
        "boots_cx": boots_cx,
        "torso_cx": torso_cx,
        "bbox_cx": 0.5 * (x0 + x1),
        "cell_h": float(cell_rgba.height),
    }


def downsample_premultiplied_lanczos(frame_rgba: Image.Image, target_px: int) -> Image.Image:
    """Downsamples RGBA cleanly in premultiplied-alpha space using `Image.Resampling.LANCZOS`."""
    if frame_rgba.width == target_px and frame_rgba.height == target_px:
        return frame_rgba.copy()
    arr = np.array(frame_rgba.convert("RGBA"), dtype=np.float32)
    a_norm = arr[:, :, 3:4] / 255.0
    premul = np.concatenate([arr[:, :, :3] * a_norm, arr[:, :, 3:4]], axis=-1)
    premul_u8 = np.clip(np.round(premul), 0, 255).astype(np.uint8)
    rs = np.array(
        Image.fromarray(premul_u8, "RGBA").resize((target_px, target_px), Image.Resampling.LANCZOS),
        dtype=np.float32,
    )
    a_out = rs[:, :, 3:4] / 255.0
    a_safe = np.maximum(a_out, 1.0 / 255.0)
    rgb_out = np.where(a_out > (2.0 / 255.0), rs[:, :, :3] / a_safe, 0.0)
    out_u8 = np.concatenate([np.clip(np.round(rgb_out), 0, 255), np.clip(np.round(rs[:, :, 3:4]), 0, 255)], axis=-1).astype(np.uint8)
    return Image.fromarray(out_u8, "RGBA")


def stage_cells_to_canonical_768(
    cells_rgba: Sequence[Image.Image],
    *,
    anchors: AnchorSpec,
    cols: int,
    export_flip_x: bool = False,
    ground_locked_feet: bool = True,
) -> StagedSequence768:
    """
    Stages sliced RGBA cells onto `768x768` canonical canvases using uniform integer placement
    and computes deterministic `M_pin` and `head_box` regions for Set B & palette oversampling.
    """
    prepped = [ImageOps.mirror(c.convert("RGBA")) if export_flip_x else c.convert("RGBA") for c in cells_rgba]
    metrics = [_measure_cell(c) for c in prepped]

    heights = [m["h"] for m in metrics]
    widths = [m["w"] for m in metrics]
    p75_h = float(np.percentile(heights, 75)) if heights else 512.0
    max_h = max(heights) if heights else 512.0
    max_w = max(widths) if widths else 512.0

    # Fit largest motion envelope comfortably inside `[24, 744]^2` (`720x720` usable box)
    target_body_h = 548.0 if anchors.y != AnchorY.SIT_CROWN else 520.0
    base_scale = min(target_body_h / max(1.0, p75_h), 696.0 / max(1.0, max_h), 696.0 / max(1.0, max_w))

    # Optional row-2 height drift stabilization (`bookend_row_normalized`)
    row_scales: List[float] = [base_scale for _ in prepped]
    if anchors.scale_mode == ScaleMode.BOOKEND_ROW_NORMALIZED and len(prepped) > cols and cols >= 2:
        r0_med = float(np.median([metrics[i]["h"] for i in range(min(cols, len(metrics)))]))
        r1_med = float(np.median([metrics[i]["h"] for i in range(cols, min(2 * cols, len(metrics)))]))
        if r0_med > 8.0 and r1_med > 8.0:
            ratio = np.clip(r0_med / r1_med, 0.90, 1.10)
            for i in range(cols, min(2 * cols, len(prepped))):
                row_scales[i] = base_scale * float(ratio)

    cell_floor_ref = max(m["y1"] for m in metrics) if metrics else 512.0

    staged_frames: List[Image.Image] = []
    pin_masks: List[np.ndarray] = []
    head_boxes: List[Tuple[int, int, int, int]] = []

    for idx, (cell, m, sc) in enumerate(zip(prepped, metrics, row_scales)):
        nw = max(1, int(round(cell.width * sc)))
        nh = max(1, int(round(cell.height * sc)))
        rs = downsample_premultiplied_lanczos(cell, nw) if nw == nh else cell.resize((nw, nh), Image.Resampling.LANCZOS)

        if anchors.x == AnchorX.BOOTS:
            ax_src = m["boots_cx"]
        elif anchors.x == AnchorX.TORSO:
            ax_src = m["torso_cx"]
        else:
            ax_src = m["bbox_cx"]

        ox = int(round(CENTER_X_768 - ax_src * sc))

        if anchors.y == AnchorY.FLOOR:
            oy = int(round(FLOOR_Y_768 - m["y1"] * sc))
        elif anchors.y == AnchorY.SIT_CROWN:
            oy = int(round(SIT_CROWN_Y_768 - m["y0"] * sc))
        elif anchors.y == AnchorY.TOP:
            oy = int(round(TOP_GRIP_Y_768 - m["y0"] * sc))
        elif anchors.y == AnchorY.CELL_GRID_Y:
            lift_px = max(0.0, (cell_floor_ref - m["y1"]) * sc)
            oy = int(round((FLOOR_Y_768 - lift_px) - m["y1"] * sc))
        else:
            oy = int(round(CENTER_Y_768 - 0.5 * (m["y0"] + m["y1"]) * sc))

        # Clamp strictly to outer >=24px safety margin if extreme pose approaches border
        fg_x0 = ox + int(round(m["x0"] * sc))
        fg_x1 = ox + int(round(m["x1"] * sc))
        fg_y0 = oy + int(round(m["y0"] * sc))
        fg_y1 = oy + int(round(m["y1"] * sc))
        if fg_x0 < SAFE_MARGIN_768:
            ox += SAFE_MARGIN_768 - fg_x0
        elif fg_x1 > CANONICAL_STAGE_PX - SAFE_MARGIN_768:
            ox -= fg_x1 - (CANONICAL_STAGE_PX - SAFE_MARGIN_768)
        if fg_y0 < SAFE_MARGIN_768:
            oy += SAFE_MARGIN_768 - fg_y0
        elif fg_y1 > CANONICAL_STAGE_PX - SAFE_MARGIN_768:
            oy -= fg_y1 - (CANONICAL_STAGE_PX - SAFE_MARGIN_768)

        stage = Image.new("RGBA", (CANONICAL_STAGE_PX, CANONICAL_STAGE_PX), (0, 0, 0, 0))
        stage.alpha_composite(rs, (ox, oy))
        staged_frames.append(stage)

        arr = np.array(stage, dtype=np.uint8)
        ys, xs = np.where(arr[:, :, 3] > 24)
        pin = np.zeros((CANONICAL_STAGE_PX, CANONICAL_STAGE_PX), dtype=bool)
        if len(ys) > 0:
            sy0, sy1 = int(ys.min()), int(ys.max() + 1)
            sx0, sx1 = int(xs.min()), int(xs.max() + 1)
            sh = max(1, sy1 - sy0)
            # Head ROI (top 34% of character height — 3.4 heads tall -> 1 head ~ 29.4%!)
            hy1 = min(CANONICAL_STAGE_PX, sy0 + int(round(0.34 * sh)))
            head_boxes.append((sx0, sy0, sx1, hy1))

            if anchors.y == AnchorY.SIT_CROWN:
                # Pin seated crown AND seated hip plane
                pin[sy0 : min(CANONICAL_STAGE_PX, sy0 + int(0.48 * sh)), :] = True
            elif anchors.y == AnchorY.TOP:
                pin[sy0 : min(CANONICAL_STAGE_PX, sy0 + int(0.14 * sh)), :] = True
            elif ground_locked_feet and (sy1 >= FLOOR_Y_768 - 18):
                # Pin planted footwear soles (`bottom 8%` of grounded silhouette)
                pin[max(0, sy1 - max(10, int(0.08 * sh))) : sy1 + 2, :] = True
        else:
            head_boxes.append((256, 128, 512, 320))
        pin_masks.append(pin)

    return StagedSequence768(
        frames_768=tuple(staged_frames),
        pin_masks_768=tuple(pin_masks),
        head_boxes_768=tuple(head_boxes),
    )
