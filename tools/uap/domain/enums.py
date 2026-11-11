"""Strongly typed domain enumerations for `universal_animation_pipeline` (`Spec v3.2`)."""

from __future__ import annotations

from enum import Enum


class RenderVariant(str, Enum):
    """Dual first-class animation variants required by Spec v3.2."""

    PURE_CEL = "pure_cel"            # Alias: `as_is` — AST-enforced zero-warp, zero-offset cel playback
    SUBTLE_MOTION = "subtle_motion"  # Alias: `with_motion` — Rigid-head-protected B-spline + lagged secondary


class GateId(str, Enum):
    """Four mandatory quality & human sign-off gates."""

    G1_BASELINE = "G1"       # Baseline character + orthographic turnaround + ForegroundColorPrior lock
    G2_CANARY = "G2"         # First-GIF canary (`idle` + `walk`) dual-set check + <3s hot-reload tuning
    G3_SHEET_QA = "G3"       # Automated deterministic per-sheet QA + bounded repair ladder
    G4_RELEASE_SYNC = "G4"   # Full-roster showcase viewer + backed-up atomic flat sync


class AnchorX(str, Enum):
    """Horizontal registration anchor modes on canonical 768x768 stage."""

    BOOTS = "boots"   # Midpoint of planted footwear soles
    TORSO = "torso"   # Median x of anatomical pelvis/ribcage (excludes long hair/steam)
    BBOX = "bbox"     # Bounding-box horizontal midpoint


class AnchorY(str, Enum):
    """Vertical registration anchor modes on canonical 768x768 stage."""

    FLOOR = "floor"              # Planted contact baseline y = 688
    SIT_CROWN = "sit_crown"      # Seated crown/hip lock y = 160 so dangling legs swing freely
    TOP = "top"                  # Top grip / collar pinch y = 80 (`ceiling`, `dragged`)
    CELL_GRID_Y = "cell_grid_y"  # Preserves true drawn airborne elevation relative to cell floor (`run`, `jump`)
    CENTER = "center"            # Centered y = 384 (`fall`)


class ScaleMode(str, Enum):
    """Per-sheet scale normalization modes."""

    UNIFORM_SHEET = "uniform_sheet"                      # Single action-wide scale preserving true form/flight ratios
    BOOKEND_ROW_NORMALIZED = "bookend_row_normalized"    # Normalizes minor Row-1 vs Row-2 AI height drift via torso-to-crown


class SlicerMode(str, Enum):
    """Sprite-sheet cell segmentation strategies."""

    AUTO_SEAM = "auto_seam"                # Occupancy check -> zero-alpha valley or foreground-penalized DP vertical seam
    VALLEY_MANDATORY = "valley_mandatory"  # Mandatory zero-alpha gutter projection for wide prone poses (`sleep`, `crawl`)
    NOMINAL_GRID = "nominal_grid"          # Exact integer cell boundaries


class GridPreset(str, Enum):
    """Council-audited cell-aspect presets eliminating narrow 3:5 clipping and fake 1:1 prone cells."""

    G1_MASTER = "G1_MASTER"          # 1x1 @ 1:1  (1024x1024 -> 1024x1024 single figure)
    G6_UPRIGHT = "G6_UPRIGHT"        # 6x2 @ 16:9 (3072x1728 -> 512x864 portrait cells)
    G4_SQUARE = "G4_SQUARE"          # 4x3 @ 4:3  (2048x1536 -> 512x512 square cells for reach/UI/props)
    G4_WIDE_PRONE = "G4_WIDE_PRONE"  # 4x3 @ 16:9 (3072x1728 -> 768x576 4:3 wide horizontal prone cells)


class LoopMode(str, Enum):
    """Temporal loop closure contracts (`C12 = phase 11/12`, never `C12 == C1`)."""

    CYCLIC = "cyclic"                              # Continuous cyclic phase (`walk`, `run`, `sleep`, `orbit`, `groove`)
    ACTION_RETURN = "action_return"                # Bookended excursion settling into penultimate pre-idle at C12
    ONE_SHOT_TRANSITION = "one_shot_transition"    # Non-looping state handoff (`landing -> idle.C1`)


class FacingDirection(str, Enum):
    """Canonical sprite facing directions."""

    RIGHT = "right"
    LEFT = "left"
    FRONT = "front"
    BACK = "back"


class ActionFamily(str, Enum):
    """Catalog family grouping across the 42-prompt suite."""

    BOOTSTRAP = "bootstrap"            # Part 0: P0.1..P0.5 (5 masters)
    CORE_COMPANION = "core_companion"  # Part I: 01..18 (18 core locomotion, physics & expressive)
    DESKTOP_SHELL = "desktop_shell"    # Part II: 19..30 (+12 practical desktop shell/body agent states)
    SIGNATURE_SAKUGA = "signature"     # Part III: 31..37 (+7 creative breathtaking thematic masterpieces)


class ShellOverlayMode(str, Enum):
    """Controls whether Desktop Shell actions (`19..30`) include opaque cel holo-UI accents or pure pantomime."""

    SHELL = "shell"  # Includes chroma-safe opaque `{SHELL_HOLO_ACCENT}` cel panels/sparks
    BODY = "body"    # Pure physical pantomime without floating UI


class MotionArchetype(str, Enum):
    """Rigid-head-protected subtle motion physics archetypes."""

    NONE = "none"
    CHEST_BREATH = "chest_breath"
    CYCLIC_STRIDE = "cyclic_stride"
    ATHLETIC_SPRINT = "athletic_sprint"
    BURST_LEAN = "burst_lean"
    SEATED_PENDULUM = "seated_pendulum"
    PRONE_BREATH = "prone_breath"
    VERTICAL_ARC = "vertical_arc"
    AIRBORNE_FLUTTER = "airborne_flutter"
    IMPACT_SETTLE = "impact_settle"
    VERTICAL_CLIMB = "vertical_climb"
    TOP_PENDULUM = "top_pendulum"
    EDGE_LEAN = "edge_lean"
    CELEBRATORY_BOUNCE = "celebratory_bounce"
    SHY_SWAY = "shy_sway"
    HIP_SWAY_CHARM = "hip_sway_charm"
    PONDER_SWAY = "ponder_sway"
    ALERT_PERK = "alert_perk"
    STARTLE_RECOVER = "startle_recover"
    AURA_PULSE = "aura_pulse"
    WIND_BILLOW = "wind_billow"


class ModelDialect(str, Enum):
    """Vendor-neutral prompt compiler target dialects."""

    GEMINI = "gemini"
    FLUX = "flux"
    OPENAI = "openai"
    COMFY = "comfy"
