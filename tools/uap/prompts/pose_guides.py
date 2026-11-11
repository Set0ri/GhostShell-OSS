"""
Bleed-Safe Neutral-Gray Pose Mannequin (`M1..M12`) & Bookend (`F0`) Composers (`prompts/pose_guides.py`).

Strictly follows Zero-Borders & Zero-Bleed Conditioning rules:
- Rendered on pure `#FFFFFF` `(255, 255, 255)` with ZERO `#00FF00`, ZERO `#FF00FF`, ZERO cell borders,
  and ZERO text labels (so image models never copy text or grid lines into output sprites).
- Camera-near limbs use neutral slate `#525866`; camera-far limbs use lighter slate `#94A3B8` to reinforce
  anti-swap limb depth visually.
"""

from __future__ import annotations

import math
from typing import Tuple

from PIL import Image, ImageDraw


def render_f0_bookend_panel(hero_rgba: Image.Image, panel_size: Tuple[int, int] = (400, 490)) -> Image.Image:
    """Composites the clean RGBA `F0` / Gate-1 master onto pure `#FFFFFF` as an input-only bookend panel."""
    pw, ph = panel_size
    panel = Image.new("RGB", (pw, ph), (255, 255, 255))
    src = hero_rgba.convert("RGBA")
    bbox = src.getbbox()
    if bbox:
        src = src.crop(bbox)
    scale = min((pw * 0.76) / max(1, src.width), (ph * 0.80) / max(1, src.height))
    nw = max(1, int(round(src.width * scale)))
    nh = max(1, int(round(src.height * scale)))
    rs = src.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (pw - nw) // 2
    oy = int(ph * 0.88) - nh
    rgba_bg = Image.new("RGBA", (pw, ph), (255, 255, 255, 255))
    rgba_bg.alpha_composite(rs, (ox, max(12, oy)))
    return rgba_bg.convert("RGB")


