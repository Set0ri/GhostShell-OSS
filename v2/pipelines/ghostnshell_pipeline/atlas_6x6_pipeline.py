"""
GhostNShell 2.0 Pipeline SDK — 6x6 Sprite Atlas Packer & UV Emitter (`atlas_6x6_pipeline.py`).

Packs up to 36 animation frames into a 6x6 sprite sheet grid and emits exact
normalized UV texture coordinates for GPU / WebGL / Compose shader rendering.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer, read_png, write_png
from .strip_1xn_pipeline import Strip1xNPipeline


class Atlas6x6Pipeline:
    """6x6 sprite sheet packer and normalized UV coordinate manifest emitter."""

    GRID_COLS = 6
    GRID_ROWS = 6
    MAX_FRAMES = GRID_COLS * GRID_ROWS

    @classmethod
    def pack_atlas(
        cls,
        frames: Sequence[FrameBuffer],
        cell_width: Optional[int] = None,
        cell_height: Optional[int] = None,
        full_6x6_canvas: bool = True,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[FrameBuffer, Dict[str, object]]:
        if not frames:
            raise ValueError("Atlas6x6Pipeline.pack_atlas requires at least 1 frame")
        if len(frames) > cls.MAX_FRAMES:
            raise ValueError(
                f"Atlas6x6Pipeline accepts at most {cls.MAX_FRAMES} frames, got {len(frames)}"
            )

        cw = cell_width or max(fr.width for fr in frames)
        ch = cell_height or max(fr.height for fr in frames)
        cols = cls.GRID_COLS
        rows = cls.GRID_ROWS if full_6x6_canvas else max(1, math.ceil(len(frames) / cols))
        atlas_w = cols * cw
        atlas_h = rows * ch

        atlas = FrameBuffer.blank(width=atlas_w, height=atlas_h, delay_ms=frames[0].delay_ms)
        anchor_y = Strip1xNPipeline.default_anchor_y(ch)
        uv_entries: List[Dict[str, object]] = []

        for idx, src in enumerate(frames):
            col = idx % cols
            row = idx // cols
            clean = Strip1xNPipeline.alpha_matte_frame(src)
            bbox = clean.bounding_box(alpha_threshold=16)

            if bbox is not None:
                min_x, _min_y, max_x, max_y = bbox
                shift_x = (cw // 2) - ((min_x + max_x) // 2)
                shift_y = anchor_y - max_y
            else:
                shift_x = (cw - clean.width) // 2
                shift_y = (ch - clean.height) // 2

            cell = FrameBuffer.blank(width=cw, height=ch, delay_ms=clean.delay_ms)
            cell.blit(clean, shift_x, shift_y)

            px_x = col * cw
            px_y = row * ch
            atlas.blit(cell, px_x, px_y)

            uv_entries.append(
                {
                    "frame_index": idx,
                    "col": col,
                    "row": row,
                    "x": px_x,
                    "y": px_y,
                    "width": cw,
                    "height": ch,
                    "u0": round(px_x / atlas_w, 6),
                    "v0": round(px_y / atlas_h, 6),
                    "u1": round((px_x + cw) / atlas_w, 6),
                    "v1": round((px_y + ch) / atlas_h, 6),
                    "delay_ms": clean.delay_ms,
                }
            )

        manifest: Dict[str, object] = {
            "format": "ATLAS_6X6",
            "grid_cols": cols,
            "grid_rows": rows,
            "frame_count": len(frames),
            "cell_width": cw,
            "cell_height": ch,
            "atlas_width": atlas_w,
            "atlas_height": atlas_h,
            "ground_anchor_y": anchor_y,
            "uv_frames": uv_entries,
        }
        hook = ActionVisualHook.coerce(visual_hook, default_action_id="atlas_action")
        if hook is not None:
            manifest["visual_hook"] = hook.to_dict()
        return atlas, manifest

    @classmethod
    def unpack_atlas(cls, atlas: FrameBuffer, manifest: Dict[str, object]) -> List[FrameBuffer]:
        uv_frames = manifest.get("uv_frames", [])
        if not isinstance(uv_frames, list):
            raise ValueError("Invalid atlas manifest: uv_frames must be a list")
        out: List[FrameBuffer] = []
        for entry in uv_frames:
            cw = int(entry["width"])
            ch = int(entry["height"])
            ox = int(entry["x"])
            oy = int(entry["y"])
            delay = int(entry.get("delay_ms", 80))
            cell = FrameBuffer.blank(width=cw, height=ch, delay_ms=delay)
            for y in range(ch):
                src_start = ((oy + y) * atlas.width + ox) * 4
                dst_start = y * cw * 4
                cell.pixels[dst_start : dst_start + cw * 4] = atlas.pixels[src_start : src_start + cw * 4]
            out.append(cell)
        return out

    @classmethod
    def save_atlas_bundle(
        cls,
        frames: Sequence[FrameBuffer],
        output_dir: Path | str,
        stem: str = "atlas",
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[Path, Path, Dict[str, object]]:
        out_dir = Path(output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id=stem) or ActionVisualHook(
            action_id=stem,
            aura_state="Glow",
            spring_impulse=0.15,
            contact_shadow_scale=1.0,
        )
        atlas, manifest = cls.pack_atlas(frames, visual_hook=hook)
        png_path = out_dir / f"{stem}_6x6.png"
        json_path = out_dir / f"{stem}_6x6_uv.json"
        write_png(atlas, png_path)
        manifest["atlas_file"] = png_path.name
        json_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return png_path, json_path, manifest

    @classmethod
    def load_atlas_bundle(cls, png_path: Path | str, json_path: Path | str) -> List[FrameBuffer]:
        atlas = read_png(png_path)
        manifest = json.loads(Path(json_path).read_text(encoding="utf-8"))
        return cls.unpack_atlas(atlas, manifest)
