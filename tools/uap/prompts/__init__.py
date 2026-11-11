"""Model-agnostic 42-prompt catalog, `PromptIR` compiler, neutral-gray pose guides, and `1024x1024` Control Board."""

from __future__ import annotations

from .beat_library import ARCHETYPE_THEME_HOOKS, PROMPT_CATALOG_42, PromptTemplateEntry, get_prompt_template
from .compiler import build_prompt_ir_for_action, compile_prompt_ir
from .control_board import ControlBoardArtifacts, build_reference_control_board, build_turnaround_quad
from .pose_guides import render_f0_bookend_panel, render_mannequin_grid_panel

__all__ = [
    "ARCHETYPE_THEME_HOOKS",
    "ControlBoardArtifacts",
    "PROMPT_CATALOG_42",
    "PromptTemplateEntry",
    "build_prompt_ir_for_action",
    "build_reference_control_board",
    "build_turnaround_quad",
    "compile_prompt_ir",
    "get_prompt_template",
    "render_f0_bookend_panel",
    "render_mannequin_grid_panel",
]
