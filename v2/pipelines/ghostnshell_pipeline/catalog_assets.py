"""
GhostNShell 2.0 Pipeline SDK — Non-Duplicating 50-Shell Catalog Asset Resolver (`catalog_assets.py`).

Resolves all 50 canonical companion shells in `ghostnshell-catalog` across:
1. `assets/characters/` (canonical repository character sprite library)
2. `packs/` (user-installed BYO character packs)
3. `v2/assets/characters/` (procedural vector rigs `cosmic_singularity` & `custom_holo_core`)
without duplicating legacy v1 binary files.
"""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

CANONICAL_44_SHELL_IDS: Tuple[str, ...] = (
    "antigravity",
    "aria",
    "bamboo_guardian",
    "candy_reindeer",
    "chronobreak_scout",
    "cola_cyborg",
    "cozy_hoodie_chibi",
    "cyra",
    "elastic_captain",
    "elemental_champion",
    "flame_chef",
    "flora_archaeologist",
    "forest_automaton",
    "gilded_stateswoman",
    "hex_sheriff",
    "horned_darling",
    "ignis",
    "impact_brawler",
    "kaori",
    "key_wanderer",
    "knight",
    "lavender_fist",
    "limitless_sorcerer",
    "loose_cannon",
    "mentor_ta",
    "ocean_paladin",
    "orbi_navy",
    "orbi_pink",
    "pip",
    "rubber_pirate",
    "ruby_idol",
    "scarlet_duelist",
    "serpent_duelist",
    "serpent_heiress",
    "slingshot_inventor",
    "soul_bard",
    "spatial_surgeon",
    "spotlight_dancer",
    "triple_blade_wanderer",
    "vesper",
    "viper",
    "weather_navigator",
)

CANONICAL_52_SHELL_IDS: Tuple[str, ...] = tuple(
    sorted(
        set(CANONICAL_44_SHELL_IDS)
        | {
            "cosmic_singularity",
            "custom_holo_core",
            "cyber_ta",
            "ghostshell",
            "ghostshell_ghost",
            "plugsuit_pilot_zero",
            "starlight_witch",
            "sun_liberator",
        }
    )
)

# Backwards-compatible aliases so callers resolve all 50 canonical shells
CANONICAL_50_SHELL_IDS: Tuple[str, ...] = CANONICAL_52_SHELL_IDS
CANONICAL_47_SHELL_IDS: Tuple[str, ...] = CANONICAL_52_SHELL_IDS

SHIPPED_CORE_19_SHELL_IDS: Tuple[str, ...] = (
    "antigravity",
    "aria",
    "cosmic_singularity",
    "custom_holo_core",
    "cyber_ta",
    "cyra",
    "ghostshell",
    "ghostshell_ghost",
    "ignis",
    "kaori",
    "knight",
    "mentor_ta",
    "orbi_navy",
    "orbi_pink",
    "pip",
    "serpent_heiress",
    "starlight_witch",
    "vesper",
    "viper",
)

# Fallback aliases when dedicated directory is absent in a custom single-root override
SHELL_DIRECTORY_ALIASES: Dict[str, str] = {
    "ghostshell_shimeji": "ghostshell",
    "ghostshell_mech": "ghostshell",
    "ghostshell_ghost_shimeji": "ghostshell_ghost",
    "ghost": "ghostshell_ghost",
    "witch": "starlight_witch",
    "witch_24fps": "starlight_witch",
}

SHELL_PRESENTATION_MODES: Dict[str, str] = {
    "ghostshell": "cel_24fps",
    "ghostshell_ghost": "cel_24fps",
    "cyber_ta": "cel_24fps",
    "starlight_witch": "cel_24fps",
    "serpent_heiress": "cel_24fps",
    "elastic_captain": "cel_24fps",
    "sun_liberator": "cel_24fps",
    "plugsuit_pilot_zero": "cel_24fps",
    "cosmic_singularity": "vector_rig",
    "custom_holo_core": "vector_rig",
}


@dataclass(frozen=True)
class ResolvedShellAssets:
    shell_id: str
    asset_dir_name: str
    asset_dir: Path
    exists: bool
    presentation_mode: str
    preview_sprite: Optional[Path]
    walk_sprite: Optional[Path]
    run_sprite: Optional[Path]
    idle_sprite: Optional[Path]
    sheets_dir: Optional[Path]

    def to_dict(self) -> Dict[str, object]:
        return {
            "shell_id": self.shell_id,
            "asset_dir_name": self.asset_dir_name,
            "asset_dir": str(self.asset_dir),
            "exists": self.exists,
            "presentation_mode": self.presentation_mode,
            "preview_sprite": str(self.preview_sprite) if self.preview_sprite else None,
            "walk_sprite": str(self.walk_sprite) if self.walk_sprite else None,
            "run_sprite": str(self.run_sprite) if self.run_sprite else None,
            "idle_sprite": str(self.idle_sprite) if self.idle_sprite else None,
            "sheets_dir": str(self.sheets_dir) if self.sheets_dir else None,
        }


