"""
GhostNShell 2.0 Pipeline SDK — High-Fidelity 24fps Cel Pipeline (`cel_24fps_pipeline.py`).

Validates and packs 24fps cel frame sequences (1000ms / 24 = 41.67ms cadence)
with motion-continuity verification and baseline locking.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer
from .gif_pipeline import GifPipeline
from .strip_1xn_pipeline import Strip1xNPipeline


class Cel24FpsPipeline:
    """24fps cel frame sequence validator and strip/GIF packer."""

    TARGET_FPS = 24
    # Millisecond-exact cadence for PNG strips / WebGL / Compose (sums to 125ms per 3 frames = 24.000 fps)
    CADENCE_PATTERN_MS = (41, 42, 42)
    # 10ms-centisecond dithered cadence for GIF89a (sums to [4,4,4,4,4,5]cs = 25cs = 250ms per 6 frames = exact 24.000 fps!)
    GIF_CADENCE_PATTERN_CS = (4, 4, 4, 4, 4, 5)
    GIF_CADENCE_PATTERN_MS = (40, 40, 40, 40, 40, 50)

    @classmethod
    def normalize_24fps_timings(cls, frames: Sequence[FrameBuffer]) -> List[FrameBuffer]:
        if not frames:
            raise ValueError("Cel24FpsPipeline requires at least 1 frame")
        normalized: List[FrameBuffer] = []
        for idx, fr in enumerate(frames):
            cloned = fr.clone()
            cloned.delay_ms = cls.CADENCE_PATTERN_MS[idx % len(cls.CADENCE_PATTERN_MS)]
            normalized.append(cloned)
        return normalized

    @classmethod
    def normalize_24fps_gif_timings(cls, frames: Sequence[FrameBuffer]) -> List[FrameBuffer]:
        """Applies exact [40, 40, 40, 40, 40, 50]ms ([4, 4, 4, 4, 4, 5]cs) dithering so GIF89a plays at exact 24.000 fps."""
        if not frames:
            raise ValueError("Cel24FpsPipeline requires at least 1 frame")
        dithered: List[FrameBuffer] = []
        for idx, fr in enumerate(frames):
            cloned = fr.clone()
            cloned.delay_ms = cls.GIF_CADENCE_PATTERN_MS[idx % len(cls.GIF_CADENCE_PATTERN_MS)]
            dithered.append(cloned)
        return dithered

    @classmethod
    def validate_sequence(
        cls,
        frames: Sequence[FrameBuffer],
        max_centroid_jump_ratio: float = 0.45,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Dict[str, object]:
        if not frames:
            raise ValueError("Cannot validate an empty 24fps cel sequence")

        w = frames[0].width
        h = frames[0].height
        warnings: List[str] = []
        centroids: List[Tuple[float, float]] = []
        max_jump_px = 0.0

        for idx, fr in enumerate(frames):
            if fr.width != w or fr.height != h:
                raise ValueError(
                    f"Frame {idx} size {fr.width}x{fr.height} mismatches cel canvas {w}x{h}"
                )
            c = fr.centroid()
            if c is None:
                warnings.append(f"Frame {idx} is completely transparent")
            else:
                if centroids:
                    jump = math.hypot(c[0] - centroids[-1][0], c[1] - centroids[-1][1])
                    max_jump_px = max(max_jump_px, jump)
                    if jump > max(w, h) * max_centroid_jump_ratio:
                        warnings.append(f"Frame {idx} centroid jump {jump:.2f}px exceeds smooth cel threshold")
                centroids.append(c)

        duration_ms = sum(cls.CADENCE_PATTERN_MS[i % len(cls.CADENCE_PATTERN_MS)] for i in range(len(frames)))
        gif_delays_ms = [
            cls.GIF_CADENCE_PATTERN_MS[i % len(cls.GIF_CADENCE_PATTERN_MS)]
            for i in range(len(frames))
        ]
        gif_duration_ms = sum(gif_delays_ms)
        gif_effective_fps = round((len(frames) * 1000.0) / max(1, gif_duration_ms), 4)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id="signature_cel")

        result: Dict[str, object] = {
            "format": "CEL_24FPS",
            "valid": len(warnings) == 0,
            "fps": cls.TARGET_FPS,
            "frame_count": len(frames),
            "width": w,
            "height": h,
            "duration_ms": duration_ms,
            "gif_frame_delays_ms": gif_delays_ms,
            "gif_duration_ms": gif_duration_ms,
            "gif_effective_fps": gif_effective_fps,
            "max_centroid_jump_px": round(max_jump_px, 3),
            "warnings": warnings,
        }
        if hook is not None:
            result["visual_hook"] = hook.to_dict()
        return result

    @classmethod
    def pack(
        cls,
        frames: Sequence[FrameBuffer],
        output_dir: Path | str,
        stem: str = "signature_cel",
        target_anchor_y: Optional[int] = None,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[Path, Path, Dict[str, object]]:
        timed = cls.normalize_24fps_timings(frames)
        gif_timed = cls.normalize_24fps_gif_timings(frames)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id=stem) or ActionVisualHook(
            action_id=stem,
            aura_state="Glow",
            spring_impulse=0.14,
            contact_shadow_scale=1.0,
            emit_particles=False,
        )
        validation = cls.validate_sequence(timed, visual_hook=hook)

        out_dir = Path(output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)

        strip_path = out_dir / f"{stem}_24fps_strip.png"
        gif_path = out_dir / f"{stem}_24fps.gif"
        manifest_path = out_dir / f"{stem}_24fps_manifest.json"

        _, strip_meta = Strip1xNPipeline.save_strip(
            timed,
            strip_path,
            target_anchor_y=target_anchor_y,
            visual_hook=hook,
        )
        GifPipeline.save(gif_timed, gif_path, loop_count=0, visual_hook=hook)

        manifest = {
            **validation,
            "strip_file": strip_path.name,
            "gif_file": gif_path.name,
            "ground_anchor_y": strip_meta["ground_anchor_y"],
            "visual_hook": hook.to_dict(),
            "frames": strip_meta["frames"],
        }
        manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return strip_path, gif_path, manifest
