"""
GhostNShell 2.0 Pipeline SDK — First-Class Animated GIF Pipeline (`gif_pipeline.py`).

Preserves per-frame timing delays, transparency matting, and loop metadata.
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer, decode_gif, encode_gif89a, read_gif, write_gif


@dataclass(frozen=True)
class GifInspection:
    width: int
    height: int
    frame_count: int
    loop_count: int
    frame_delays_ms: List[int]
    total_duration_ms: int
    effective_fps: float = 12.5


class GifPipeline:
    """First-class multi-frame GIF reader, retimer, and writer."""

    @staticmethod
    def load(path: Path | str) -> Tuple[List[FrameBuffer], int]:
        return read_gif(path)

    @staticmethod
    def load_bytes(raw: bytes) -> Tuple[List[FrameBuffer], int]:
        return decode_gif(raw)

    @staticmethod
    def save(
        frames: Sequence[FrameBuffer],
        path: Path | str,
        loop_count: int = 0,
        override_delays_ms: Optional[Sequence[Union[int, float]]] = None,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Path:
        if not frames:
            raise ValueError("GifPipeline.save requires at least 1 frame")
        prepared: List[FrameBuffer] = []
        for idx, fr in enumerate(frames):
            cloned = fr.clone()
            raw_delay: Union[int, float] = (
                override_delays_ms[idx]
                if (override_delays_ms is not None and idx < len(override_delays_ms))
                else cloned.delay_ms
            )
            if isinstance(raw_delay, float) and not raw_delay.is_integer():
                cloned.delay_ms = max(10.0, raw_delay)  # type: ignore[assignment]
            else:
                cloned.delay_ms = max(10, int(round(float(raw_delay))))
            prepared.append(cloned)
        saved = write_gif(prepared, path, loop_count=loop_count)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id=saved.stem)
        if hook is not None:
            sidecar = saved.with_suffix(".hook.json")
            sidecar.write_text(hook.to_json(indent=2), encoding="utf-8")
        return saved

    @staticmethod
    def to_bytes(frames: Sequence[FrameBuffer], loop_count: int = 0) -> bytes:
        return encode_gif89a(frames, loop_count=loop_count)

    @staticmethod
    def inspect(path: Path | str) -> GifInspection:
        frames, loop_count = read_gif(path)
        if not frames:
            raise ValueError(f"GIF at {path} decoded 0 frames")
        delays = [fr.delay_ms for fr in frames]
        total_ms = sum(delays)
        eff_fps = round((len(frames) * 1000.0) / max(1, total_ms), 4)
        return GifInspection(
            width=frames[0].width,
            height=frames[0].height,
            frame_count=len(frames),
            loop_count=loop_count,
            frame_delays_ms=delays,
            total_duration_ms=total_ms,
            effective_fps=eff_fps,
        )

    @staticmethod
    def inspect_dict(path: Path | str) -> Dict[str, object]:
        p = Path(path)
        info = GifPipeline.inspect(p)
        result: Dict[str, object] = {
            "format": "GIF",
            "width": info.width,
            "height": info.height,
            "frame_count": info.frame_count,
            "loop_count": info.loop_count,
            "frame_delays_ms": info.frame_delays_ms,
            "total_duration_ms": info.total_duration_ms,
            "effective_fps": info.effective_fps,
        }
        sidecar = p.with_suffix(".hook.json")
        if sidecar.is_file():
            result["visual_hook"] = json.loads(sidecar.read_text(encoding="utf-8"))
        return result