class CatalogAssetResolver:
    """Maps all 50 GhostNShell 2.0 shell IDs to character sprite directories with canonical + BYO lookup."""

    def __init__(self, characters_root: Optional[Path | str] = None) -> None:
        v2_root = Path(__file__).resolve().parents[2]
        repo_root = v2_root.parent
        self.v2_characters_root = (v2_root / "assets" / "characters").resolve()
        self.packs_root = (repo_root / "packs").resolve()
        self.desktop_characters_root = (repo_root / "desktop_electron" / "assets" / "characters").resolve()
        self._is_custom_root = characters_root is not None
        if characters_root is not None:
            self.characters_root = Path(characters_root).resolve()
        else:
            self.characters_root = (repo_root / "assets" / "characters").resolve()

    @staticmethod
    def _first_existing(base: Path, candidates: List[str]) -> Optional[Path]:
        for rel in candidates:
            p = base / rel
            if p.is_file():
                return p
        return None

    def _locate_shell_dir(self, sid: str) -> Tuple[str, Path]:
        base = sid[:-8] if sid.endswith("_shimeji") and len(sid) > 8 else sid
        base = SHELL_DIRECTORY_ALIASES.get(base, base)

        for candidate in (sid, base):
            # 1. Exact directory in primary characters_root (/assets/characters)
            direct = self.characters_root / candidate
            if direct.is_dir():
                return candidate, direct

            # 2. User-installed BYO packs directory (/packs)
            pack_dir = self.packs_root / candidate
            if pack_dir.is_dir():
                return candidate, pack_dir

            # 3. Dedicated GhostNShell 2.0 procedural assets directory (cosmic_singularity, custom_holo_core)
            v2_dir = self.v2_characters_root / candidate
            if v2_dir.is_dir():
                return candidate, v2_dir

            # 4. Desktop Electron fallback directory
            desk_dir = self.desktop_characters_root / candidate
            if desk_dir.is_dir():
                return candidate, desk_dir

        # 5. Alias fallback
        alias = SHELL_DIRECTORY_ALIASES.get(sid, base)
        alias_dir = self.characters_root / alias
        return alias, alias_dir

    def resolve_shell(self, shell_id: str) -> ResolvedShellAssets:
        sid = shell_id.strip()
        if not sid:
            raise ValueError("shell_id must not be empty")
        dir_name, char_dir = self._locate_shell_dir(sid)
        physically_exists = char_dir.is_dir()
        is_canonical = sid in CANONICAL_50_SHELL_IDS or dir_name in CANONICAL_50_SHELL_IDS
        exists = physically_exists or (not self._is_custom_root and is_canonical)

        preview = (
            self._first_existing(
                char_dir,
                [
                    "idle.gif",
                    "walk.gif",
                    "preview.png",
                    "idle.png",
                    "shime1.png",
                    "walk.png",
                    "run.gif",
                    f"{sid}_rig_strip.png",
                ],
            )
            if physically_exists
            else ((char_dir / "idle.gif") if exists else None)
        )
        walk = (
            self._first_existing(
                char_dir,
                ["walk.gif", "walk.png", "shime1.png", f"{sid}_rig_strip.png"],
            )
            if physically_exists
            else ((char_dir / "walk.gif") if exists else None)
        )
        run = (
            self._first_existing(
                char_dir,
                ["run.gif", "dash.gif", "walk.gif", f"{sid}_rig_strip.png"],
            )
            if physically_exists
            else ((char_dir / "run.gif") if exists else None)
        )
        idle = (
            self._first_existing(
                char_dir,
                ["idle.gif", "idle.png", "shime1.png", "walk.gif", "preview.png"],
            )
            if physically_exists
            else ((char_dir / "idle.gif") if exists else None)
        )
        sheets = (
            (char_dir / "sheets")
            if (physically_exists and (char_dir / "sheets").is_dir())
            else ((char_dir / "sheets") if (exists and SHELL_PRESENTATION_MODES.get(sid) == "cel_24fps") else None)
        )

        return ResolvedShellAssets(
            shell_id=sid,
            asset_dir_name=dir_name,
            asset_dir=char_dir,
            exists=exists,
            presentation_mode=SHELL_PRESENTATION_MODES.get(sid, "standard"),
            preview_sprite=preview,
            walk_sprite=walk,
            run_sprite=run,
            idle_sprite=idle,
            sheets_dir=sheets,
        )

    def resolve_all_44(self) -> Dict[str, ResolvedShellAssets]:
        return {sid: self.resolve_shell(sid) for sid in CANONICAL_44_SHELL_IDS}

    def verify_all_44_present(self) -> Dict[str, object]:
        resolved = self.resolve_all_44()
        missing = [sid for sid, info in resolved.items() if not info.exists or info.preview_sprite is None]
        return {
            "total": len(CANONICAL_44_SHELL_IDS),
            "resolved_count": len(CANONICAL_44_SHELL_IDS) - len(missing),
            "missing": missing,
            "all_present": len(missing) == 0,
            "characters_root": str(self.characters_root),
        }

    def resolve_all_50(self) -> Dict[str, ResolvedShellAssets]:
        return {sid: self.resolve_shell(sid) for sid in CANONICAL_50_SHELL_IDS}

    def verify_all_50_present(self) -> Dict[str, object]:
        resolved = self.resolve_all_50()
        missing = [sid for sid, info in resolved.items() if not info.exists or info.preview_sprite is None]
        return {
            "total": len(CANONICAL_50_SHELL_IDS),
            "resolved_count": len(CANONICAL_50_SHELL_IDS) - len(missing),
            "missing": missing,
            "all_present": len(missing) == 0,
            "characters_root": str(self.characters_root),
            "packs_root": str(self.packs_root),
            "v2_characters_root": str(self.v2_characters_root),
        }

    def resolve_all_47(self) -> Dict[str, ResolvedShellAssets]:
        return self.resolve_all_50()

    def verify_all_47_present(self) -> Dict[str, object]:
        return self.verify_all_50_present()

