#!/usr/bin/env python3
"""
GhostNShell 2.0 Pipeline SDK — Unified CLI Entrypoint (`cli.py`).

Invoked by Progressive Character Studio, automated asset builds, and E2E tests.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import List, Optional

if __package__ in (None, ""):
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    from ghostnshell_pipeline.action_recipe_composer import ActionRecipeComposer
    from ghostnshell_pipeline.atlas_6x6_pipeline import Atlas6x6Pipeline
    from ghostnshell_pipeline.catalog_assets import CatalogAssetResolver
    from ghostnshell_pipeline.cel_24fps_pipeline import Cel24FpsPipeline
    from ghostnshell_pipeline.formats import ActionVisualHook, FrameBuffer, read_png
    from ghostnshell_pipeline.gif_pipeline import GifPipeline
    from ghostnshell_pipeline.quality_arbiter import QualityArbiter
    from ghostnshell_pipeline.strip_1xn_pipeline import Strip1xNPipeline
    from ghostnshell_pipeline.vector_rig_pipeline import VectorRigDefinition, VectorRigPipeline
else:
    from .action_recipe_composer import ActionRecipeComposer
    from .atlas_6x6_pipeline import Atlas6x6Pipeline
    from .catalog_assets import CatalogAssetResolver
    from .cel_24fps_pipeline import Cel24FpsPipeline
    from .formats import ActionVisualHook, FrameBuffer, read_png
    from .gif_pipeline import GifPipeline
    from .quality_arbiter import QualityArbiter
    from .strip_1xn_pipeline import Strip1xNPipeline
    from .vector_rig_pipeline import VectorRigDefinition, VectorRigPipeline


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="ghostnshell-pipeline",
        description="GhostNShell 2.0 Standalone Animation Creation Pipeline SDK",
    )
    sub = parser.add_subparsers(dest="command", required=True)

    p_rec = sub.add_parser("build-recipe", help="Generate a reusable generic action recipe bundle")
    p_rec.add_argument("--recipe-id", default="eat_popcorn")
    p_rec.add_argument("--name", default=None)
    p_rec.add_argument("--description", default=None)
    p_rec.add_argument("--frames", type=int, default=12)
    p_rec.add_argument("--cell-size", type=int, default=128)
    p_rec.add_argument("--delay-ms", type=int, default=80)
    p_rec.add_argument("--visual-hook-json", default=None)
    p_rec.add_argument("--output-dir", required=True)

    p_cat = sub.add_parser("resolve-catalog", help="Resolve all 50 canonical shells to sprite assets")
    p_cat.add_argument("--characters-root", default=None)

    p_rig = sub.add_parser("build-rig", help="Compile a procedural hierarchical vector rig")
    p_rig.add_argument("--rig-id", default="vector_sentinel")
    p_rig.add_argument("--frames", type=int, default=8)
    p_rig.add_argument("--cell-size", type=int, default=128)
    p_rig.add_argument("--emit-gifs", action="store_true")
    p_rig.add_argument("--visual-hook-json", default=None)
    p_rig.add_argument("--output-dir", required=True)

    def _normalize_pipeline_name(raw: str) -> str:
        key = str(raw or "").strip().upper().replace("-", "_")
        aliases = {
            "GIF": "GIF",
            "STRIP_1XN": "STRIP_1XN",
            "STRIP1XN": "STRIP_1XN",
            "CEL_24FPS": "CEL_24FPS",
            "CEL24FPS": "CEL_24FPS",
            "ATLAS_6X6": "ATLAS_6X6",
            "ATLAS6X6": "ATLAS_6X6",
            "VECTOR_RIG": "VECTOR_RIG",
            "VECTORRIG": "VECTOR_RIG",
        }
        return aliases.get(key, key)

    p_stu = sub.add_parser("studio-compile", help="Compile a Character Studio pipeline output")
    p_stu.add_argument("--character-id", required=True)
    p_stu.add_argument(
        "--pipeline",
        default="STRIP_1XN",
        type=_normalize_pipeline_name,
        choices=["GIF", "STRIP_1XN", "CEL_24FPS", "ATLAS_6X6", "VECTOR_RIG"],
    )
    p_stu.add_argument("--recipe", default="eat_popcorn")
    p_stu.add_argument("--input-file", default=None, help="Optional uploaded PNG strip or GIF to slice")
    p_stu.add_argument("--input-frames", type=int, default=0, help="Frame count when slicing uploaded PNG strip")
    p_stu.add_argument("--visual-hook-json", default=None)
    p_stu.add_argument("--output-dir", required=True)

    p_aud = sub.add_parser("audit", help="Run QualityArbiter on a GIF or 1xN PNG strip")
    p_aud.add_argument("--input", required=True)
    p_aud.add_argument("--frames", type=int, default=1)

    return parser


def _run_command(args: argparse.Namespace) -> int:
    if args.command == "build-recipe":
        manifest = ActionRecipeComposer.export_recipe_bundle(
            recipe_id=args.recipe_id,
            output_dir=args.output_dir,
            name=args.name,
            description=args.description,
            frame_count=args.frames,
            cell_size=args.cell_size,
            delay_ms=args.delay_ms,
            visual_hook=args.visual_hook_json,
        )
        print(json.dumps(manifest))
        return 0

    if args.command == "resolve-catalog":
        resolver = CatalogAssetResolver(args.characters_root)
        summary = resolver.verify_all_47_present()
        summary["shells"] = {k: v.to_dict() for k, v in resolver.resolve_all_47().items()}
        print(json.dumps(summary))
        return 0

    if args.command == "build-rig":
        strip_p, json_p, manifest = VectorRigPipeline.compile_to_dir(
            output_dir=args.output_dir,
            rig_id=args.rig_id,
            frame_count=args.frames,
            canvas_size=args.cell_size,
            emit_companion_gifs=bool(args.emit_gifs),
            visual_hook=args.visual_hook_json,
        )
        print(
            json.dumps(
                {
                    "strip_path": str(strip_p),
                    "manifest_path": str(json_p),
                    "frame_count": manifest["frame_count"],
                    "visual_hook": manifest.get("visual_hook"),
                }
            )
        )
        return 0

    if args.command == "studio-compile":
        from ghostnshell_pipeline.formats import write_png as _write_png

        out_dir = Path(args.output_dir)
        out_dir.mkdir(parents=True, exist_ok=True)
        hook = ActionVisualHook.coerce(args.visual_hook_json, default_action_id=args.character_id)
        uploaded_source = False

        if args.input_file is not None and str(args.input_file).strip() != "":
            inp_path = Path(args.input_file)
            if not inp_path.is_file():
                sys.stderr.write(json.dumps({"error": f"Input file not found: {inp_path}"}) + "\n")
                return 1
            uploaded_source = True
            if inp_path.suffix.lower() == ".gif":
                base_frames, _ = GifPipeline.load(inp_path)
            else:
                raw_png = read_png(inp_path)
                inferred_count = args.input_frames
                if inferred_count <= 0:
                    inferred_count = max(1, raw_png.width // max(1, raw_png.height))
                    if raw_png.width % inferred_count != 0:
                        inferred_count = 1
                base_frames = Strip1xNPipeline.slice_strip(raw_png, frame_count=inferred_count)
            if not base_frames:
                raise ValueError(f"Uploaded asset decoded 0 frames: {inp_path}")
        else:
            rig_def = VectorRigDefinition.default_humanoid(rig_id=args.character_id, canvas_size=128)
            base_frames, _ = VectorRigPipeline.render_walk_cycle(
                rig=rig_def,
                frame_count=24 if args.pipeline == "CEL_24FPS" else 12,
                visual_hook=hook,
            )

        if args.recipe and args.recipe.lower() != "none":
            cell_sz = max(32, min(256, base_frames[0].height))
            prop = ActionRecipeComposer.synthesize_generic_prop_frames(
                args.recipe, frame_count=len(base_frames), cell_size=cell_sz
            )
            base_frames = ActionRecipeComposer.compose_recipe_on_shell(base_frames, prop, offset_x=22)
            if hook is None:
                hook = ActionRecipeComposer.default_visual_hook(args.recipe)

        if hook is None:
            hook = ActionVisualHook(action_id=args.character_id, aura_state="Glow")

        quality = QualityArbiter.evaluate(base_frames)
        result: dict[str, object] = {
            "character_id": args.character_id,
            "pipeline": args.pipeline,
            "injected_recipe": args.recipe,
            "uploaded_source": uploaded_source,
            "uploaded_source_used": uploaded_source,
            "frame_count": len(base_frames),
            "visual_hook": hook.to_dict(),
            "quality": quality.to_dict(),
        }

        if args.pipeline == "GIF":
            p = GifPipeline.save(base_frames, out_dir / f"{args.character_id}.gif", visual_hook=hook)
            result["artifact"] = str(p)
            result["manifest"] = GifPipeline.inspect_dict(p)
        elif args.pipeline == "STRIP_1XN":
            p, meta = Strip1xNPipeline.save_strip(
                base_frames, out_dir / f"{args.character_id}_strip.png", visual_hook=hook
            )
            result["artifact"] = str(p)
            result["manifest"] = meta
        elif args.pipeline == "CEL_24FPS":
            sp, gp, meta = Cel24FpsPipeline.pack(
                base_frames, out_dir, stem=args.character_id, visual_hook=hook
            )
            result["artifact"] = str(sp)
            result["gif_artifact"] = str(gp)
            result["manifest"] = meta
        elif args.pipeline == "ATLAS_6X6":
            capped = base_frames[: Atlas6x6Pipeline.MAX_FRAMES]
            ap, jp, meta = Atlas6x6Pipeline.save_atlas_bundle(
                capped, out_dir, stem=args.character_id, visual_hook=hook
            )
            result["artifact"] = str(ap)
            result["uv_manifest"] = str(jp)
            result["manifest"] = meta
        elif args.pipeline == "VECTOR_RIG":
            sp, jp, meta = VectorRigPipeline.compile_to_dir(
                out_dir,
                rig_id=args.character_id,
                frame_count=max(2, len(base_frames)),
                emit_companion_gifs=not uploaded_source,
                visual_hook=hook,
            )
            result["artifact"] = str(sp)
            result["rig_manifest"] = str(jp)
            result["manifest"] = meta

        # Always emit playable walk.gif, idle.gif, and preview.png so newly compiled Studio
        # shells render immediately in Desktop Wardrobe & Floating Overlay.
        walk_frames = (
            Cel24FpsPipeline.normalize_24fps_gif_timings(base_frames)
            if args.pipeline == "CEL_24FPS"
            else base_frames
        )
        walk_gif_path = out_dir / "walk.gif"
        if not walk_gif_path.is_file():
            GifPipeline.save(walk_frames, walk_gif_path, loop_count=0, visual_hook=hook)
        idle_gif_path = out_dir / "idle.gif"
        if not idle_gif_path.is_file():
            idle_slice = walk_frames[: max(1, min(len(walk_frames), max(2, len(walk_frames) // 2)))]
            GifPipeline.save(idle_slice, idle_gif_path, loop_count=0, visual_hook=hook)
        preview_png_path = out_dir / "preview.png"
        if not preview_png_path.is_file():
            _write_png(base_frames[0], preview_png_path)

        print(json.dumps(result))
        return 0

    if args.command == "audit":
        inp = Path(args.input)
        frames: List[FrameBuffer]
        if inp.suffix.lower() == ".gif":
            frames, _ = GifPipeline.load(inp)
        else:
            raw_img = read_png(inp)
            frames = Strip1xNPipeline.slice_strip(raw_img, frame_count=max(1, args.frames))
        report = QualityArbiter.evaluate(frames)
        print(json.dumps(report.to_dict()))
        return 0 if report.passed else 2

    return 1


def main(argv: Optional[List[str]] = None) -> int:
    import struct as _struct
    import zlib as _zlib

    parser = build_parser()
    args = parser.parse_args(argv)
    try:
        return _run_command(args)
    except (ValueError, TypeError, _zlib.error, _struct.error, OSError, json.JSONDecodeError) as exc:
        sys.stderr.write(json.dumps({"error": str(exc), "command": args.command}) + "\n")
        return 1


if __name__ == "__main__":
    sys.exit(main())
