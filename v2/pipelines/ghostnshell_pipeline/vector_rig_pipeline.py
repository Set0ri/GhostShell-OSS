"""
GhostNShell 2.0 Pipeline SDK — Procedural Hierarchical Vector Rig Compiler (`vector_rig_pipeline.py`).

Compiles 2D skeletal bone trees (root -> torso -> head / arm_l / arm_r / leg_l / leg_r),
evaluates forward kinematics across cyclic gait phases, and rasterizes crisp RGBA frames
plus portable JSON skeletal rig definitions.
"""

from __future__ import annotations

import json
import math
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

from .formats import ActionVisualHook, FrameBuffer, write_png
from .gif_pipeline import GifPipeline
from .strip_1xn_pipeline import Strip1xNPipeline


@dataclass
class BoneSpec:
    name: str
    parent: Optional[str]
    length: float
    base_angle_deg: float
    thickness: float
    color: Tuple[int, int, int, int]
    offset_along_parent: float = 1.0  # 0.0 = parent origin, 1.0 = parent tip


@dataclass
class SolvedJoint:
    name: str
    start_x: float
    start_y: float
    end_x: float
    end_y: float
    world_angle_deg: float
    thickness: float
    color: Tuple[int, int, int, int]


@dataclass
class VectorRigDefinition:
    rig_id: str
    canvas_size: int = 128
    ground_anchor_y: int = 118
    primary_rgba: Tuple[int, int, int, int] = (124, 58, 237, 255)
    accent_rgba: Tuple[int, int, int, int] = (196, 181, 253, 255)
    visor_rgba: Tuple[int, int, int, int] = (56, 189, 248, 255)
    bones: List[BoneSpec] = field(default_factory=list)

    @classmethod
    def default_humanoid(
        cls,
        rig_id: str = "vector_sentinel",
        canvas_size: int = 128,
        primary_rgba: Tuple[int, int, int, int] = (99, 102, 241, 255),
        accent_rgba: Tuple[int, int, int, int] = (165, 180, 252, 255),
        visor_rgba: Tuple[int, int, int, int] = (56, 189, 248, 255),
    ) -> "VectorRigDefinition":
        if rig_id == "cosmic_singularity":
            primary_rgba = (139, 92, 246, 255)
            accent_rgba = (244, 114, 182, 255)
            visor_rgba = (250, 204, 21, 255)
        elif rig_id == "custom_holo_core":
            primary_rgba = (14, 165, 233, 255)
            accent_rgba = (45, 212, 191, 255)
            visor_rgba = (224, 242, 254, 255)
        elif rig_id in ("vector_knight", "knight"):
            primary_rgba = (148, 163, 184, 255)
            accent_rgba = (226, 232, 240, 255)
            visor_rgba = (244, 63, 94, 255)
        s = canvas_size / 128.0
        anchor_y = Strip1xNPipeline.default_anchor_y(canvas_size)
        bones = [
            BoneSpec("leg_l", None, 22.0 * s, 90.0, 4.5 * s, (71, 85, 105, 255)),
            BoneSpec("torso", None, 28.0 * s, -90.0, 9.0 * s, primary_rgba),
            BoneSpec("arm_l", "torso", 20.0 * s, 165.0, 4.0 * s, accent_rgba, offset_along_parent=0.82),
            BoneSpec("head", "torso", 16.0 * s, 0.0, 13.0 * s, accent_rgba, offset_along_parent=1.0),
            BoneSpec("leg_r", None, 22.0 * s, 90.0, 4.5 * s, primary_rgba),
            BoneSpec("arm_r", "torso", 20.0 * s, 195.0, 4.0 * s, primary_rgba, offset_along_parent=0.82),
        ]
        return cls(
            rig_id=rig_id,
            canvas_size=canvas_size,
            ground_anchor_y=anchor_y,
            primary_rgba=primary_rgba,
            accent_rgba=accent_rgba,
            visor_rgba=visor_rgba,
            bones=bones,
        )


