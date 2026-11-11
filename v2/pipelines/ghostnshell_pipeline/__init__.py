"""
GhostNShell 2.0 Standalone Animation Creation Pipeline SDK (`ghostnshell_pipeline`).

Consolidates all 5 animation formats (GIF, 1xN Strip, 24fps Cel, 6x6 Atlas, Vector Rig),
JSON-extensible `ActionVisualHook` metadata, reusable generic action prop recipes (`eat_popcorn`),
quality validation, and 47-shell dual-directory catalog asset resolution using pure Python stdlib.
"""

from .action_recipe_composer import ActionRecipeComposer
from .atlas_6x6_pipeline import Atlas6x6Pipeline
from .catalog_assets import (
    CANONICAL_44_SHELL_IDS,
    CANONICAL_47_SHELL_IDS,
    CANONICAL_50_SHELL_IDS,
    CatalogAssetResolver,
    ResolvedShellAssets,
)
from .cel_24fps_pipeline import Cel24FpsPipeline
from .formats import (
    ActionVisualHook,
    FrameBuffer,
    decode_gif,
    decode_png_rgba,
    dither_gif_delays_cs,
    encode_gif89a,
    encode_png_rgba,
    read_gif,
    read_png,
    write_gif,
    write_png,
)
from .gif_pipeline import GifInspection, GifPipeline
from .quality_arbiter import QualityArbiter, QualityReport
from .strip_1xn_pipeline import Strip1xNPipeline
from .vector_rig_pipeline import BoneSpec, SolvedJoint, VectorRigDefinition, VectorRigPipeline

__all__ = [
    "ActionRecipeComposer",
    "ActionVisualHook",
    "Atlas6x6Pipeline",
    "BoneSpec",
    "CANONICAL_44_SHELL_IDS",
    "CANONICAL_47_SHELL_IDS",
    "CANONICAL_50_SHELL_IDS",
    "CatalogAssetResolver",
    "Cel24FpsPipeline",
    "FrameBuffer",
    "GifInspection",
    "GifPipeline",
    "QualityArbiter",
    "QualityReport",
    "ResolvedShellAssets",
    "SolvedJoint",
    "Strip1xNPipeline",
    "VectorRigDefinition",
    "VectorRigPipeline",
    "decode_gif",
    "decode_png_rgba",
    "dither_gif_delays_cs",
    "encode_gif89a",
    "encode_png_rgba",
    "read_gif",
    "read_png",
    "write_gif",
    "write_png",
]
