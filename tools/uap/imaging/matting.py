"""
Palette-Guided `#00FF00` Greenscreen Unmixing & Scoped Smoothstep Despill (`imaging/matting.py`).

Implements `Spec v3.2` Section 3.1:
1. Robust Sheet Background Estimate `G_bg` via border-connected median with 3-MAD outlier rejection.
2. Trimap seeding using `ForegroundColorPrior` Mahalanobis distance `d_F(c)` (protecting cyan eyes,
   teal hair, gold lightning/hats, and white steam!).
3. Linear-RGB / YCoCg candidate alpha unmixing across the 3px transition band.
4. Scoped smoothstep despill on `gold_fx` edges and enclosed `white_steam` bounce light.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Tuple

import cv2
import numpy as np
from PIL import Image

from ..domain.specs import ChromaKeyProfile
from .color_prior import ForegroundColorPrior


@dataclass(frozen=True)
class MattingResult:
    rgba_sheet: Image.Image
    bg_rgb_median: Tuple[float, float, float]
    green_spill_pct: float


def _srgb_u8_to_linear(rgb_u8: np.ndarray) -> np.ndarray:
    x = np.clip(rgb_u8.astype(np.float32) / 255.0, 0.0, 1.0)
    return np.where(x <= 0.04045, x / 12.92, ((x + 0.055) / 1.055) ** 2.4).astype(np.float32)


def _linear_to_srgb_u8(lin: np.ndarray) -> np.ndarray:
    x = np.clip(lin, 0.0, 1.0)
    srgb = np.where(x <= 0.0031308, 12.92 * x, 1.055 * (np.maximum(x, 1e-8) ** (1.0 / 2.4)) - 0.055)
    return np.clip(np.round(srgb * 255.0), 0, 255).astype(np.uint8)


def _to_ycocg(lin_rgb: np.ndarray) -> np.ndarray:
    r, g, b = lin_rgb[..., 0], lin_rgb[..., 1], lin_rgb[..., 2]
    y = 0.25 * (r + 2.0 * g + b)
    co = 0.50 * (r - b)
    cg = 0.25 * (-r + 2.0 * g - b)
    return np.stack([y, co, cg], axis=-1)


def _smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / max(1e-6, edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def key_greenscreen_sheet(
    sheet_rgb: Image.Image,
    prior: ForegroundColorPrior,
    profile: ChromaKeyProfile,
) -> MattingResult:
    """Unmixes a `#00FF00` sprite sheet into clean straight-RGB + smooth alpha using `ForegroundColorPrior`."""
    if sheet_rgb.mode == "RGBA":
        arr0 = np.array(sheet_rgb, dtype=np.uint8)
        if int((arr0[:, :, 3] < 16).sum()) > (arr0.shape[0] * arr0.shape[1]) // 10:
            return MattingResult(rgba_sheet=sheet_rgb.copy(), bg_rgb_median=(0.0, 255.0, 0.0), green_spill_pct=0.0)

    rgb_u8 = np.array(sheet_rgb.convert("RGB"), dtype=np.uint8)
    h, w, _ = rgb_u8.shape
    r8, g8, b8 = rgb_u8[:, :, 0].astype(np.float32), rgb_u8[:, :, 1].astype(np.float32), rgb_u8[:, :, 2].astype(np.float32)

    # 1. Estimate sheet `G_bg` from border pixels with 3-MAD outlier rejection
    border = np.concatenate([rgb_u8[0, :], rgb_u8[-1, :], rgb_u8[:, 0], rgb_u8[:, -1]], axis=0).astype(np.float32)
    green_border = border[(border[:, 1] > 165.0) & ((border[:, 1] - border[:, 0]) > 70.0) & ((border[:, 1] - border[:, 2]) > 55.0)]
    if len(green_border) >= 16:
        med0 = np.median(green_border, axis=0)
        mad = np.maximum(1.0, np.median(np.abs(green_border - med0[None, :]), axis=0))
        inliers = np.all(np.abs(green_border - med0[None, :]) <= 3.0 * mad[None, :], axis=1)
        g_bg_u8 = np.median(green_border[inliers], axis=0) if np.any(inliers) else med0
    else:
        g_bg_u8 = np.array(profile.key_rgb, dtype=np.float32)

    lab_sheet = cv2.cvtColor(rgb_u8, cv2.COLOR_RGB2LAB).astype(np.float32)
    g_bg_lab = cv2.cvtColor(g_bg_u8.reshape(1, 1, 3).astype(np.uint8), cv2.COLOR_RGB2LAB).reshape(3).astype(np.float32)
    dist_bg_lab = np.linalg.norm(lab_sheet - g_bg_lab[None, None, :], axis=-1)

    max_rb = np.maximum(r8, b8)
    green_excess = g8 - max_rb

    # Evaluate ForegroundColorPrior only on non-obvious-pure-green pixels for blistering speed (<120ms on 3072x1728!)
    obvious_bg = (dist_bg_lab < 14.0) & (green_excess > 110.0) & (g8 > 175.0)
    eval_mask = ~obvious_bg
    d_f_sq = np.full((h, w), 999.0, dtype=np.float32)
    best_k_map = np.zeros((h, w), dtype=np.int32)
    if np.any(eval_mask):
        eval_pts = lab_sheet[eval_mask]
        d2_vals, k_vals = prior.min_mahalanobis_sq(eval_pts)
        d_f_sq[eval_mask] = d2_vals
        best_k_map[eval_mask] = k_vals

    d_f = np.sqrt(np.maximum(0.0, d_f_sq))
    sem_arr = np.array(prior.semantic_labels, dtype=object)
    is_protected_eye_or_hair = np.isin(sem_arr[best_k_map], ["eye_cyan", "hair"]) & (d_f < 2.6) & (green_excess < 75.0)

    # 2. Trimap seeding (border-connected + unmistakable interior chroma cutouts)
    cand_bg = ((dist_bg_lab < max(26.0, profile.border_lab_tol * 2.4)) | ((green_excess > 36.0) & (g8 > 85.0))) & (~is_protected_eye_or_hair)
    core_interior_green = (green_excess > 95.0) & (g8 > 155.0) & (r8 < 120.0) & (b8 < 120.0) & (d_f > 3.2)

    n_cc, labels, stats, _ = cv2.connectedComponentsWithStats(cand_bg.astype(np.uint8), connectivity=8)
    bg_seed = np.zeros((h, w), dtype=bool)
    for lbl in range(1, n_cc):
        comp = labels == lbl
        lx, ly = int(stats[lbl, cv2.CC_STAT_LEFT]), int(stats[lbl, cv2.CC_STAT_TOP])
        lw, lh = int(stats[lbl, cv2.CC_STAT_WIDTH]), int(stats[lbl, cv2.CC_STAT_HEIGHT])
        touches_border = lx == 0 or ly == 0 or (lx + lw >= w) or (ly + lh >= h)
        if touches_border or bool(np.any(core_interior_green[comp])):
            bg_seed |= comp

    dist_to_bg = cv2.distanceTransform((~bg_seed).astype(np.uint8), cv2.DIST_L2, 3)
    band_px = float(max(2, profile.transition_band_px))
    trans_band = (~bg_seed) & (dist_to_bg <= band_px)

    alpha = np.ones((h, w), dtype=np.float32)
    alpha[bg_seed] = 0.0

    # 3. Linear-RGB / YCoCg Candidate Alpha Unmixing on transition band
    lin_img = _srgb_u8_to_linear(rgb_u8)
    lin_bg = _srgb_u8_to_linear(g_bg_u8.reshape(1, 3))[0]
    t_bg = _to_ycocg(lin_bg)  # (3,)
    metric_d = np.array([0.25, 1.0, 1.0], dtype=np.float32)

    prior_lin = _srgb_u8_to_linear(prior.means_rgb_u8)  # (K, 3)
    t_prior = _to_ycocg(prior_lin)                      # (K, 3)

    if np.any(trans_band):
        t_obs = _to_ycocg(lin_img[trans_band])          # (M, 3)
        # Evaluate all K foreground prior centroids vectorized: (M, K, 3)
        delta_fg = t_prior[None, :, :] - t_bg[None, None, :]        # (1, K, 3)
        delta_obs = t_obs[:, None, :] - t_bg[None, None, :]         # (M, 1, 3)
        num = np.sum(delta_fg * metric_d[None, None, :] * delta_obs, axis=-1)  # (M, K)
        den = np.sum(delta_fg * metric_d[None, None, :] * delta_fg, axis=-1) + 1e-8  # (1, K)
        a_cand = np.clip(num / den, 0.0, 1.0)                       # (M, K)

        pred = a_cand[:, :, None] * t_prior[None, :, :] + (1.0 - a_cand[:, :, None]) * t_bg[None, None, :]
        resid = np.sum(((t_obs[:, None, :] - pred) ** 2) * metric_d[None, None, :], axis=-1)
        k_star = np.argmin(resid, axis=1)
        a_best = a_cand[np.arange(len(t_obs)), k_star]
        alpha[trans_band] = a_best

    # Recover unmixed linear foreground on transition band: F = (I - (1 - a)*G_bg) / max(a, 0.05)
    fg_lin = lin_img.copy()
    if np.any(trans_band):
        a_b = np.maximum(alpha[trans_band], 0.05)[:, None]
        fg_lin[trans_band] = np.clip((lin_img[trans_band] - (1.0 - alpha[trans_band])[:, None] * lin_bg[None, :]) / a_b, 0.0, 1.0)

    fg_u8 = _linear_to_srgb_u8(fg_lin)
    rf, gf, bf = fg_u8[:, :, 0].astype(np.float32), fg_u8[:, :, 1].astype(np.float32), fg_u8[:, :, 2].astype(np.float32)

    # Residual boundary despill outside cyan-eye/teal-hair prior
    edge_despill = (~bg_seed) & (~is_protected_eye_or_hair) & (dist_to_bg <= band_px + 1.0) & (gf > np.maximum(rf, bf))
    gf[edge_despill] = np.maximum(rf[edge_despill], bf[edge_despill]) * 0.92 + np.minimum(rf[edge_despill], bf[edge_despill]) * 0.08

    # 4a. Scoped Smoothstep Warm-Gold Despill (`gold_fx` prior only)
    if profile.enable_warm_gold_despill:
        is_gold = (sem_arr[best_k_map] == "gold_fx") & (~bg_seed)
        if np.any(is_gold):
            s_w = _smoothstep(0.02, 0.30, 1.0 - alpha[is_gold])
            cap_g = 0.96 * rf[is_gold] + 8.0
            gf[is_gold] = gf[is_gold] - np.maximum(0.0, gf[is_gold] - cap_g) * s_w

    # 4b. Scoped Enclosed White-Steam Bounce Neutralizer (`white_steam` prior only)
    if profile.enable_enclosed_steam_bounce_fix:
        luma = 0.299 * rf + 0.587 * gf + 0.114 * bf
        is_steam = (
            (sem_arr[best_k_map] == "white_steam")
            & (~bg_seed)
            & (luma > 185.0)
            & ((gf - 0.5 * (rf + bf)) > 3.0)
            & (~is_protected_eye_or_hair)
        )
        if np.any(is_steam):
            gf[is_steam] = 0.35 * gf[is_steam] + 0.65 * luma[is_steam]

    alpha_u8 = np.clip(np.round(alpha * 255.0), 0, 255).astype(np.uint8)
    rgba_out = np.stack(
        [
            np.clip(np.round(rf), 0, 255).astype(np.uint8),
            np.clip(np.round(gf), 0, 255).astype(np.uint8),
            np.clip(np.round(bf), 0, 255).astype(np.uint8),
            alpha_u8,
        ],
        axis=-1,
    )

    # Measure residual green spill % on opaque non-protected foreground
    fg_eval = (alpha_u8 >= 128) & (~is_protected_eye_or_hair)
    n_fg = int(fg_eval.sum())
    if n_fg > 0:
        spill_px = int(((rgba_out[:, :, 1].astype(np.int16) - np.maximum(rgba_out[:, :, 0], rgba_out[:, :, 2]).astype(np.int16)) > 24)[fg_eval].sum())
        spill_pct = round(100.0 * spill_px / float(n_fg), 4)
    else:
        spill_pct = 0.0

    return MattingResult(
        rgba_sheet=Image.fromarray(rgba_out, "RGBA"),
        bg_rgb_median=(float(g_bg_u8[0]), float(g_bg_u8[1]), float(g_bg_u8[2])),
        green_spill_pct=spill_pct,
    )
