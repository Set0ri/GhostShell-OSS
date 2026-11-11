"""
Gate-1 Clean Master Extraction & Semantic 3D Lab Gaussian Mixture `ForegroundColorPrior` (`imaging/color_prior.py`).

Extracts clean RGBA foregrounds from Gate-1 masters (supporting transparent RGBA, `#FFFFFF`-backed
turnarounds like `zero_two_v8_front_ref.png`, and `#00FF00`-backed raw masters) and fits a regularized
3D CIE-Lab Gaussian Mixture (`Sigma_k + 4*I`) stratified across semantic palette classes (`eye_cyan`,
`gold_fx`, `white_steam`, `hair`, `skin`, `costume`, `dark_outline`) to protect teal hair, cyan irises,
golden lightning/hats, and white steam during action-sheet chroma unmixing.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

import cv2
import numpy as np
from PIL import Image

from ..domain.ir import canonical_sha256


def extract_clean_master_rgba(im: Image.Image) -> Image.Image:
    """
    Extracts a clean unfringed RGBA master from a Gate-1 baseline image:
    - If already RGBA with non-trivial alpha, preserves clean foreground alpha.
    - If `#FFFFFF`-backed RGB (e.g. `zero_two_v8_front_ref.png`), removes border-connected white background
      without eating interior white headband/plugsuit stripes!
    - If `#00FF00`-backed RGB, removes border-connected & core `#00FF00` background cleanly.
    """
    if im.mode == "RGBA":
        arr_rgba = np.array(im, dtype=np.uint8)
        if int((arr_rgba[:, :, 3] < 16).sum()) > (arr_rgba.shape[0] * arr_rgba.shape[1]) // 20:
            return im.copy()

    rgb = np.array(im.convert("RGB"), dtype=np.float32)
    h, w, _ = rgb.shape
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]

    # Detect border background color (white vs green)
    border_pixels = np.concatenate([rgb[0, :], rgb[-1, :], rgb[:, 0], rgb[:, -1]], axis=0)
    bg_med = np.median(border_pixels, axis=0)

    if bg_med[1] > 180.0 and (bg_med[1] - max(bg_med[0], bg_med[2])) > 75.0:
        # #00FF00 master
        max_rb = np.maximum(r, b)
        green_excess = g - max_rb
        is_cyan_eye = (b >= 120.0) & ((b - r) >= 38.0) & ((g - b) <= 35.0)
        cand_bg = (green_excess > 30.0) & (g > 80.0) & (~is_cyan_eye)
        core_bg = (green_excess > 95.0) & (g > 155.0) & (r < 120.0) & (b < 120.0)
        n_cc, labels, stats, _ = cv2.connectedComponentsWithStats(cand_bg.astype(np.uint8), connectivity=8)
        bg_mask = np.zeros((h, w), dtype=bool)
        for lbl in range(1, n_cc):
            comp = labels == lbl
            lx, ly = int(stats[lbl, cv2.CC_STAT_LEFT]), int(stats[lbl, cv2.CC_STAT_TOP])
            lw, lh = int(stats[lbl, cv2.CC_STAT_WIDTH]), int(stats[lbl, cv2.CC_STAT_HEIGHT])
            touches = lx == 0 or ly == 0 or (lx + lw >= w) or (ly + lh >= h)
            if touches or bool(np.any(core_bg[comp])):
                bg_mask |= comp
        dist = cv2.distanceTransform((~bg_mask).astype(np.uint8), cv2.DIST_L2, 3)
        alpha = np.ones((h, w), dtype=np.float32)
        alpha[bg_mask] = 0.0
        band = (~bg_mask) & (dist <= 2.5)
        alpha[band] = np.clip(1.0 - (green_excess[band] - 12.0) / 95.0, 0.0, 1.0)
        despill = (~bg_mask) & (~is_cyan_eye) & (g > max_rb)
        g_out = g.copy()
        g_out[despill] = max_rb[despill] * 0.90 + np.minimum(r[despill], b[despill]) * 0.10
        out = np.stack([r, g_out, b, alpha * 255.0], axis=-1)
        return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")

    # #FFFFFF studio turnaround master: strictly border-connected high-luminance low-chroma background
    # so closed ink outlines protect interior white headband & plugsuit stripes 100%!
    dist_white = np.sqrt((r - 255.0) ** 2 + (g - 255.0) ** 2 + (b - 255.0) ** 2)
    cand_white = dist_white < 22.0
    n_cc, labels, stats, _ = cv2.connectedComponentsWithStats(cand_white.astype(np.uint8), connectivity=4)
    bg_mask = np.zeros((h, w), dtype=bool)
    for lbl in range(1, n_cc):
        lx, ly = int(stats[lbl, cv2.CC_STAT_LEFT]), int(stats[lbl, cv2.CC_STAT_TOP])
        lw, lh = int(stats[lbl, cv2.CC_STAT_WIDTH]), int(stats[lbl, cv2.CC_STAT_HEIGHT])
        if lx == 0 or ly == 0 or (lx + lw >= w) or (ly + lh >= h):
            bg_mask |= labels == lbl

    # Also clear enclosed pure-white studio background cutouts between hair locks & arms (`dist_white < 3.0` seed
    # grown inside `cand_white` `dist_white < 22.0` so its 2.4px dark-ink rim unmixes identically to outer background).
    pure_gap = dist_white < 3.0
    n_gap, g_lbl, g_stats, _ = cv2.connectedComponentsWithStats(pure_gap.astype(np.uint8), connectivity=4)
    for lbl in range(1, n_gap):
        area = int(g_stats[lbl, cv2.CC_STAT_AREA])
        ly = int(g_stats[lbl, cv2.CC_STAT_TOP])
        if area >= 80 and ly > int(h * 0.34):
            seed_mask = g_lbl == lbl
            overlapping_cand_lbls = np.unique(labels[seed_mask])
            for c_lbl in overlapping_cand_lbls:
                if c_lbl > 0 and int(stats[c_lbl, cv2.CC_STAT_AREA]) < 2500:
                    bg_mask |= labels == c_lbl

    # Clean linear unmixing of 2px outer anti-aliased dark-ink outline over #FFFFFF studio background
    dist = cv2.distanceTransform((~bg_mask).astype(np.uint8), cv2.DIST_L2, 3)
    alpha = np.ones((h, w), dtype=np.float32)
    alpha[bg_mask] = 0.0
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    chroma = np.maximum(np.maximum(r, g), b) - np.minimum(np.minimum(r, g), b)
    band = (~bg_mask) & (dist <= 2.4) & ((luma > 95.0) | (dist_white < 120.0))
    # Dark ink (`luma_ink ~ 26`) linearly blended over `#FFFFFF` (`255`): `luma = alpha*26 + (1-alpha)*255`
    alpha_ink = np.clip((255.0 - luma) / 229.0, 0.0, 1.0)
    # Saturated silhouette edge fallback
    min_rgb = np.minimum(np.minimum(r, g), b)
    alpha_sat = np.clip((255.0 - min_rgb) / 195.0, 0.0, 1.0)
    alpha_edge = np.where(chroma <= 32.0, alpha_ink, np.maximum(alpha_ink, alpha_sat))
    alpha[band] = alpha_edge[band]
    a_safe = np.maximum(alpha, 0.08)[:, :, None]
    rgb_unmixed = np.where(
        band[:, :, None] & (alpha[:, :, None] > 0.02),
        (rgb - (1.0 - alpha[:, :, None]) * 255.0) / a_safe,
        rgb,
    )
    alpha[alpha < 0.04] = 0.0
    out = np.concatenate([np.clip(rgb_unmixed, 0, 255), (alpha * 255.0)[:, :, None]], axis=-1)
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGBA")


def _classify_rgb_semantic(rgb_u8: np.ndarray) -> str:
    r, g, b = float(rgb_u8[0]), float(rgb_u8[1]), float(rgb_u8[2])
    luma = 0.299 * r + 0.587 * g + 0.114 * b
    if luma < 52.0:
        return "dark_outline"
    if b >= 120.0 and (b - r) >= 30.0:
        return "eye_cyan"
    if r >= 180.0 and g >= 145.0 and b <= 115.0 and (r - b) >= 65.0:
        return "gold_fx"
    if luma >= 210.0 and max(r, g, b) - min(r, g, b) <= 28.0:
        return "white_steam"
    if r >= 205.0 and 165.0 <= g <= 235.0 and 150.0 <= b <= 225.0 and (r > g >= b):
        return "skin"
    if r >= 195.0 and b >= 140.0 and r > g:
        return "hair"
    return "costume"


@dataclass(frozen=True)
class ForegroundColorPrior:
    """Regularized 3D CIE-Lab Gaussian Mixture model (`Sigma_k + 4*I`) of approved Gate-1 foregrounds."""

    means_lab: np.ndarray          # (K, 3) float32 in OpenCV 8-bit Lab scale [0..255]
    means_rgb_u8: np.ndarray       # (K, 3) uint8 representative sRGB centroids
    inv_covs_lab: np.ndarray       # (K, 3, 3) float32 regularized `(Sigma_k + 4*I)^-1`
    weights: np.ndarray            # (K,) float32
    semantic_labels: Tuple[str, ...]

    def digest(self) -> str:
        return canonical_sha256(
            {
                "means_rgb_u8": self.means_rgb_u8.tolist(),
                "semantic_labels": list(self.semantic_labels),
                "k": int(len(self.weights)),
            }
        )

    def min_mahalanobis_sq(self, lab_pixels: np.ndarray) -> Tuple[np.ndarray, np.ndarray]:
        """
        Computes `d_F^2(c) = min_k (Lab(c) - mu_k)^T (Sigma_k + 4I)^-1 (Lab(c) - mu_k)`
        and winning cluster index `k*` for `lab_pixels` of shape `(N, 3)`.
        """
        if len(lab_pixels) == 0:
            return np.zeros((0,), dtype=np.float32), np.zeros((0,), dtype=np.int32)
        # diff: (N, K, 3)
        diff = lab_pixels[:, None, :].astype(np.float32) - self.means_lab[None, :, :]
        # einsum `(n,k,i), (k,i,j), (n,k,j) -> (n,k)`
        d2_all = np.einsum("nki,kij,nkj->nk", diff, self.inv_covs_lab, diff, optimize=True)
        best_k = np.argmin(d2_all, axis=1).astype(np.int32)
        min_d2 = d2_all[np.arange(len(lab_pixels)), best_k].astype(np.float32)
        return min_d2, best_k

    def save_json(self, path: Path) -> None:
        path.parent.mkdir(parents=True, exist_ok=True)
        payload = {
            "means_lab": self.means_lab.tolist(),
            "means_rgb_u8": self.means_rgb_u8.tolist(),
            "inv_covs_lab": self.inv_covs_lab.tolist(),
            "weights": self.weights.tolist(),
            "semantic_labels": list(self.semantic_labels),
        }
        path.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    @classmethod
    def load_json(cls, path: Path) -> "ForegroundColorPrior":
        raw = json.loads(path.read_text(encoding="utf-8"))
        return cls(
            means_lab=np.array(raw["means_lab"], dtype=np.float32),
            means_rgb_u8=np.array(raw["means_rgb_u8"], dtype=np.uint8),
            inv_covs_lab=np.array(raw["inv_covs_lab"], dtype=np.float32),
            weights=np.array(raw["weights"], dtype=np.float32),
            semantic_labels=tuple(raw["semantic_labels"]),
        )


def fit_foreground_color_prior(
    rgba_masters: Sequence[Image.Image],
    *,
    n_clusters: int = 48,
    max_samples: int = 32000,
    seed: int = 42,
) -> ForegroundColorPrior:
    """
    Fits a deterministic `K`-component regularized 3D Lab Gaussian Mixture on eroded interior
    foreground pixels (`alpha >= 242`, eroded by `2px`) across Gate-1 RGBA masters.
    """
    rng = np.random.default_rng(seed)
    rgb_samples: List[np.ndarray] = []

    for im in rgba_masters:
        arr = np.array(im.convert("RGBA"), dtype=np.uint8)
        interior = (arr[:, :, 3] >= 242).astype(np.uint8)
        eroded = cv2.erode(interior, np.ones((5, 5), np.uint8), iterations=1) > 0
        pts = arr[eroded, :3]
        if len(pts) > 0:
            rgb_samples.append(pts)

    if not rgb_samples:
        raise ValueError("Cannot fit ForegroundColorPrior: Gate-1 RGBA masters contain zero opaque interior pixels.")

    all_rgb = np.concatenate(rgb_samples, axis=0)
    if len(all_rgb) > max_samples:
        # Stratified-preserve rare cyan/gold pixels before subsampling!
        r, g, b = all_rgb[:, 0].astype(np.int16), all_rgb[:, 1].astype(np.int16), all_rgb[:, 2].astype(np.int16)
        rare_mask = ((b >= 120) & ((b - r) >= 30)) | ((r >= 180) & (g >= 145) & ((r - b) >= 65))
        rare_pts = all_rgb[rare_mask]
        common_pts = all_rgb[~rare_mask]
        keep_rare = rare_pts[: min(len(rare_pts), max_samples // 5)]
        rem = max_samples - len(keep_rare)
        idx = rng.choice(len(common_pts), size=min(rem, len(common_pts)), replace=False)
        sampled_rgb = np.concatenate([keep_rare, common_pts[idx]], axis=0) if len(keep_rare) else common_pts[idx]
    else:
        sampled_rgb = all_rgb

    lab_img = cv2.cvtColor(sampled_rgb.reshape(-1, 1, 3), cv2.COLOR_RGB2LAB).reshape(-1, 3).astype(np.float32)
    k_eff = max(8, min(int(n_clusters), len(lab_img) // 16))

    criteria = (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 40, 0.5)
    cv2.setRNGSeed(seed)
    _, labels_flat, centers_lab = cv2.kmeans(
        lab_img,
        k_eff,
        None,
        criteria,
        3,
        cv2.KMEANS_PP_CENTERS,
    )
    labels = labels_flat.ravel()

    means_lab = np.zeros((k_eff, 3), dtype=np.float32)
    means_rgb = np.zeros((k_eff, 3), dtype=np.uint8)
    inv_covs = np.zeros((k_eff, 3, 3), dtype=np.float32)
    weights = np.zeros((k_eff,), dtype=np.float32)
    sem_labels: List[str] = []
    reg_eye = 16.0 * np.eye(3, dtype=np.float32)  # Regularized Sigma_k + 16*I in 8-bit Lab (~4*I in 0..100 Lab)

    n_total = float(len(lab_img))
    for k in range(k_eff):
        mask = labels == k
        cnt = int(mask.sum())
        if cnt < 4:
            means_lab[k] = centers_lab[k]
            cov = reg_eye.copy()
            rgb_rep = cv2.cvtColor(centers_lab[k].reshape(1, 1, 3).astype(np.uint8), cv2.COLOR_LAB2RGB).reshape(3)
            means_rgb[k] = rgb_rep
            weights[k] = 1e-4
        else:
            pts_lab = lab_img[mask]
            pts_rgb = sampled_rgb[mask]
            mu = pts_lab.mean(axis=0)
            means_lab[k] = mu
            diff = pts_lab - mu[None, :]
            cov = (diff.T @ diff) / float(max(1, cnt - 1)) + reg_eye
            rgb_med = np.median(pts_rgb, axis=0).astype(np.uint8)
            means_rgb[k] = rgb_med
            weights[k] = max(1e-4, cnt / n_total)
        inv_covs[k] = np.linalg.inv(cov).astype(np.float32)
        sem_labels.append(_classify_rgb_semantic(means_rgb[k]))

    weights /= float(weights.sum())
    return ForegroundColorPrior(
        means_lab=means_lab,
        means_rgb_u8=means_rgb,
        inv_covs_lab=inv_covs,
        weights=weights,
        semantic_labels=tuple(sem_labels),
    )
