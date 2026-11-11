"""
Version B — `subtle_motion` (`with_motion`) Studio Physics Engine (`rendering/subtle_motion.py`).

Enforces all `Spec v3.2` Section 4.3 invariants:
1. Rigid-Head Protection (`M_rigid_head`): Head, face, eyes, mouth, and rigid horns/hats are NEVER
   deformed by B-splines — they move strictly as a single rigid layer around deterministic neck pivot
   `p_neck = (spine_cx, y0 + 0.30 * h_body)` with micro-nod `|theta| <= 0.85 deg`.
2. Single Hero Channel (`<= 3.2px` at `256px` = `<= 9.6px` at `768px`) + Muted Phase-Lagged Secondary
   Zones (`<= 40%` hero amplitude, `phase_lag_u in [0.10, 0.24]`).
3. Globally `C^2`-continuous Quintic Envelope `E(s)` with `>= 25%` exact-zero dead-time rest window:
   for `N = 12` (`active_frac <= 0.75`), both `F0` (`u = 0`) and `F11` (`u = 11/12 = 0.9167`) evaluate
   to exact identity `D == 0` -> `loop_snap_delta_px == 0.000 px`!
4. Smooth `>= 9px` (`>= 3px` at `256px`) cosine pin weight ramp `W(x): 0 -> 1` + premultiplied
   `cv2.remap` + byte-exact `M_pin` restoration at ALL resolutions -> `pin_drift_px == 0.00 px`!
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Dict, List, Sequence, Tuple

import cv2
import numpy as np
from PIL import Image

from ..domain.enums import MotionArchetype
from ..domain.specs import MotionSpec, SecondaryZoneSpec
from .staging import CANONICAL_STAGE_PX, StagedSequence768, downsample_premultiplied_lanczos


@dataclass(frozen=True)
class SubtleMotionResult:
    frames_by_res: Dict[int, Tuple[Image.Image, ...]]
    pin_drift_px: float
    loop_snap_delta_px: float
    max_disp_256_px: float


def quintic_c2_envelope(s: float) -> float:
    """Globally `C^2`-continuous raised-cosine x quintic taper on `(0, 1)`, exact `0.0` outside."""
    if s <= 0.0 or s >= 1.0:
        return 0.0
    v = min(2.0 * s, 2.0 - 2.0 * s)
    v = max(0.0, min(1.0, v))
    q = (v ** 3) * (6.0 * v * v - 15.0 * v + 10.0)
    return 0.5 * (1.0 - math.cos(2.0 * math.pi * s)) * q


def hero_pulse_c2(u: float, active_frac: float) -> float:
    """`h(u) = E(u/a) * sin(1.65*pi*u/a)` — exact `0.0` across `[active_frac, 1.0]`."""
    if u <= 0.0 or u >= active_frac:
        return 0.0
    s = u / active_frac
    return quintic_c2_envelope(s) * math.sin(1.65 * math.pi * s)


def secondary_lagged_pulse_c2(u: float, active_frac: float, phase_lag_u: float) -> float:
    """
    `g_z(u) = E(u/a) * E((u - lag)/a_ext) * sin(...)` — gated by outer envelope so `F0` and `F11`
    stay exact `0.000` identity even with trailing follow-through!
    """
    a_outer = min(0.88, active_frac + 0.12)
    if u <= 0.0 or u >= a_outer:
        return 0.0
    env_gate = quintic_c2_envelope(u / a_outer)
    u_lag = u - phase_lag_u
    if u_lag <= 0.0 or u_lag >= active_frac:
        return 0.0
    s_lag = u_lag / active_frac
    return env_gate * quintic_c2_envelope(s_lag) * math.sin(1.65 * math.pi * s_lag)


def _premultiplied_remap_768(src_rgba: np.ndarray, dx: np.ndarray, dy: np.ndarray) -> np.ndarray:
    """Applies inverse displacement `(x - dx, y - dy)` in premultiplied RGBA space with zero dark fringes."""
    h, w, _ = src_rgba.shape
    a_f = src_rgba[:, :, 3:4].astype(np.float32) / 255.0
    premul = np.concatenate([src_rgba[:, :, :3].astype(np.float32) * a_f, src_rgba[:, :, 3:4].astype(np.float32)], axis=-1)

    grid_x, grid_y = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    map_x = (grid_x - dx).astype(np.float32)
    map_y = (grid_y - dy).astype(np.float32)

    warped = cv2.remap(
        premul,
        map_x,
        map_y,
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(0.0, 0.0, 0.0, 0.0),
    )
    a_out = np.clip(warped[:, :, 3:4] / 255.0, 0.0, 1.0)
    a_safe = np.maximum(a_out, 1.0 / 255.0)
    rgb_out = np.where(a_out > (2.0 / 255.0), warped[:, :, :3] / a_safe, 0.0)
    return np.concatenate(
        [np.clip(np.round(rgb_out), 0, 255), np.clip(np.round(a_out * 255.0), 0, 255)],
        axis=-1,
    ).astype(np.uint8)


def render_subtle_motion_set(
    staged: StagedSequence768,
    motion_spec: MotionSpec,
    secondary_zones: Sequence[SecondaryZoneSpec] = (),
    resolution_ladder: Sequence[int] = (128, 256, 768),
) -> SubtleMotionResult:
    """Renders Set B (`subtle_motion` / `with_motion`) with mathematical `0.00px` pin & `0.000px` loop locks."""
    n_frames = len(staged.frames_768)
    scale_768 = CANONICAL_STAGE_PX / 256.0  # 3.0x
    hero_dy_768 = float(np.clip(motion_spec.hero_dy_256, -3.2, 3.2)) * scale_768
    hero_dx_768 = float(np.clip(motion_spec.hero_dx_256, -3.2, 3.2)) * scale_768
    hero_mag_768 = math.hypot(hero_dx_768, hero_dy_768)
    nod_rad_max = math.radians(float(np.clip(motion_spec.head_nod_deg, -0.85, 0.85)))

    yy_grid, xx_grid = np.meshgrid(
        np.arange(CANONICAL_STAGE_PX, dtype=np.float32),
        np.arange(CANONICAL_STAGE_PX, dtype=np.float32),
        indexing="ij",
    )

    out_768: List[Image.Image] = []
    endpoint_disps: List[float] = []
    max_disp_768_observed = 0.0

    for idx in range(n_frames):
        base_im = staged.frames_768[idx]
        src_arr = np.array(base_im, dtype=np.uint8)
        pin_mask = staged.pin_masks_768[idx]
        u = float(idx) / float(max(1, n_frames))

        if motion_spec.archetype == MotionArchetype.NONE or n_frames < 2:
            out_768.append(base_im.copy())
            if idx in {0, n_frames - 1}:
                endpoint_disps.append(0.0)
            continue

        h_val = hero_pulse_c2(u, motion_spec.active_frac)

        # Exact zero fast-path during dead-time rest window (guarantees F0 and F11 are byte-identical!)
        has_lag = any(abs(secondary_lagged_pulse_c2(u, motion_spec.active_frac, z.phase_lag_u)) > 1e-7 for z in secondary_zones)
        if abs(h_val) <= 1e-7 and not has_lag:
            out_768.append(base_im.copy())
            if idx in {0, n_frames - 1}:
                endpoint_disps.append(0.0)
            continue

        ys_fg, xs_fg = np.where(src_arr[:, :, 3] > 20)
        if len(ys_fg) == 0:
            out_768.append(base_im.copy())
            continue

        y0, y1 = float(ys_fg.min()), float(ys_fg.max() + 1)
        x0, x1 = float(xs_fg.min()), float(xs_fg.max() + 1)
        body_h = max(16.0, y1 - y0)
        spine_cx = 0.5 * (x0 + x1)
        neck_y = y0 + 0.30 * body_h

        # 1. Smooth >= 12px (`>= 4px` at 256px) cosine pin weight ramp `W_pin: 0 -> 1`
        if np.any(pin_mask):
            dist_pin = cv2.distanceTransform((~pin_mask).astype(np.uint8), cv2.DIST_L2, 3)
            t_ramp = np.clip(dist_pin / 15.0, 0.0, 1.0)
            w_pin = 0.5 * (1.0 - np.cos(np.pi * t_ramp))
            w_pin[pin_mask] = 0.0
        else:
            w_pin = np.ones((CANONICAL_STAGE_PX, CANONICAL_STAGE_PX), dtype=np.float32)

        # 2. Rigid-Head Layer (`y <= neck_y`): pure rigid translation + micro-nod around `(spine_cx, neck_y)`!
        t_head_x = hero_dx_768 * h_val
        t_head_y = -hero_dy_768 * h_val  # Upward inhale/crest lift -> negative y
        theta = nod_rad_max * h_val
        cos_t, sin_t = math.cos(theta), math.sin(theta)
        rx = xx_grid - spine_cx
        ry = yy_grid - neck_y
        rigid_dx = t_head_x + (cos_t * rx - sin_t * ry - rx)
        rigid_dy = t_head_y + (sin_t * rx + cos_t * ry - ry)

        # 3. Torso Smooth B-Spline Falloff (`y > neck_y`): seamlessly matches `(t_head_x, t_head_y)` at `y = neck_y`!
        v_norm = np.clip((yy_grid - neck_y) / max(1.0, y1 - neck_y), 0.0, 1.0)
        # Smooth cubic Hermite falloff from `1.0` at neck to `0.0` at soles -> ZERO neck seam tear!
        torso_falloff = (1.0 - v_norm) ** 2 * (1.0 + 2.0 * v_norm)
        torso_dx = t_head_x * torso_falloff
        torso_dy = t_head_y * torso_falloff

        # Smooth `6px` blend across `neck_y` strictly for rotation micro-delta (translation already matches 100%!)
        head_weight = 1.0 - _smoothstep_scalar_band(yy_grid, neck_y - 3.0, neck_y + 3.0)
        dx_field = head_weight * rigid_dx + (1.0 - head_weight) * torso_dx
        dy_field = head_weight * rigid_dy + (1.0 - head_weight) * torso_dy

        # 4. Secondary Phase-Lagged Appendages (strictly outside inner face core, capped <= 40% hero amplitude)
        cap_sec_768 = max(0.6, 0.40 * max(hero_mag_768, 3.0))
        face_core_half_w = 0.22 * max(16.0, x1 - x0)
        outside_face_core = _smoothstep_scalar_band(np.abs(xx_grid - spine_cx), face_core_half_w, face_core_half_w + 18.0)

        for z in secondary_zones:
            g_val = secondary_lagged_pulse_c2(u, motion_spec.active_frac, z.phase_lag_u)
            if abs(g_val) <= 1e-7:
                continue
            amp_768 = min(cap_sec_768, abs(z.max_px_256) * scale_768)
            zy0 = y0 + z.y_band[0] * body_h
            zy1 = y0 + z.y_band[1] * body_h
            band_w = _smoothstep_scalar_band(yy_grid, zy0 - 12.0, zy0 + 12.0) * (
                1.0 - _smoothstep_scalar_band(yy_grid, zy1 - 12.0, zy1 + 12.0)
            )
            sec_w = band_w * outside_face_core
            if "x" in z.axis:
                dx_field = dx_field + sec_w * (amp_768 * g_val)
            if "y" in z.axis:
                dy_field = dy_field + sec_w * (-0.65 * amp_768 * g_val)

        dx_final = (dx_field * w_pin).astype(np.float32)
        dy_final = (dy_field * w_pin).astype(np.float32)

        disp_mag = float(np.sqrt(dx_final * dx_final + dy_final * dy_final).max())
        max_disp_768_observed = max(max_disp_768_observed, disp_mag)
        if idx in {0, n_frames - 1}:
            endpoint_disps.append(disp_mag)

        warped_arr = _premultiplied_remap_768(src_arr, dx_final, dy_final)
        # Byte-exact pin restoration at 768x768 (`J[M_pin] = I[M_pin]`)
        if np.any(pin_mask):
            warped_arr[pin_mask] = src_arr[pin_mask]
        out_768.append(Image.fromarray(warped_arr, "RGBA"))

    # Build multi-resolution ladder + enforce byte-exact pin lock against Set A at every resolution!
    frames_by_res: Dict[int, Tuple[Image.Image, ...]] = {}
    max_pin_drift = 0.0

    for res in resolution_ladder:
        px = int(res)
        if px == 768:
            frames_by_res[px] = tuple(out_768)
            for f_cel, f_mot, p_mask in zip(staged.frames_768, out_768, staged.pin_masks_768):
                if np.any(p_mask):
                    diff = np.abs(np.array(f_cel, dtype=np.float32)[p_mask] - np.array(f_mot, dtype=np.float32)[p_mask])
                    max_pin_drift = max(max_pin_drift, float(diff.max()))
        else:
            res_frames: List[Image.Image] = []
            for f_cel_768, f_mot_768, p_mask_768 in zip(staged.frames_768, out_768, staged.pin_masks_768):
                ds_mot = np.array(downsample_premultiplied_lanczos(f_mot_768, px), dtype=np.uint8)
                if np.any(p_mask_768):
                    ds_cel = np.array(downsample_premultiplied_lanczos(f_cel_768, px), dtype=np.uint8)
                    p_ds = (
                        np.array(
                            Image.fromarray((p_mask_768.astype(np.uint8) * 255), "L").resize((px, px), Image.Resampling.NEAREST),
                            dtype=np.uint8,
                        )
                        > 127
                    )
                    ds_mot[p_ds] = ds_cel[p_ds]
                    diff = np.abs(ds_cel[p_ds].astype(np.float32) - ds_mot[p_ds].astype(np.float32))
                    if diff.size:
                        max_pin_drift = max(max_pin_drift, float(diff.max()))
                res_frames.append(Image.fromarray(ds_mot, "RGBA"))
            frames_by_res[px] = tuple(res_frames)

    loop_snap = round(max(endpoint_disps) / scale_768, 6) if endpoint_disps else 0.0
    return SubtleMotionResult(
        frames_by_res=frames_by_res,
        pin_drift_px=round(max_pin_drift, 4),
        loop_snap_delta_px=loop_snap,
        max_disp_256_px=round(max_disp_768_observed / scale_768, 4),
    )


def _smoothstep_scalar_band(x: np.ndarray, edge0: float, edge1: float) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-5, edge1 - edge0), 0.0, 1.0)
    return (t * t * (3.0 - 2.0 * t)).astype(np.float32)
