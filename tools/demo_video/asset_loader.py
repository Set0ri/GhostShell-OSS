"""
Asset Loader for GhostShell 2.0 Demonstration Video Compositor.

Dynamically discovers and loads all 16 Tier A CC-BY-4.0 first-party character assets
(sprites, animated GIFs, portraits) from `assets/characters/<slug>/`.
Zero hardcoded host machine paths.
"""

import hashlib
import os
from pathlib import Path
from typing import Dict, List, Optional, Tuple
from PIL import Image, ImageSequence


def get_repo_root() -> Path:
    """
    Returns the repository root directory dynamically.
    """
    return Path(__file__).resolve().parent.parent.parent


def get_characters_dir() -> Path:
    """
    Returns the path to assets/characters/.
    """
    return get_repo_root() / "assets" / "characters"


TIER_A_SLUGS = [
    "cyber_ta",
    "starlight_witch",
    "mentor_ta",
    "ghostshell",
    "ghostshell_ghost",
    "aria",
    "kaori",
    "ignis",
    "vesper",
    "orbi_pink",
    "orbi_navy",
    "pip",
    "cyra",
    "viper",
    "knight",
    "antigravity",
]


class CharacterAssetBundle:
    """
    Holds loaded sprite frames and metadata for a single character shell.
    """

    def __init__(self, slug: str, char_dir: Path):
        self.slug = slug
        self.char_dir = char_dir
        self.gif_cache: Dict[str, List[Image.Image]] = {}

    def get_gif_frames(self, action_name: str) -> List[Image.Image]:
        """
        Loads and caches frames from an animated GIF (e.g. 'idle.gif', 'walk.gif').
        Falls back to 'idle.gif' or static frames if specific action is missing.
        """
        if action_name in self.gif_cache:
            return self.gif_cache[action_name]

        gif_path = self.char_dir / f"{action_name}.gif"
        if not gif_path.exists():
            # Fallback to idle
            gif_path = self.char_dir / "idle.gif"

        if not gif_path.exists():
            # Fallback to shime1.png
            png_path = self.char_dir / "shime1.png"
            if png_path.exists():
                frame = Image.open(png_path).convert("RGBA")
                self.gif_cache[action_name] = [frame]
                return [frame]
            return []

        frames = []
        with Image.open(gif_path) as img:
            for frame in ImageSequence.Iterator(img):
                frames.append(frame.convert("RGBA"))

        self.gif_cache[action_name] = frames
        return frames

    def get_raw_base_cels(self, count: int = 24) -> List[Image.Image]:
        """
        Loads raw unmodified base walking or idle cels for DualTrackShowcase.
        """
        frames = self.get_gif_frames("walk")
        if not frames:
            frames = self.get_gif_frames("idle")
        if not frames:
            return []

        cels = []
        for i in range(count):
            cels.append(frames[i % len(frames)])
        return cels

    def compute_base_sha256(self, cels: List[Image.Image]) -> str:
        """
        Computes deterministic SHA-256 hex digest of raw pixel bytes across input cels.
        Enforces AGENTS.md Rule 3 DualTrackShowcase cryptographic bit-identity.
        """
        hasher = hashlib.sha256()
        for cel in cels:
            hasher.update(cel.tobytes())
        return hasher.hexdigest()


class DemoAssetManager:
    """
    Central asset registry for demonstration videos.
    """

    def __init__(self):
        self.char_dir = get_characters_dir()
        self.bundles: Dict[str, CharacterAssetBundle] = {}
        for slug in TIER_A_SLUGS:
            p = self.char_dir / slug
            if p.exists() and p.is_dir():
                self.bundles[slug] = CharacterAssetBundle(slug, p)

    def get(self, slug: str) -> Optional[CharacterAssetBundle]:
        return self.bundles.get(slug)

    def available_slugs(self) -> List[str]:
        return list(self.bundles.keys())
