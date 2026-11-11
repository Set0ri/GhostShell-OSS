"""Vendor-neutral `PromptIR` and RFC-8785-style canonical JSON SHA-256 digest helpers (`Spec v3.2`)."""

from __future__ import annotations

import hashlib
import json
from dataclasses import asdict, dataclass, field, is_dataclass
from enum import Enum
from typing import Any, Dict, List, Optional, Tuple

from .enums import ActionFamily, FacingDirection, GridPreset, LoopMode, ShellOverlayMode


def _normalize_for_jcs(obj: Any) -> Any:
    """Recursively normalizes dataclasses, Enums, tuples, and floats for deterministic canonical JSON."""
    if isinstance(obj, Enum):
        return obj.value
    if is_dataclass(obj):
        return {k: _normalize_for_jcs(v) for k, v in sorted(asdict(obj).items())}
    if isinstance(obj, dict):
        return {str(k): _normalize_for_jcs(v) for k, v in sorted(obj.items(), key=lambda kv: str(kv[0]))}
    if isinstance(obj, (list, tuple)):
        return [_normalize_for_jcs(v) for v in obj]
    if isinstance(obj, float):
        # Round IEEE-754 representation cleanly to 6 decimal places to avoid platform float formatting drift
        rounded = round(obj, 6)
        return 0.0 if rounded == 0.0 else rounded
    return obj


def canonical_jcs_bytes(payload: Any) -> bytes:
    """Serializes `payload` into deterministic UTF-8 JSON bytes with sorted keys and compact separators."""
    norm = _normalize_for_jcs(payload)
    return json.dumps(norm, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")


def canonical_sha256(payload: Any) -> str:
    """Computes canonical hex SHA-256 over normalized `payload`."""
    return hashlib.sha256(canonical_jcs_bytes(payload)).hexdigest()


class CanonicalHashMixin:
    """Mixin giving frozen domain dataclasses a deterministic `digest()` method."""

    def digest(self) -> str:
        return canonical_sha256(self)


@dataclass(frozen=True)
class ReferenceManifestEntry(CanonicalHashMixin):
    """Describes one slot (`A`, `B`, or `C`) on the 1024x1024 `#FFFFFF` Reference Control Board."""

    slot: str                     # "A", "B", or "C"
    role_description: str
    asset_sha256: str
    box_xywh: Tuple[int, int, int, int]
    depth: int = 1


@dataclass(frozen=True)
class GridAndMarginContract(CanonicalHashMixin):
    """Explicit sheet geometry, `#00FF00` background, and dynamic safe-margin contract."""

    preset: GridPreset
    cols: int
    rows: int
    expected_frames: int
    aspect_ratio: str
    target_width_px: int
    target_height_px: int
    background_hex: str = "#00FF00"
    min_gutter_pct: float = 0.16

    @property
    def cell_width_px(self) -> int:
        return self.target_width_px // max(1, self.cols)

    @property
    def cell_height_px(self) -> int:
        return self.target_height_px // max(1, self.rows)


@dataclass(frozen=True)
class BeatSpec(CanonicalHashMixin):
    """Single cell (`C1..C12`) kinematic beat instruction."""

    cell_index_1based: int
    description: str
    contact_state: str = "grounded"  # "grounded", "airborne", "prone", "seated", "hanging", "climbing"


@dataclass(frozen=True)
class PromptIR(CanonicalHashMixin):
    """
    Vendor-neutral 8-block Prompt Intermediate Representation (`Spec v3.2`).
    Compiles cleanly across Gemini, Flux, OpenAI Images, and ComfyUI without touching downstream code.
    """

    prompt_id: str
    action_name: str
    family: ActionFamily
    is_bootstrap_reference_free: bool
    character_identity: str
    head_to_body_ratio: float
    outline_hex: str
    canonical_facing: FacingDirection
    view_override: Optional[str]
    asymmetry_cues: Tuple[str, ...]
    secondary_appendages: Tuple[str, ...]
    shell_overlay_mode: ShellOverlayMode
    shell_holo_accent: str
    aura_palette: str
    thematic_prop: str
    target_form: str
    grid_contract: GridAndMarginContract
    references: Tuple[ReferenceManifestEntry, ...]
    beats: Tuple[BeatSpec, ...]
    loop_mode: LoopMode
    special_locks: Tuple[str, ...] = field(default_factory=tuple)
    negative_bans: Tuple[str, ...] = field(default_factory=tuple)
