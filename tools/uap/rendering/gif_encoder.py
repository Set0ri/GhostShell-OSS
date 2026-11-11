"""
Face/Eye-Weighted Shared 255-Color GIF Quantizer & Horizontal Strip Exporter (`rendering/gif_encoder.py`).

Implements `Spec v3.2` Section 5.2:
1. Oversamples `head_boxes` (`M_rigid_head` / eye-band ROI) `4x` when fitting the loop-wide
   `255`-color palette (`index 0..254`), preventing iris/blush posterization at `128px` & `256px`!
2. Reserves `index 255` exclusively for 1-bit transparency (`disposal=2`, `optimize=False`,
   `Image.Dither.NONE`) so runtime GIFs have zero temporal dither static and zero matte halos.
3. Exports matted studio GIFs across `resolution_ladder` (`128`, `256`, `768`), transparent `256`
   runtime GIF, and `(256 * N) x 256` horizontal 8-bit RGBA PNG strip.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Sequence, Tuple

import numpy as np
from PIL import Image

from ..domain.enums import RenderVariant

STUDIO_DARK_MATTE_RGB: Tuple[int, int, int] = (18, 20, 28)  # `#12141C`


@dataclass(frozen=True)
class EncodedDeliverables:
    variant: RenderVariant
    matted_gifs_by_res: Dict[int, Path]
    transparent_256_gif: Path
    horizontal_strip_256_png: Path
    durations_ms: Tuple[int, ...]


def _build_face_weighted_palette_image(
    rgb_frames: Sequence[Image.Image],
    head_boxes_768: Sequence[Tuple[int, int, int, int]],
    *,
    num_colors: int = 255,
) -> Image.Image:
    """Builds a loop-wide `num_colors` palette image with `4x` head/eye ROI oversampling."""
    samples: List[np.ndarray] = []
    w, h = rgb_frames[0].size
    scale = w / 768.0

    for idx, im in enumerate(rgb_frames):
        arr = np.array(im.convert("RGB"), dtype=np.uint8)
        # Subsample whole frame on stride 2 for speed, plus 4x dense head ROI!
        samples.append(arr[::2, ::2, :].reshape(-1, 3))
        if idx < len(head_boxes_768):
            hx0, hy0, hx1, hy1 = head_boxes_768[idx]
            sx0 = max(0, min(w - 1, int(round(hx0 * scale))))
            sy0 = max(0, min(h - 1, int(round(hy0 * scale))))
            sx1 = max(sx0 + 1, min(w, int(round(hx1 * scale))))
            sy1 = max(sy0 + 1, min(h, int(round(hy1 * scale))))
            roi = arr[sy0:sy1, sx0:sx1, :].reshape(-1, 3)
            if len(roi) > 0:
                samples.extend([roi, roi, roi, roi])

    all_px = np.concatenate(samples, axis=0)
    if len(all_px) > 131072:
        step = max(1, len(all_px) // 131072)
        all_px = all_px[::step]

    side = max(16, int(np.ceil(np.sqrt(len(all_px)))))
    padded = np.zeros((side * side, 3), dtype=np.uint8)
    padded[: len(all_px)] = all_px
    padded[len(all_px) :] = all_px[-1] if len(all_px) else 0
    mosaic = Image.fromarray(padded.reshape(side, side, 3), "RGB")
    return mosaic.quantize(colors=num_colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)


def _atomic_save_gif(frames_p: Sequence[Image.Image], dst: Path, durations_ms: Sequence[int], *, transparent_idx: int | None = None) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    tmp = dst.with_suffix(".gif.tmp")
    kwargs: Dict[str, object] = {
        "save_all": True,
        "append_images": list(frames_p[1:]),
        "duration": list(durations_ms),
        "loop": 0,
        "optimize": False,
    }
    if transparent_idx is not None:
        kwargs["disposal"] = 2
        kwargs["transparency"] = transparent_idx
    frames_p[0].save(tmp, format="GIF", **kwargs)
    os.replace(str(tmp), str(dst))


def encode_variant_deliverables(
    *,
    action_name: str,
    variant: RenderVariant,
    frames_by_res: Dict[int, Tuple[Image.Image, ...]],
    head_boxes_768: Sequence[Tuple[int, int, int, int]],
    durations_ms: Sequence[int],
    output_dir: Path,
    matte_rgb: Tuple[int, int, int] = STUDIO_DARK_MATTE_RGB,
) -> EncodedDeliverables:
    """Encodes all matted multi-res GIFs, transparent `256` GIF, and `(256*N)x256` PNG strip for one variant."""
    output_dir.mkdir(parents=True, exist_ok=True)
    matted_paths: Dict[int, Path] = {}

    for res, rgba_seq in sorted(frames_by_res.items()):
        w, h = rgba_seq[0].size
        matted_rgb: List[Image.Image] = []
        for fr in rgba_seq:
            bg = Image.new("RGBA", (w, h), (*matte_rgb, 255))
            bg.alpha_composite(fr)
            matted_rgb.append(bg.convert("RGB"))

        pal_im = _build_face_weighted_palette_image(matted_rgb, head_boxes_768, num_colors=256)
        q_frames = [im.quantize(palette=pal_im, dither=Image.Dither.NONE) for im in matted_rgb]
        dst = output_dir / f"{action_name}__{variant.value}__24fps_on2s_{res}.gif"
        _atomic_save_gif(q_frames, dst, durations_ms, transparent_idx=None)
        matted_paths[res] = dst

    # 256x256 Horizontal RGBA Strip + Index-255 Transparent Runtime GIF (straight RGB -> zero matte halo!)
    frames_256 = frames_by_res[256]
    n_f = len(frames_256)
    strip = Image.new("RGBA", (256 * n_f, 256), (0, 0, 0, 0))
    for i, fr in enumerate(frames_256):
        strip.alpha_composite(fr, (i * 256, 0))
    strip_dst = output_dir / f"{action_name}__{variant.value}__strip_256.png"
    strip_tmp = strip_dst.with_suffix(".png.tmp")
    strip.save(strip_tmp, format="PNG")
    os.replace(str(strip_tmp), str(strip_dst))

    # Straight unassociated RGB quantization on opaque pixels, reserving index 255 for alpha < 112
    straight_rgb_frames: List[Image.Image] = []
    alpha_masks: List[np.ndarray] = []
    for fr in frames_256:
        arr = np.array(fr.convert("RGBA"), dtype=np.uint8)
        trans_mask = arr[:, :, 3] < 112
        alpha_masks.append(trans_mask)
        rgb_clean = arr[:, :, :3].copy()
        rgb_clean[trans_mask] = matte_rgb
        straight_rgb_frames.append(Image.fromarray(rgb_clean, "RGB"))

    pal_255 = _build_face_weighted_palette_image(straight_rgb_frames, head_boxes_768, num_colors=255)
    raw_pal = (pal_255.getpalette() or [0] * (255 * 3))[: 255 * 3] + [0, 0, 0]

    trans_p_frames: List[Image.Image] = []
    for rgb_im, t_mask in zip(straight_rgb_frames, alpha_masks):
        q = rgb_im.quantize(palette=pal_255, dither=Image.Dither.NONE)
        q_arr = np.array(q, dtype=np.uint8)
        q_arr[t_mask] = 255
        p_frame = Image.fromarray(q_arr, mode="P")
        p_frame.putpalette(raw_pal)
        p_frame.info["transparency"] = 255
        trans_p_frames.append(p_frame)

    trans_dst = output_dir / f"{action_name}__{variant.value}__transparent_256.gif"
    _atomic_save_gif(trans_p_frames, trans_dst, durations_ms, transparent_idx=255)

    return EncodedDeliverables(
        variant=variant,
        matted_gifs_by_res=matted_paths,
        transparent_256_gif=trans_dst,
        horizontal_strip_256_png=strip_dst,
        durations_ms=tuple(int(d) for d in durations_ms),
    )