class VectorRigPipeline:
    """Hierarchical forward-kinematics solver and procedural vector rig compiler."""

    @staticmethod
    def solve_fk(
        rig: VectorRigDefinition,
        root_x: float,
        pelvis_y: float,
        angle_deltas_deg: Dict[str, float],
    ) -> Dict[str, SolvedJoint]:
        solved: Dict[str, SolvedJoint] = {}
        for bone in rig.bones:
            delta = angle_deltas_deg.get(bone.name, 0.0)
            if bone.parent is None:
                sx, sy = root_x, pelvis_y
                world_ang = bone.base_angle_deg + delta
            else:
                p = solved[bone.parent]
                t = bone.offset_along_parent
                sx = p.start_x + (p.end_x - p.start_x) * t
                sy = p.start_y + (p.end_y - p.start_y) * t
                world_ang = p.world_angle_deg + bone.base_angle_deg + delta

            rad = math.radians(world_ang)
            ex = sx + math.cos(rad) * bone.length
            ey = sy + math.sin(rad) * bone.length
            solved[bone.name] = SolvedJoint(
                name=bone.name,
                start_x=sx,
                start_y=sy,
                end_x=ex,
                end_y=ey,
                world_angle_deg=world_ang,
                thickness=bone.thickness,
                color=bone.color,
            )
        return solved

    @classmethod
    def render_walk_cycle(
        cls,
        rig: Optional[VectorRigDefinition] = None,
        frame_count: int = 8,
        delay_ms: int = 80,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[List[FrameBuffer], Dict[str, object]]:
        if frame_count <= 0:
            raise ValueError("frame_count must be >= 1")
        rig_def = rig or VectorRigDefinition.default_humanoid()
        sz = rig_def.canvas_size
        s = sz / 128.0
        frames: List[FrameBuffer] = []
        keyframes_meta: List[Dict[str, object]] = []

        for idx in range(frame_count):
            phase = (2.0 * math.pi * idx) / frame_count
            swing = math.sin(phase) * 26.0
            bob = abs(math.cos(phase)) * 2.5 * s
            pelvis_y = (rig_def.ground_anchor_y - 22.0 * s) - bob
            root_x = sz * 0.5

            deltas = {
                "torso": math.sin(phase) * 3.0,
                "head": -math.sin(phase) * 2.0,
                "leg_l": swing,
                "leg_r": -swing,
                "arm_l": -swing * 0.85,
                "arm_r": swing * 0.85,
            }
            solved = cls.solve_fk(rig_def, root_x, pelvis_y, deltas)
            fb = FrameBuffer.blank(width=sz, height=sz, delay_ms=delay_ms, anchor_x=sz // 2, anchor_y=rig_def.ground_anchor_y)

            draw_order = ["leg_l", "arm_l", "torso", "leg_r", "head", "arm_r"]
            for bname in draw_order:
                j = solved.get(bname)
                if j is None:
                    continue
                if bname == "head":
                    cx = (j.start_x + j.end_x) * 0.5
                    cy = (j.start_y + j.end_y) * 0.5
                    fb.fill_circle(cx, cy, j.thickness, j.color)
                    # Luminous visor eye-band
                    fb.fill_ellipse(cx + 3.0 * s, cy - 1.0 * s, 6.5 * s, 2.8 * s, rig_def.visor_rgba)
                    if rig_def.rig_id in ("cosmic_singularity", "custom_holo_core"):
                        orb_x = cx + math.cos(phase) * 18.0 * s
                        orb_y = cy - 10.0 * s + math.sin(phase) * 4.0 * s
                        fb.fill_circle(orb_x, orb_y, 3.0 * s, rig_def.visor_rgba)
                else:
                    fb.draw_capsule(j.start_x, j.start_y, j.end_x, j.end_y, j.thickness, j.color)

            # Anchor ground contact point so baseline locks cleanly
            lowest = fb.bottom_baseline_y()
            if lowest is not None and lowest != rig_def.ground_anchor_y:
                shifted = FrameBuffer.blank(width=sz, height=sz, delay_ms=delay_ms, anchor_x=sz // 2, anchor_y=rig_def.ground_anchor_y)
                shifted.blit(fb, 0, rig_def.ground_anchor_y - lowest)
                fb = shifted

            frames.append(fb)
            keyframes_meta.append(
                {
                    "frame_index": idx,
                    "phase_rad": round(phase, 4),
                    "joints": {
                        k: {
                            "start": [round(v.start_x, 2), round(v.start_y, 2)],
                            "end": [round(v.end_x, 2), round(v.end_y, 2)],
                            "angle_deg": round(v.world_angle_deg, 2),
                        }
                        for k, v in solved.items()
                    },
                }
            )

        hook = ActionVisualHook.coerce(visual_hook, default_action_id=rig_def.rig_id)
        rig_manifest: Dict[str, object] = {
            "format": "VECTOR_RIG",
            "rig_id": rig_def.rig_id,
            "canvas_size": sz,
            "visor_rgba": list(rig_def.visor_rgba),
            "ground_anchor_y": rig_def.ground_anchor_y,
            "frame_count": frame_count,
            "delay_ms": delay_ms,
            "bones": [
                {
                    "name": b.name,
                    "parent": b.parent,
                    "length": b.length,
                    "base_angle_deg": b.base_angle_deg,
                    "thickness": b.thickness,
                    "color_rgba": list(b.color),
                }
                for b in rig_def.bones
            ],
            "keyframes": keyframes_meta,
        }
        if hook is not None:
            rig_manifest["visual_hook"] = hook.to_dict()
        return frames, rig_manifest

    @classmethod
    def compile_to_dir(
        cls,
        output_dir: Path | str,
        rig_id: str = "vector_sentinel",
        frame_count: int = 8,
        canvas_size: int = 128,
        emit_companion_gifs: bool = False,
        visual_hook: Optional[Union[ActionVisualHook, Dict[str, Any], str]] = None,
    ) -> Tuple[Path, Path, Dict[str, object]]:
        out_dir = Path(output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        rig_def = VectorRigDefinition.default_humanoid(rig_id=rig_id, canvas_size=canvas_size)
        hook = ActionVisualHook.coerce(visual_hook, default_action_id=rig_id) or ActionVisualHook(
            action_id=rig_id,
            aura_state="Supercharged" if rig_id == "cosmic_singularity" else "Charged",
            spring_impulse=0.22 if rig_id == "cosmic_singularity" else 0.16,
            contact_shadow_scale=0.85 if rig_id == "cosmic_singularity" else 1.0,
            emit_particles=rig_id == "cosmic_singularity",
            shader_preset="orbital_holo" if rig_id in ("cosmic_singularity", "custom_holo_core") else None,
        )
        frames, rig_manifest = cls.render_walk_cycle(rig=rig_def, frame_count=frame_count, visual_hook=hook)
        strip_path, _ = Strip1xNPipeline.save_strip(frames, out_dir / f"{rig_id}_rig_strip.png", visual_hook=hook)
        if emit_companion_gifs:
            GifPipeline.save(frames, out_dir / "walk.gif", loop_count=0, visual_hook=hook)
            GifPipeline.save(frames[: max(2, frame_count // 2)], out_dir / "idle.gif", loop_count=0)
            write_png(frames[0], out_dir / "preview.png")
        json_path = out_dir / f"{rig_id}_rig.json"
        rig_manifest["strip_file"] = strip_path.name
        json_path.write_text(json.dumps(rig_manifest, indent=2), encoding="utf-8")
        return strip_path, json_path, rig_manifest
