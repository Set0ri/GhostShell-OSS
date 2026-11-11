"""
Unified `1024x1024` `#FFFFFF` 3-Slot Reference Control Board Composer (`prompts/control_board.py`).

Geometry (`Spec v3.2` Section 2.2):
- Canvas: `1024 x 1024` pure `#FFFFFF` (`RGB(255, 255, 255)`) — ZERO `#00FF00`, ZERO `#FF00FF`,
  ZERO borders (`outline=None`), and ZERO text labels so nothing leaks into generated sprite cells.
- Slot A (Left Hero Panel): `(0, 0, 580, 1024)` — Hard `depth = 1` Gate-1 Identity / Active Form Master.
- Vertical White Gutter: `(580, 0, 22, 1024)` — `22 px` `#FFFFFF` separator.
- Slot B (Top-Right Panel): `(602, 0, 400, 490)` — Matching Orthographic Turnaround View (`Front`, `Side`,
  `Back`, `3-4`, `2x2 Turnaround Quad` for `32. antigravity_zero_g_orbit`, or `Target Form Master`).
- Horizontal White Gutter: `(602, 490, 400, 22)` — `22 px` `#FFFFFF` separator.
- Slot C (Bottom-Right Panel): `(602, 512, 400, 490)` — Bleed-safe neutral-gray Pose Mannequin (`M1..M12`)
  or `F0 Bookend`.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Tuple

from PIL import Image, ImageOps

from ..domain.ir import ReferenceManifestEntry
from ..state.json_store import sha256_file
from .pose_guides import render_f0_bookend_panel, render_mannequin_grid_panel

SLOT_A_BOX: Tuple[int, int, int, int] = (0, 0, 580, 1024)
SLOT_B_BOX: Tuple[int, int, int, int] = (602, 0, 400, 490)
SLOT_C_BOX: Tuple[int, int, int, int] = (602, 512, 400, 490)


@dataclass(frozen=True)
class ControlBoardArtifacts:
    board_path: Path
    board_sha256: str
    manifest_entries: Tuple[ReferenceManifestEntry, ...]


def _fit_rgba_over_white(src_rgba: Image.Image, target_wh: Tuple[int, int], margin_ratio: float = 0.08) -> Image.Image:
    tw, th = target_wh
    canvas = Image.new("RGBA", (tw, th), (255, 255, 255, 255))
    rgba = src_rgba.convert("RGBA")
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    usable_w = max(1, int(round(tw * (1.0 - 2.0 * margin_ratio))))
    usable_h = max(1, int(round(th * (1.0 - 2.0 * margin_ratio))))
    scale = min(usable_w / max(1, rgba.width), usable_h / max(1, rgba.height))
    nw = max(1, int(round(rgba.width * scale)))
    nh = max(1, int(round(rgba.height * scale)))
    resized = rgba.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (tw - nw) // 2
    oy = (th - nh) // 2
    canvas.alpha_composite(resized, (ox, oy))
    return canvas.convert("RGB")


def build_turnaround_quad(
    front_rgba: Image.Image,
    right_side_rgba: Image.Image,
    back_rgba: Image.Image,
    *,
    quad_wh: Tuple[int, int] = (400, 490),
) -> Image.Image:
    """
    Composes the `2x2` Turnaround Quad (`TL: Front 0°`, `TR: Right-Side 90°`, `BL: Back 180°`,
    `BR: Left-Side 270° Silhouette`) on `#FFFFFF` for `32. antigravity_zero_g_orbit`.
    """
    qw, qh = quad_wh
    board = Image.new("RGB", (qw, qh), (255, 255, 255))
    cw = (qw - 12) // 2
    ch = (qh - 12) // 2
    left_side_rgba = ImageOps.mirror(right_side_rgba.convert("RGBA"))
    quads = [
        (front_rgba, (0, 0)),
        (right_side_rgba, (cw + 12, 0)),
        (back_rgba, (0, ch + 12)),
        (left_side_rgba, (cw + 12, ch + 12)),
    ]
    for img, (ox, oy) in quads:
        tile = _fit_rgba_over_white(img, (cw, ch), margin_ratio=0.06)
        board.paste(tile, (ox, oy))
    return board


def build_reference_control_board(
    *,
    slot_a_rgba: Image.Image,
    slot_a_sha256: str,
    slot_b_rgba_or_rgb: Image.Image,
    slot_b_role: str,
    slot_b_sha256: str,
    action_name: str,
    slot_c_guide: str,
    cols: int,
    rows: int,
    output_path: Path,
) -> ControlBoardArtifacts:
    """Builds and atomically saves the unified `1024x1024` `#FFFFFF` 3-slot Reference Control Board."""
    board = Image.new("RGB", (1024, 1024), (255, 255, 255))

    # Slot A: Left Hero Master (depth=1 hard lock)
    panel_a = _fit_rgba_over_white(slot_a_rgba, (SLOT_A_BOX[2], SLOT_A_BOX[3]), margin_ratio=0.07)
    board.paste(panel_a, (SLOT_A_BOX[0], SLOT_A_BOX[1]))

    # Slot B: Top-Right Orthographic / Turnaround Quad / Target Form
    if slot_b_rgba_or_rgb.mode == "RGBA":
        panel_b = _fit_rgba_over_white(slot_b_rgba_or_rgb, (SLOT_B_BOX[2], SLOT_B_BOX[3]), margin_ratio=0.07)
    else:
        panel_b = slot_b_rgba_or_rgb.convert("RGB").resize((SLOT_B_BOX[2], SLOT_B_BOX[3]), Image.Resampling.LANCZOS)
    board.paste(panel_b, (SLOT_B_BOX[0], SLOT_B_BOX[1]))

    # Slot C: Bottom-Right Pose Mannequin (M1..M12) or F0 Bookend
    if slot_c_guide == "f0_bookend":
        panel_c = render_f0_bookend_panel(slot_a_rgba, (SLOT_C_BOX[2], SLOT_C_BOX[3]))
        c_role = "Approved F0 Bookend Reference (conditioning-only; do NOT duplicate into C12)"
    else:
        panel_c = render_mannequin_grid_panel(action_name, cols=cols, rows=rows, panel_size=(SLOT_C_BOX[2], SLOT_C_BOX[3]))
        c_role = f"Neutral-gray {cols}x{rows} Pose Mannequin Guide (M1..M{cols * rows})"
    board.paste(panel_c, (SLOT_C_BOX[0], SLOT_C_BOX[1]))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp_path = output_path.with_suffix(".png.tmp")
    board.save(tmp_path, format="PNG")
    os.replace(str(tmp_path), str(output_path))
    board_sha = sha256_file(output_path)

    entries = (
        ReferenceManifestEntry(
            slot="A",
            role_description="Immutable Gate-1 Identity / Active Form Master (depth=1)",
            asset_sha256=slot_a_sha256,
            box_xywh=SLOT_A_BOX,
            depth=1,
        ),
        ReferenceManifestEntry(
            slot="B",
            role_description=slot_b_role,
            asset_sha256=slot_b_sha256,
            box_xywh=SLOT_B_BOX,
            depth=1,
        ),
        ReferenceManifestEntry(
            slot="C",
            role_description=c_role,
            asset_sha256=board_sha,
            box_xywh=SLOT_C_BOX,
            depth=1,
        ),
    )
    return ControlBoardArtifacts(board_path=output_path, board_sha256=board_sha, manifest_entries=entries)