def render_mannequin_grid_panel(
    action_name: str,
    *,
    cols: int = 6,
    rows: int = 2,
    panel_size: Tuple[int, int] = (400, 490),
) -> Image.Image:
    """
    Synthesizes a clean neutral-gray 12-pose kinematic mannequin guide (`M1..M12`) on `#FFFFFF`
    with ZERO borders and ZERO text labels.
    """
    pw, ph = panel_size
    panel = Image.new("RGB", (pw, ph), (255, 255, 255))
    draw = ImageDraw.Draw(panel)
    cw = pw // max(1, cols)
    ch = ph // max(1, rows)
    n_cells = cols * rows

    near_col = (51, 65, 85)    # Slate-700 (camera-near front limb)
    far_col = (148, 163, 184)  # Slate-400 (camera-far rear limb)
    torso_col = (100, 116, 139)

    is_prone = action_name in {"sleep", "crawl"}
    is_seated = action_name in {"sit", "focus_typing", "coffee_tea_sip"}
    is_climb = action_name in {"climb"}
    is_stride = action_name in {"walk", "run", "dash", "clipboard_carry"}
    is_run_like = action_name in {"run", "dash"}
    is_jump = action_name in {"jump", "cheer", "cursor_chase_boop", "fall"}
    limb_w = max(3, cw // 16)

    for idx in range(n_cells):
        r_i, c_i = divmod(idx, cols)
        cx = c_i * cw + cw // 2
        phase = (2.0 * math.pi * idx) / float(max(1, n_cells))

        if is_prone:
            fy = r_i * ch + int(ch * 0.74)
            bw = int(cw * 0.44)
            bh = max(6, int(ch * 0.14))
            crawl_shift = int(round(math.sin(phase) * cw * 0.08)) if action_name == "crawl" else 0
            draw.line([(cx - bw // 2, fy - bh // 2), (cx - bw // 2 - 6 + crawl_shift, fy)], fill=far_col, width=limb_w)
            draw.rounded_rectangle([cx - bw // 2, fy - bh - 3, cx + bw // 5, fy - 3], radius=4, fill=torso_col, outline=None)
            hr = max(6, int(ch * 0.11))
            hcx = cx + bw // 5 + hr - 2
            hcy = fy - bh - hr // 3
            draw.ellipse([hcx - hr, hcy - hr, hcx + hr, hcy + hr], fill=near_col, outline=None)
            draw.line([(cx + bw // 6, fy - 4), (cx + bw // 3 - crawl_shift, fy)], fill=near_col, width=limb_w)
            continue

        if is_seated:
            seat_y = r_i * ch + int(ch * 0.68)
            fig_h = int(ch * 0.50)
            hr = max(7, int(fig_h * 0.22))
            hcy = seat_y - int(fig_h * 0.68)
            sh_y = hcy + hr + 1
            kick = int(round(math.sin(phase) * cw * 0.11))
            draw.line([(cx + 2, seat_y), (cx + 10 - kick // 2, seat_y + int(ch * 0.15))], fill=far_col, width=limb_w)
            draw.rounded_rectangle([cx - max(4, hr // 2), sh_y, cx + max(4, hr // 2), seat_y + 2], radius=4, fill=torso_col, outline=None)
            draw.ellipse([cx - hr, hcy - hr, cx + hr, hcy + hr], fill=near_col, outline=None)
            draw.line([(cx + 2, seat_y), (cx + 10 + kick, seat_y + int(ch * 0.16))], fill=near_col, width=limb_w)
            draw.line([(cx, sh_y + 3), (cx + 8, seat_y - 2)], fill=near_col, width=limb_w)
            continue

        lift = 0
        if is_jump:
            lift = int(round(max(0.0, math.sin(math.pi * idx / max(1, n_cells - 1))) * ch * 0.20))
        elif is_run_like and idx in {3, 4, 9, 10}:
            lift = int(ch * 0.08)
        elif action_name == "walk" and idx in {2, 8}:
            lift = int(ch * 0.03)

        fy = r_i * ch + int(ch * 0.85) - lift
        fig_h = int(ch * 0.56)
        hr = max(7, int(fig_h * 0.21))
        lean = int(cw * 0.06) if is_run_like else (int(cw * 0.02) if is_stride else 0)
        hcx = cx + lean
        hcy = fy - fig_h + hr
        hip_y = fy - int(fig_h * 0.38)
        sh_y = hcy + hr + 1

        if is_climb:
            reach = int(round(math.sin(phase) * ch * 0.11))
            draw.line([(cx - 4, sh_y), (cx - 7, sh_y - int(ch * 0.12) - reach)], fill=far_col, width=limb_w)
            draw.line([(cx - 3, hip_y), (cx - 6, fy - max(0, reach))], fill=far_col, width=limb_w)
            draw.rounded_rectangle([cx - max(4, hr // 2), sh_y, cx + max(4, hr // 2), hip_y + 2], radius=4, fill=torso_col, outline=None)
            draw.ellipse([cx - hr, hcy - hr, cx + hr, hcy + hr], fill=near_col, outline=None)
            draw.line([(cx + 4, sh_y), (cx + 7, sh_y - int(ch * 0.12) + reach)], fill=near_col, width=limb_w)
            draw.line([(cx + 3, hip_y), (cx + 6, fy - max(0, -reach))], fill=near_col, width=limb_w)
            continue

        swing = math.cos(phase) if is_stride else 0.25 * math.sin(phase)
        amp = cw * (0.22 if is_run_like else (0.17 if is_stride else 0.08))
        near_dx = int(round(swing * amp))
        far_dx = -near_dx
        near_knee_lift = max(0, int(round(- math.sin(phase) * ch * (0.10 if is_run_like else 0.06)))) if is_stride else 0
        far_knee_lift = max(0, int(round(math.sin(phase) * ch * (0.10 if is_run_like else 0.06)))) if is_stride else 0

        # Camera-far leg & arm (lighter slate behind torso, clear elbow/knee joints facing right)
        far_kx = cx + far_dx // 2 + 3
        far_ky = (hip_y + fy) // 2 - far_knee_lift // 2
        draw.line([(cx, hip_y), (far_kx, far_ky), (cx + far_dx, fy - far_knee_lift)], fill=far_col, width=limb_w)
        draw.line([(hcx, sh_y + 2), (hcx + near_dx // 2 + 2, (sh_y + hip_y) // 2 + 2), (hcx + near_dx + 3, hip_y - 2)], fill=far_col, width=limb_w)

        # Torso + Head + canonical right-facing visor tick (`outline=None`!)
        draw.rounded_rectangle([cx - max(4, hr // 2), sh_y, hcx + max(4, hr // 2), hip_y + 2], radius=4, fill=torso_col, outline=None)
        draw.ellipse([hcx - hr, hcy - hr, hcx + hr, hcy + hr], fill=near_col, outline=None)
        if is_stride or is_run_like:
            draw.polygon([(hcx + hr - 1, hcy - 2), (hcx + hr + 3, hcy + 1), (hcx + hr - 1, hcy + 3)], fill=near_col, outline=None)

        # Camera-near leg & arm (darker slate in front of torso, opposite arm-leg counter-swing)
        near_kx = cx + near_dx // 2 + 3
        near_ky = (hip_y + fy) // 2 - near_knee_lift // 2
        draw.line([(cx, hip_y), (near_kx, near_ky), (cx + near_dx, fy - near_knee_lift)], fill=near_col, width=limb_w)
        draw.line([(cx + near_dx, fy - near_knee_lift), (cx + near_dx + 4, fy - near_knee_lift)], fill=near_col, width=max(2, limb_w - 1))
        draw.line([(hcx, sh_y + 2), (hcx + far_dx // 2 + 2, (sh_y + hip_y) // 2 + 3), (hcx + far_dx + 3, hip_y - 1)], fill=near_col, width=limb_w)

    return panel
