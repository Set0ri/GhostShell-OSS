"""
GhostNShell 2.0 Pipeline SDK — Generic Animated Action Prop Composer (`action_recipe_composer.py`).

Generates standalone reusable animated action prop sprite recipes (such as `eat_popcorn`,
`wand_duel`, `foraging_scuffle`, `drink_boba`) and non-destructively composites them onto
any companion shell's frame sequence.
"""

from __future__ import annotations

import json
import math
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer
from .gif_pipeline import GifPipeline
from .quality_arbiter import QualityArbiter
from .strip_1xn_pipeline import Strip1xNPipeline


class ActionRecipeComposer:
    """Reusable generic animated action prop generator and shell overlay composer."""

    @staticmethod
    def default_visual_hook(recipe_id: str) -> ActionVisualHook:
        rid = recipe_id.strip().lower()
        if rid == "eat_popcorn":
            return ActionVisualHook(
                action_id="eat_popcorn",
                aura_state="Glow",
                aura_color_override=[0.984, 0.749, 0.141, 0.48],
                spring_impulse=0.18,
                contact_shadow_scale=1.06,
                emit_particles=True,
                sound_tag="PopcornCrunch",
                shader_preset="warm_butter_glow",
            )
        if "wand" in rid or "duel" in rid:
            return ActionVisualHook(
                action_id=rid,
                aura_state="Supercharged",
                aura_color_override=[0.545, 0.361, 0.965, 0.72],
                spring_impulse=0.35,
                contact_shadow_scale=1.18,
                emit_particles=True,
                sound_tag="SpellImpact",
                shader_preset="arcane_arc",
            )
        if "boba" in rid or "tea" in rid or "soda" in rid:
            return ActionVisualHook(
                action_id=rid,
                aura_state="Glow",
                aura_color_override=[0.176, 0.831, 0.749, 0.45],
                spring_impulse=0.14,
                contact_shadow_scale=1.02,
                emit_particles=False,
                sound_tag="SipStraw",
            )
        return ActionVisualHook(
            action_id=rid or "generic_prop",
            aura_state="Charged",
            spring_impulse=0.20,
            contact_shadow_scale=1.05,
            emit_particles=True,
        )

    @classmethod
    def synthesize_eat_popcorn_frames(
        cls,
        frame_count: int = 12,
        cell_size: int = 128,
        delay_ms: int = 80,
    ) -> List[FrameBuffer]:
        """
        Synthesizes a 12-frame RGBA `eat_popcorn` prop animation:
        - Red-and-cream striped movie popcorn bucket anchored cleanly to baseline
        - Fluffy butter-yellow & warm-cream popcorn mound at bucket rim
        - Animated golden kernel arcing upward with joyful chomp sparkle burst
        """
        if frame_count <= 0:
            raise ValueError("frame_count must be >= 1")
        if cell_size < 32:
            raise ValueError("cell_size must be >= 32")

        s = cell_size / 128.0
        anchor_y = Strip1xNPipeline.default_anchor_y(cell_size)
        cx = cell_size * 0.5
        bucket_bottom = anchor_y
        bucket_top = int(round(anchor_y - 44 * s))
        half_top_w = 22.0 * s
        half_bot_w = 15.0 * s

        crimson = (225, 29, 72, 255)
        cream_stripe = (254, 243, 199, 255)
        rim_gold = (245, 158, 11, 255)
        kernel_gold = (251, 191, 36, 255)
        kernel_light = (254, 249, 195, 255)
        sparkle_pink = (244, 114, 182, 255)
        outline_warm = (136, 19, 55, 255)

        puff_offsets = [
            (-15.0, -4.0, 7.5),
            (-7.0, -8.5, 8.5),
            (2.0, -9.0, 9.0),
            (11.0, -7.5, 8.0),
            (16.0, -3.5, 7.0),
            (-3.0, -3.0, 7.5),
            (7.0, -2.5, 7.5),
        ]

        frames: List[FrameBuffer] = []
        for idx in range(frame_count):
            t = idx / float(frame_count)
            phase = 2.0 * math.pi * t
            squash = math.sin(phase * 2.0) * 1.2 * s

            fb = FrameBuffer.blank(
                width=cell_size,
                height=cell_size,
                delay_ms=delay_ms,
                anchor_x=cell_size // 2,
                anchor_y=anchor_y,
            )

            # 1. Draw tapered striped movie popcorn tub locked at bucket_bottom == anchor_y
            cur_top = int(round(bucket_top + squash))
            height_px = max(8, bucket_bottom - cur_top)
            for y in range(cur_top, bucket_bottom + 1):
                v = (y - cur_top) / float(height_px)
                hw = half_top_w * (1.0 - v) + half_bot_w * v
                x_left = int(round(cx - hw))
                x_right = int(round(cx + hw))
                for x in range(x_left, x_right + 1):
                    if x == x_left or x == x_right or y == bucket_bottom:
                        fb.set_pixel(x, y, outline_warm)
                    else:
                        rel = (x - x_left) / max(1.0, float(x_right - x_left))
                        stripe_idx = int(rel * 5.0)
                        fb.set_pixel(x, y, crimson if (stripe_idx % 2 == 0) else cream_stripe)

            # 2. Fluffy popcorn mound on top of bucket
            for p_idx, (ox, oy, rad) in enumerate(puff_offsets):
                wobble = math.sin(phase + p_idx * 0.9) * 1.1 * s
                px_c = cx + ox * s
                py_c = cur_top + oy * s + wobble
                col = kernel_gold if (p_idx % 2 == 0) else kernel_light
                fb.fill_circle(px_c, py_c, rad * s, col)

            # Golden rim band
            fb.fill_rect(
                int(round(cx - half_top_w)),
                cur_top,
                int(round(half_top_w * 2.0)),
                max(2, int(round(3 * s))),
                rim_gold,
            )

            # 3. Tossed popcorn kernel parabolic arc + happy chomp burst at apex
            if t < 0.72:
                arc_u = t / 0.72
                kx = cx + math.sin(arc_u * math.pi) * 10.0 * s
                ky = (cur_top - 10.0 * s) - math.sin(arc_u * math.pi) * (36.0 * s)
                fb.fill_circle(kx, ky, 5.2 * s, kernel_gold)
                fb.fill_circle(kx - 1.5 * s, ky - 1.5 * s, 2.8 * s, kernel_light)
            else:
                # Chomp star-motes burst!
                burst_u = (t - 0.72) / 0.28
                apex_y = cur_top - 32.0 * s
                burst_r = (6.0 + burst_u * 12.0) * s
                for spoke in range(4):
                    ang = spoke * (math.pi * 0.5) + (math.pi * 0.25)
                    mx = cx + math.cos(ang) * burst_r
                    my = apex_y + math.sin(ang) * burst_r
                    fb.fill_circle(mx, my, max(1.5, (3.2 - burst_u * 1.8) * s), sparkle_pink)

            frames.append(fb)

        return frames

    @classmethod
    def synthesize_generic_prop_frames(
        cls,
        recipe_id: str,
        frame_count: int = 12,
        cell_size: int = 128,
        delay_ms: int = 80,
    ) -> List[FrameBuffer]:
        rid = recipe_id.strip().lower()
        if rid == "eat_popcorn":
            return cls.synthesize_eat_popcorn_frames(frame_count=frame_count, cell_size=cell_size, delay_ms=delay_ms)

        # Generic sparkling prop crystal / wand / boba fallback for custom Studio recipes
        s = cell_size / 128.0
        anchor_y = Strip1xNPipeline.default_anchor_y(cell_size)
        cx = cell_size * 0.5
        frames: List[FrameBuffer] = []
        primary = (139, 92, 246, 255) if "wand" in rid else (14, 165, 233, 255)
        glow = (250, 204, 21, 255)

        for idx in range(frame_count):
            phase = (2.0 * math.pi * idx) / frame_count
            fb = FrameBuffer.blank(width=cell_size, height=cell_size, delay_ms=delay_ms, anchor_x=cell_size // 2, anchor_y=anchor_y)
            # Pedestal / handle anchored at baseline
            fb.draw_capsule(cx, anchor_y, cx, anchor_y - 26.0 * s, 4.5 * s, primary)
            orb_y = (anchor_y - 38.0 * s) + math.sin(phase) * 3.0 * s
            fb.fill_circle(cx, orb_y, 12.0 * s, primary)
            fb.fill_circle(cx + math.cos(phase) * 16.0 * s, orb_y + math.sin(phase) * 10.0 * s, 3.5 * s, glow)
            frames.append(fb)
        return frames

    @staticmethod
    def compose_recipe_on_shell(
        shell_frames: Sequence[FrameBuffer],
        prop_frames: Sequence[FrameBuffer],
        offset_x: int = 18,
        offset_y: int = 0,
    ) -> List[FrameBuffer]:
        """Composites a generic animated action prop non-destructively onto a shell's frames."""
        if not shell_frames or not prop_frames:
            raise ValueError("Both shell_frames and prop_frames must be non-empty")

        total = max(len(shell_frames), len(prop_frames))
        composited: List[FrameBuffer] = []
        for i in range(total):
            base = shell_frames[i % len(shell_frames)].clone()
            prop = prop_frames[i % len(prop_frames)]
            dst_x = (base.width - prop.width) // 2 + offset_x
            dst_y = (base.anchor_y or base.height) - (prop.anchor_y or prop.height) + offset_y
            base.blit(prop, dst_x, dst_y)
            composited.append(base)
        return composited

    @classmethod
    def export_recipe_bundle(
        cls,
        recipe_id: str,
        output_dir: Path | str,
        name: Optional[str] = None,
        description: Optional[str] = None,
        frame_count: int = 12,
        cell_size: int = 128,
        delay_ms: int = 80,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Dict[str, object]:
        out_dir = Path(output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)

        hook = ActionVisualHook.coerce(visual_hook, default_action_id=recipe_id) or cls.default_visual_hook(
            recipe_id
        )

        frames = cls.synthesize_generic_prop_frames(
            recipe_id=recipe_id,
            frame_count=frame_count,
            cell_size=cell_size,
            delay_ms=delay_ms,
        )
        quality = QualityArbiter.evaluate(frames, max_allowed_baseline_drift_px=2)

        strip_path = out_dir / f"{recipe_id}_strip.png"
        gif_path = out_dir / f"{recipe_id}.gif"
        json_path = out_dir / "recipe.json"

        _, strip_meta = Strip1xNPipeline.save_strip(
            frames,
            strip_path,
            cell_width=cell_size,
            cell_height=cell_size,
            target_anchor_y=Strip1xNPipeline.default_anchor_y(cell_size),
            visual_hook=hook,
        )
        GifPipeline.save(frames, gif_path, loop_count=0, visual_hook=hook)

        manifest: Dict[str, object] = {
            "action_id": recipe_id,
            "name": name or recipe_id.replace("_", " ").title(),
            "description": description
            or "Reusable generic animated action prop recipe compatible with all core companion shells.",
            "format_type": "strip_1xn",
            "frame_count": frame_count,
            "cell_width": cell_size,
            "cell_height": cell_size,
            "duration_ms": frame_count * delay_ms,
            "ground_anchor_y": strip_meta["ground_anchor_y"],
            "canonical_256_anchor_y": 236,
            "strip_asset": strip_path.name,
            "gif_asset": gif_path.name,
            "visual_hook": hook.to_dict(),
            "quality_report": quality.to_dict(),
            "frames": strip_meta["frames"],
        }
        json_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        return manifest
