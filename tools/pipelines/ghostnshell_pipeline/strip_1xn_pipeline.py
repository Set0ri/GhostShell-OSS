"""
GhostNShell 2.0 Pipeline SDK — Horizontal 1xN Strip Pipeline (`strip_1xn_pipeline.py`).

Composes and slices horizontal 1xN sprite strips with deterministic ground-anchor
baseline locking (canonical Y=236 on 256px cells, scaled proportionally) and edge
alpha matting to eliminate bright/white halo artifacts.
"""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer, read_png, write_png


class Strip1xNPipeline:
    """Horizontal 1xN sprite strip composer, alpha matter, and slicer."""

    CANONICAL_CELL_SIZE = 256
    CANONICAL_ANCHOR_Y = 236

    @classmethod
    def default_anchor_y(cls, cell_height: int) -> int:
        return int(round(cell_height * (cls.CANONICAL_ANCHOR_Y / cls.CANONICAL_CELL_SIZE)))

    @staticmethod
    def alpha_matte_frame(
        frame: FrameBuffer,
        cutoff_alpha: int = 12,
        defringe_white_threshold: int = 235,
    ) -> FrameBuffer:
        """Removes faint alpha dust and near-white semi-transparent background fringes."""
        out = frame.clone()
        px = out.pixels
        for i in range(0, len(px), 4):
            a = px[i + 3]
            if a <= cutoff_alpha or (a < 96 and min(px[i:i+3]) >= defringe_white_threshold):
                px[i:i+4] = bytes(4)
        return out

    @classmethod
    def compose_strip(
        cls,
        frames: Sequence[FrameBuffer],
        cell_width: Optional[int] = None,
        cell_height: Optional[int] = None,
        target_anchor_y: Optional[int] = None,
        lock_baseline: bool = True,
        apply_alpha_matte: bool = True,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[FrameBuffer, Dict[str, object]]:
        if not frames:
            raise ValueError("Strip1xNPipeline.compose_strip requires at least 1 frame")

        cw = cell_width or max(fr.width for fr in frames)
        ch = cell_height or max(fr.height for fr in frames)
        if cw <= 0 or ch <= 0:
            raise ValueError("Cell dimensions must be positive")

        anchor_y = target_anchor_y if target_anchor_y is not None else cls.default_anchor_y(ch)
        anchor_y = max(0, min(ch - 1, anchor_y))

        n = len(frames)
        strip = FrameBuffer.blank(width=cw * n, height=ch, delay_ms=frames[0].delay_ms, anchor_x=cw // 2, anchor_y=anchor_y)
        frame_rects: List[Dict[str, int]] = []

        for idx, src in enumerate(frames):
            clean = cls.alpha_matte_frame(src) if apply_alpha_matte else src
            bbox = clean.bounding_box(alpha_threshold=16) if lock_baseline else None

            if bbox is not None and lock_baseline:
                min_x, _min_y, max_x, max_y = bbox
                sprite_cx = (min_x + max_x) // 2
                shift_x = (cw // 2) - sprite_cx
                shift_y = anchor_y - max_y
            else:
                shift_x = (cw - clean.width) // 2
                shift_y = (ch - clean.height) // 2

            # Each cell starts transparent and receives exactly one sprite. Clip
            # to this cell before copying rows so no frame can bleed into the next.
            x0, x1 = max(0, -shift_x), min(clean.width, cw-shift_x)
            if x1 > x0:
                for y in range(max(0, -shift_y), min(clean.height, ch-shift_y)):
                    src_at = (y * clean.width + x0) * 4
                    dst_at = ((y + shift_y) * strip.width + idx * cw + shift_x + x0) * 4
                    row = clean.pixels[src_at:src_at + (x1-x0)*4]
                    if not apply_alpha_matte:
                        # Match source-over semantics for invisible, nonblack RGB.
                        for i in range(3, len(row), 4):
                            if row[i] == 0:
                                row[i-3:i] = bytes(3)
                    strip.pixels[dst_at:dst_at + len(row)] = row

            frame_rects.append(
                {
                    "frame_index": idx,
                    "x": idx * cw,
                    "y": 0,
                    "width": cw,
                    "height": ch,
                    "delay_ms": clean.delay_ms,
                    "anchor_y": anchor_y,
                }
            )

        manifest: Dict[str, object] = {
            "format": "STRIP_1XN",
            "frame_count": n,
            "cell_width": cw,
            "cell_height": ch,
            "strip_width": cw * n,
            "strip_height": ch,
            "ground_anchor_y": anchor_y,
            "duration_ms": sum(max(10, fr.delay_ms) for fr in frames),
            "frames": frame_rects,
        }
        hook = ActionVisualHook.coerce(visual_hook, default_action_id="strip_action")
        if hook is not None:
            manifest["visual_hook"] = hook.to_dict()
        return strip, manifest

    @classmethod
    def slice_strip(
        cls,
        strip: FrameBuffer,
        frame_count: int,
        delay_ms: int = 80,
        anchor_y: Optional[int] = None,
    ) -> List[FrameBuffer]:
        if frame_count <= 0:
            raise ValueError("frame_count must be >= 1")
        if strip.width % frame_count != 0:
            raise ValueError(f"Strip width {strip.width} is not divisible by frame_count {frame_count}")

        cw = strip.width // frame_count
        ch = strip.height
        ay = anchor_y if anchor_y is not None else cls.default_anchor_y(ch)
        out: List[FrameBuffer] = []

        for idx in range(frame_count):
            cell = FrameBuffer.blank(width=cw, height=ch, delay_ms=delay_ms, anchor_x=cw // 2, anchor_y=ay)
            x_off = idx * cw
            for y in range(ch):
                src_start = (y * strip.width + x_off) * 4
                dst_start = y * cw * 4
                cell.pixels[dst_start : dst_start + cw * 4] = strip.pixels[src_start : src_start + cw * 4]
            out.append(cell)
        return out

    @classmethod
    def save_strip(
        cls,
        frames: Sequence[FrameBuffer],
        output_png: Path | str,
        cell_width: Optional[int] = None,
        cell_height: Optional[int] = None,
        target_anchor_y: Optional[int] = None,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[Path, Dict[str, object]]:
        saved_target = Path(output_png)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id=saved_target.stem)
        strip, manifest = cls.compose_strip(
            frames,
            cell_width=cell_width,
            cell_height=cell_height,
            target_anchor_y=target_anchor_y,
            visual_hook=hook,
        )
        saved = write_png(strip, saved_target)
        if hook is not None:
            sidecar = saved.with_suffix(".hook.json")
            sidecar.write_text(hook.to_json(indent=2), encoding="utf-8")
        return saved, manifest

    @classmethod
    def load_strip(cls, path: Path | str, frame_count: int, delay_ms: int = 80) -> List[FrameBuffer]:
        strip = read_png(path)
        return cls.slice_strip(strip, frame_count=frame_count, delay_ms=delay_ms)
