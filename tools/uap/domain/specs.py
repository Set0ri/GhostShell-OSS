"""Frozen declarative specifications (`CharacterPackSpec`, `FormSpec`, `ActionSpec`, `MotionSpec`) + validator."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Mapping, Optional, Sequence, Tuple

from .enums import (
    ActionFamily,
    AnchorX,
    AnchorY,
    FacingDirection,
    GridPreset,
    LoopMode,
    MotionArchetype,
    RenderVariant,
    ScaleMode,
    ShellOverlayMode,
    SlicerMode,
)
from .errors import SpecValidationError
from .ir import CanonicalHashMixin

try:
    import yaml as _yaml  # type: ignore
except Exception:  # pragma: no cover
    _yaml = None


GRID_PRESET_DEFAULTS: Dict[GridPreset, Tuple[int, int, str, int, int]] = {
    GridPreset.G1_MASTER: (1, 1, "1:1", 1024, 1024),
    GridPreset.G6_UPRIGHT: (6, 2, "16:9", 3072, 1728),
    GridPreset.G4_SQUARE: (4, 3, "4:3", 2048, 1536),
    GridPreset.G4_WIDE_PRONE: (4, 3, "16:9", 3072, 1728),
}


@dataclass(frozen=True)
class StyleLockSpec(CanonicalHashMixin):
    positive: Tuple[str, ...] = (
        "sleek modern glossy 2D anime cel-shaded character illustration",
        "crisp closed ink lineart, vibrant 2-tone cel shading, zero background gradients",
    )
    negative: Tuple[str, ...] = (
        "1px separator lines, cell borders, frame numbers, text glyphs, green spill, semi-transparent fog over #00FF00",
    )
    outline_hex: str = "#23191E"


@dataclass(frozen=True)
class ChromaKeyProfile(CanonicalHashMixin):
    key_rgb: Tuple[int, int, int] = (0, 255, 0)
    prior_clusters_k: int = 48
    border_lab_tol: float = 10.0
    interior_fg_mahal_max: float = 2.2
    transition_band_px: int = 3
    enable_warm_gold_despill: bool = True
    enable_enclosed_steam_bounce_fix: bool = True
    protected_semantic_classes: Tuple[str, ...] = ("eye_cyan", "hair", "skin", "costume", "gold_fx", "white_steam")


@dataclass(frozen=True)
class SecondaryZoneSpec(CanonicalHashMixin):
    zone_id: str
    region_hint: str
    axis: str = "xy"           # "x", "y", or "xy"
    max_px_256: float = 1.2    # Capped <= 0.40 * hero amplitude at runtime
    phase_lag_u: float = 0.16  # [0.10, 0.24] cycles
    y_band: Tuple[float, float] = (0.28, 0.88)


@dataclass(frozen=True)
class ThemeHookBindings(CanonicalHashMixin):
    character_identity: str
    asymmetry_cues: Tuple[str, ...]
    secondary_appendages: Tuple[str, ...]
    shell_holo_accent: str
    aura_palette: str
    thematic_prop: str
    target_form: str


@dataclass(frozen=True)
class FormSpec(CanonicalHashMixin):
    form_id: str
    title: str
    head_to_body_ratio: float = 3.4
    asymmetry_cues: Tuple[str, ...] = field(default_factory=tuple)
    secondary_appendages: Tuple[str, ...] = field(default_factory=tuple)
    secondary_zones: Tuple[SecondaryZoneSpec, ...] = field(default_factory=tuple)
    hero_master_path: Optional[str] = None
    front_ref_path: Optional[str] = None
    side_ref_path: Optional[str] = None
    back_ref_path: Optional[str] = None
    side_ref_faces: FacingDirection = FacingDirection.RIGHT


@dataclass(frozen=True)
class GridSpec(CanonicalHashMixin):
    preset: GridPreset = GridPreset.G6_UPRIGHT
    cols: int = 6
    rows: int = 2
    expected_frames: int = 12
    aspect: str = "16:9"
    target_width_px: int = 3072
    target_height_px: int = 1728
    min_gutter_pct: float = 0.16


@dataclass(frozen=True)
class AnchorSpec(CanonicalHashMixin):
    x: AnchorX = AnchorX.BOOTS
    y: AnchorY = AnchorY.FLOOR
    scale_mode: ScaleMode = ScaleMode.UNIFORM_SHEET


@dataclass(frozen=True)
class MotionSpec(CanonicalHashMixin):
    archetype: MotionArchetype = MotionArchetype.CHEST_BREATH
    hero_dy_256: float = 1.2       # Strictly <= 3.2 px cap at 256px
    hero_dx_256: float = 0.6       # Strictly <= 3.2 px cap at 256px
    head_nod_deg: float = 0.55     # Rigid neck-pivot micro-nod <= 0.85 deg
    active_frac: float = 0.72      # Enforces >= 25% exact-zero dead-time rest window ([0.65, 0.75])
    ground_locked_feet: bool = True

    def validate(self, action_name: str) -> None:
        if abs(self.hero_dy_256) > 3.2 or abs(self.hero_dx_256) > 3.2:
            raise SpecValidationError(
                f"Action '{action_name}' exceeds 3.2px subtle_motion cap at 256px.",
                details={"hero_dy_256": self.hero_dy_256, "hero_dx_256": self.hero_dx_256},
            )
        if abs(self.head_nod_deg) > 0.85:
            raise SpecValidationError(
                f"Action '{action_name}' exceeds 0.85 deg rigid head nod cap.",
                details={"head_nod_deg": self.head_nod_deg},
            )
        if not (0.50 <= self.active_frac <= 0.75):
            raise SpecValidationError(
                f"Action '{action_name}' active_frac={self.active_frac} must lie in [0.50, 0.75] (>=25% dead-time rest).",
                details={"active_frac": self.active_frac},
            )


@dataclass(frozen=True)
class ActionSpec(CanonicalHashMixin):
    action_name: str
    title: str
    prompt_catalog_id: str
    family: ActionFamily = ActionFamily.CORE_COMPANION
    form_id: str = "base"
    target_form_id: Optional[str] = None
    slot_b_view: str = "3-4"       # "3-4", "front", "side", "back", "turnaround_quad", "target_form"
    slot_c_guide: str = "mannequin"  # "mannequin" or "f0_bookend"
    grid: GridSpec = field(default_factory=GridSpec)
    slicer_mode: SlicerMode = SlicerMode.AUTO_SEAM
    anchors: AnchorSpec = field(default_factory=AnchorSpec)
    loop_mode: LoopMode = LoopMode.CYCLIC
    holds_24fps: Tuple[int, ...] = (2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2)
    motion_spec: MotionSpec = field(default_factory=MotionSpec)
    export_flip_x: bool = False
    existing_sheet_path: Optional[str] = None
    custom_beats: Tuple[str, ...] = field(default_factory=tuple)
    special_locks: Tuple[str, ...] = field(default_factory=tuple)

    def validate(self) -> None:
        if self.grid.expected_frames < 1 or self.grid.expected_frames > self.grid.cols * self.grid.rows:
            raise SpecValidationError(
                f"Action '{self.action_name}' expected_frames={self.grid.expected_frames} invalid for {self.grid.cols}x{self.grid.rows}."
            )
        if len(self.holds_24fps) != self.grid.expected_frames:
            raise SpecValidationError(
                f"Action '{self.action_name}' holds_24fps length ({len(self.holds_24fps)}) != expected_frames ({self.grid.expected_frames})."
            )
        if any(int(h) < 2 for h in self.holds_24fps):
            raise SpecValidationError(
                f"Action '{self.action_name}' contains <2-tick hold in holds_24fps={self.holds_24fps}; violates 24fps 'on twos' floor."
            )
        if (self.action_name in {"sleep", "crawl"} or self.grid.preset == GridPreset.G4_WIDE_PRONE) and (
            self.slicer_mode != SlicerMode.VALLEY_MANDATORY
        ):
            raise SpecValidationError(
                f"Prone action '{self.action_name}' MUST use slicer_mode='valley_mandatory' to prevent foot/hat seam clipping."
            )
        self.motion_spec.validate(self.action_name)


@dataclass(frozen=True)
class CharacterPackSpec(CanonicalHashMixin):
    schema_version: int
    slug: str
    display_name: str
    head_to_body_ratio: float
    canonical_facing: FacingDirection
    resolution_ladder: Tuple[int, ...]
    default_runtime_variant: RenderVariant
    shell_overlay_mode: ShellOverlayMode
    canary_actions: Tuple[str, ...]
    style_lock: StyleLockSpec
    chroma_profile: ChromaKeyProfile
    theme_hooks: ThemeHookBindings
    forms: Dict[str, FormSpec]
    actions: Dict[str, ActionSpec]

    def validate(self) -> None:
        if self.schema_version != 1:
            raise SpecValidationError(f"Unsupported schema_version={self.schema_version}; expected 1.")
        if not self.slug or "/" in self.slug or "\\" in self.slug:
            raise SpecValidationError(f"Invalid pack slug '{self.slug}'.")
        if 256 not in self.resolution_ladder or 768 not in self.resolution_ladder:
            raise SpecValidationError(
                f"resolution_ladder={self.resolution_ladder} must include canonical 256 and 768 stages."
            )
        if "base" not in self.forms:
            raise SpecValidationError("Pack must define at least a 'base' form.")
        for c_act in self.canary_actions:
            if c_act not in self.actions:
                raise SpecValidationError(f"Canary action '{c_act}' is not defined in actions.")
        for act in self.actions.values():
            if act.form_id not in self.forms:
                raise SpecValidationError(f"Action '{act.action_name}' references unknown form '{act.form_id}'.")
            act.validate()


def _parse_grid_spec(raw: Mapping[str, Any]) -> GridSpec:
    preset = GridPreset(raw.get("preset", GridPreset.G6_UPRIGHT.value))
    d_cols, d_rows, d_aspect, d_w, d_h = GRID_PRESET_DEFAULTS[preset]
    return GridSpec(
        preset=preset,
        cols=int(raw.get("cols", d_cols)),
        rows=int(raw.get("rows", d_rows)),
        expected_frames=int(raw.get("expected_frames", d_cols * d_rows)),
        aspect=str(raw.get("aspect", d_aspect)),
        target_width_px=int(raw.get("target_width_px", d_w)),
        target_height_px=int(raw.get("target_height_px", d_h)),
        min_gutter_pct=float(raw.get("min_gutter_pct", 0.16)),
    )


def load_pack_spec(path: Path) -> CharacterPackSpec:
    """Loads and strictly validates a YAML or JSON `CharacterPackSpec`."""
    if not path.exists():
        raise SpecValidationError(f"Pack spec file not found: {path}")
    text = path.read_text(encoding="utf-8")
    try:
        if path.suffix.lower() in {".yaml", ".yml"}:
            if _yaml is None:
                raise SpecValidationError("PyYAML is required to load .yaml pack specs.")
            raw = _yaml.safe_load(text)
        else:
            raw = json.loads(text)
    except SpecValidationError:
        raise
    except Exception as exc:
        raise SpecValidationError(f"Failed to parse pack spec {path}: {exc}") from exc

    if not isinstance(raw, Mapping):
        raise SpecValidationError(f"Pack spec root must be a mapping in {path}.")

    style_raw = raw.get("style_lock", {})
    style_lock = StyleLockSpec(
        positive=tuple(style_raw.get("positive", StyleLockSpec.positive)),
        negative=tuple(style_raw.get("negative", StyleLockSpec.negative)),
        outline_hex=str(style_raw.get("outline_hex", "#23191E")),
    )

    chroma_raw = raw.get("chroma_profile", {})
    key_rgb_seq = chroma_raw.get("key_rgb", [0, 255, 0])
    chroma_profile = ChromaKeyProfile(
        key_rgb=(int(key_rgb_seq[0]), int(key_rgb_seq[1]), int(key_rgb_seq[2])),
        prior_clusters_k=int(chroma_raw.get("prior_clusters_k", 48)),
        border_lab_tol=float(chroma_raw.get("border_lab_tol", 10.0)),
        interior_fg_mahal_max=float(chroma_raw.get("interior_fg_mahal_max", 2.2)),
        transition_band_px=int(chroma_raw.get("transition_band_px", 3)),
        enable_warm_gold_despill=bool(chroma_raw.get("enable_warm_gold_despill", True)),
        enable_enclosed_steam_bounce_fix=bool(chroma_raw.get("enable_enclosed_steam_bounce_fix", True)),
        protected_semantic_classes=tuple(
            chroma_raw.get(
                "protected_semantic_classes",
                ("eye_cyan", "hair", "skin", "costume", "gold_fx", "white_steam"),
            )
        ),
    )

    th_raw = raw.get("theme_hooks", {})
    theme_hooks = ThemeHookBindings(
        character_identity=str(th_raw.get("character_identity", raw.get("display_name", ""))),
        asymmetry_cues=tuple(th_raw.get("asymmetry_cues", ())),
        secondary_appendages=tuple(th_raw.get("secondary_appendages", ())),
        shell_holo_accent=str(th_raw.get("shell_holo_accent", "Electric sky-blue #38BDF8 opaque cel panels")),
        aura_palette=str(th_raw.get("aura_palette", "Sky-blue #38BDF8, rose #F472B6, starlight #F8FAFC")),
        thematic_prop=str(th_raw.get("thematic_prop", "Glowing starlight prism / studio mug")),
        target_form=str(th_raw.get("target_form", "Awakened Hero Form")),
    )

    forms: Dict[str, FormSpec] = {}
    for f_id, f_raw in (raw.get("forms") or {}).items():
        zones = tuple(
            SecondaryZoneSpec(
                zone_id=str(z["id"]),
                region_hint=str(z.get("region_hint", z["id"])),
                axis=str(z.get("axis", "xy")),
                max_px_256=float(z.get("max_px_256", 1.2)),
                phase_lag_u=float(z.get("phase_lag_u", 0.16)),
                y_band=(float(z.get("y_band", [0.28, 0.88])[0]), float(z.get("y_band", [0.28, 0.88])[1])),
            )
            for z in f_raw.get("secondary_zones", ())
        )
        forms[str(f_id)] = FormSpec(
            form_id=str(f_id),
            title=str(f_raw.get("title", f_id)),
            head_to_body_ratio=float(f_raw.get("head_to_body_ratio", raw.get("head_to_body_ratio", 3.4))),
            asymmetry_cues=tuple(f_raw.get("asymmetry_cues", theme_hooks.asymmetry_cues)),
            secondary_appendages=tuple(f_raw.get("secondary_appendages", theme_hooks.secondary_appendages)),
            secondary_zones=zones,
            hero_master_path=f_raw.get("hero_master_path"),
            front_ref_path=f_raw.get("front_ref_path"),
            side_ref_path=f_raw.get("side_ref_path"),
            back_ref_path=f_raw.get("back_ref_path"),
            side_ref_faces=FacingDirection(f_raw.get("side_ref_faces", "right")),
        )

    actions: Dict[str, ActionSpec] = {}
    for a_name, a_raw in (raw.get("actions") or {}).items():
        anc_raw = a_raw.get("anchors", {})
        mot_raw = a_raw.get("motion_spec", {})
        actions[str(a_name)] = ActionSpec(
            action_name=str(a_name),
            title=str(a_raw.get("title", a_name)),
            prompt_catalog_id=str(a_raw.get("prompt_catalog_id", a_name)),
            family=ActionFamily(a_raw.get("family", ActionFamily.CORE_COMPANION.value)),
            form_id=str(a_raw.get("form", "base")),
            target_form_id=a_raw.get("target_form"),
            slot_b_view=str(a_raw.get("slot_b_view", "3-4")),
            slot_c_guide=str(a_raw.get("slot_c_guide", "mannequin")),
            grid=_parse_grid_spec(a_raw.get("grid", {})),
            slicer_mode=SlicerMode(a_raw.get("slicer_mode", SlicerMode.AUTO_SEAM.value)),
            anchors=AnchorSpec(
                x=AnchorX(anc_raw.get("x", AnchorX.BOOTS.value)),
                y=AnchorY(anc_raw.get("y", AnchorY.FLOOR.value)),
                scale_mode=ScaleMode(anc_raw.get("scale_mode", ScaleMode.UNIFORM_SHEET.value)),
            ),
            loop_mode=LoopMode(a_raw.get("loop_mode", LoopMode.CYCLIC.value)),
            holds_24fps=tuple(int(x) for x in a_raw.get("holds_24fps", [2] * 12)),
            motion_spec=MotionSpec(
                archetype=MotionArchetype(mot_raw.get("archetype", MotionArchetype.CHEST_BREATH.value)),
                hero_dy_256=float(mot_raw.get("hero_dy_256", 1.2)),
                hero_dx_256=float(mot_raw.get("hero_dx_256", 0.6)),
                head_nod_deg=float(mot_raw.get("head_nod_deg", 0.55)),
                active_frac=float(mot_raw.get("active_frac", 0.72)),
                ground_locked_feet=bool(mot_raw.get("ground_locked_feet", True)),
            ),
            export_flip_x=bool(a_raw.get("export_flip_x", False)),
            existing_sheet_path=a_raw.get("existing_sheet_path"),
            custom_beats=tuple(a_raw.get("custom_beats", ())),
            special_locks=tuple(a_raw.get("special_locks", ())),
        )

    spec = CharacterPackSpec(
        schema_version=int(raw.get("schema_version", 1)),
        slug=str(raw.get("slug", "")),
        display_name=str(raw.get("display_name", raw.get("slug", ""))),
        head_to_body_ratio=float(raw.get("head_to_body_ratio", 3.4)),
        canonical_facing=FacingDirection(raw.get("canonical_facing", FacingDirection.RIGHT.value)),
        resolution_ladder=tuple(sorted(int(r) for r in raw.get("resolution_ladder", [128, 256, 768]))),
        default_runtime_variant=RenderVariant(raw.get("default_runtime_variant", RenderVariant.SUBTLE_MOTION.value)),
        shell_overlay_mode=ShellOverlayMode(raw.get("shell_overlay_mode", ShellOverlayMode.SHELL.value)),
        canary_actions=tuple(str(x) for x in raw.get("canary_actions", ["idle", "walk"])),
        style_lock=style_lock,
        chroma_profile=chroma_profile,
        theme_hooks=theme_hooks,
        forms=forms,
        actions=actions,
    )
    spec.validate()
    return spec
