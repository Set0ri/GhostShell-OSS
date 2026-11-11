"""
Version A — `pure_cel` (`as_is`) Renderer (`rendering/pure_cel.py`).

Strict Mathematical & Static AST Contract (`Spec v3.2` Section 4.2):
- ZERO spatial warps, ZERO B-splines, ZERO per-frame offset vectors.
- Passes the canonical `768x768` staged frames through verbatim and downsamples via
  premultiplied `LANCZOS` to each requested resolution in `resolution_ladder`.
- Enforced by an automated `ast` lint test in `tests/test_universal_pipeline.py`.
"""

from __future__ import annotations

from typing import Dict, Sequence, Tuple

from PIL import Image

from .staging import StagedSequence768, downsample_premultiplied_lanczos


def render_pure_cel_set(
    staged: StagedSequence768,
    resolution_ladder: Sequence[int] = (128, 256, 768),
) -> Dict[int, Tuple[Image.Image, ...]]:
    """Renders Set A (`pure_cel` / `as_is`) across `resolution_ladder` with zero secondary motion."""
    outputs: Dict[int, Tuple[Image.Image, ...]] = {}
    for res in resolution_ladder:
        px = int(res)
        if px == 768:
            outputs[px] = tuple(fr.copy() for fr in staged.frames_768)
        else:
            outputs[px] = tuple(downsample_premultiplied_lanczos(fr, px) for fr in staged.frames_768)
    return outputs
