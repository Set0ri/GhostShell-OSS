"""Automated verification suite for GhostShell visual gallery screenshots, GIFs, and README showcase."""

from __future__ import annotations

import hashlib
import json
import math
import pathlib
import re

from PIL import Image, ImageStat

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
GALLERY_DIR = REPO_ROOT / "docs" / "media" / "screenshots"
MANIFEST_PATH = GALLERY_DIR / "manifest.json"
README_PATH = REPO_ROOT / "README.md"

REQUIRED_GALLERY_FILES = {
    "desktop_v2_hub_home.webp",
    "desktop_v2_settings_cascade.webp",
    "desktop_v2_ai_and_budget.webp",
    "desktop_v1_casings_and_studio.webp",
    "comp_single_shell_glance.webp",
    "comp_multi_shell_squad.webp",
    "comp_tray_closed.webp",
    "comp_tray_open.webp",
    "comp_whisper_input.webp",
    "comp_chat_bubble_and_unread.webp",
    "mobile_stage_ime_overlay.webp",
    "live_tray_input_chat_flow.gif",
    "live_multi_shell_squad.gif",
    "live_group_stack_tower.gif",
    "live_group_sprint_race.gif",
    "live_group_leapfrog.gif",
    "live_orbi_twins_group.gif",
}


def _sha256(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def _rgb_stddev(img: Image.Image) -> float:
    stat = ImageStat.Stat(img.convert("RGB"))
    return math.sqrt(sum(s * s for s in stat.stddev) / 3.0)


def test_visual_gallery_manifest_and_assets_integrity() -> None:
    assert MANIFEST_PATH.is_file(), f"Missing visual gallery manifest: {MANIFEST_PATH}"
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    assets = manifest.get("assets", [])
    by_name = {item["file"]: item for item in assets}

    missing = REQUIRED_GALLERY_FILES - set(by_name.keys())
    assert not missing, f"Missing required gallery screenshots/GIFs: {sorted(missing)}"

    # Ensure native Android Roborazzi mobile screenshots are also present
    mobile_android = [name for name in by_name if name.startswith("mobile_v")]
    assert len(mobile_android) >= 3, f"Expected >= 3 Android mobile screenshots, found {mobile_android}"

    total_bytes = 0
    for name, meta in by_name.items():
        fp = GALLERY_DIR / name
        assert fp.is_file(), f"Gallery file listed in manifest does not exist: {fp}"
        assert _sha256(fp) == meta["sha256"], f"SHA-256 mismatch for {name}"

        with Image.open(fp) as im:
            im.load()
            assert im.width == meta["width"] and im.height == meta["height"], f"Size mismatch for {name}"
            assert im.width >= 200 and im.height >= 160, f"Unexpectedly small gallery image {name}: {im.size}"
            assert _rgb_stddev(im) >= 3.5, f"Blank or uniform image detected in {name}"
            if name.endswith(".gif"):
                n_frames = getattr(im, "n_frames", 1)
                assert n_frames >= 5, f"Animated GIF {name} should have >= 5 frames, got {n_frames}"

        total_bytes += fp.stat().st_size

    assert total_bytes <= 5 * 1024 * 1024, f"Gallery exceeds 5 MiB git budget: {total_bytes} bytes"


def test_readme_embeds_gallery_and_platform_roadmap() -> None:
    readme = README_PATH.read_text(encoding="utf-8")

    # Verify platform availability messaging
    assert "Windows" in readme and "Android" in readme
    assert re.search(r"macOS.*iOS.*coming soon|coming soon.*macOS.*iOS", readme, re.IGNORECASE), (
        "README must clearly state macOS & iOS support is coming soon"
    )

    # Verify super-easy launcher references
    assert "Start-GhostShell.bat" in readme
    assert "scripts/dev.py" in readme

    # Verify every local image reference in README resolves on disk
    html_imgs = re.findall(r'<img\s+[^>]*src=["\']([^"\']+)["\']', readme)
    md_imgs = re.findall(r"!\[[^\]]*\]\(([^)]+)\)", readme)
    all_imgs = [*html_imgs, *md_imgs]
    assert len(all_imgs) >= 12, f"Expected >= 12 embedded visuals in README.md, found {len(all_imgs)}"

    for rel in all_imgs:
        if rel.startswith(("http://", "https://", "data:")):
            continue
        clean_rel = rel.split("#", 1)[0].split("?", 1)[0]
        target = (REPO_ROOT / clean_rel).resolve()
        assert target.is_file(), f"Broken image reference in README.md: {rel} -> {target}"
