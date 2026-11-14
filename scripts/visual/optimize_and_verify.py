#!/usr/bin/env python3
"""Optimize raw Electron & Android Roborazzi captures into Retina WebP + GIF gallery assets.

Validates image dimensions, pixel standard-deviation entropy (preventing blank/solid-color
headless render regressions), encodes WebP/GIF outputs into `docs/media/screenshots/`,
and writes a deterministic `docs/media/screenshots/manifest.json`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import pathlib
import sys
from typing import Any

from PIL import Image, ImageStat

REPO_ROOT = pathlib.Path(__file__).resolve().parents[2]
DEFAULT_GALLERY_DIR = REPO_ROOT / "docs" / "media" / "screenshots"
MAX_TOTAL_GALLERY_BYTES = 5 * 1024 * 1024  # 5.0 MiB ceiling for all screenshots + GIFs combined


def compute_rgb_stddev(img: Image.Image) -> float:
    rgb = img.convert("RGB")
    stat = ImageStat.Stat(rgb)
    # RMS across R, G, B channel standard deviations
    return math.sqrt(sum(s * s for s in stat.stddev) / 3.0)


def sha256_file(path: pathlib.Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def resize_max_width(img: Image.Image, max_width: int) -> Image.Image:
    if img.width <= max_width:
        return img
    ratio = max_width / float(img.width)
    new_h = max(1, round(img.height * ratio))
    return img.resize((max_width, new_h), Image.Resampling.LANCZOS)


def encode_webp(
    src_png: pathlib.Path,
    dst_webp: pathlib.Path,
    max_width: int = 1600,
    quality: int = 90,
    min_stddev: float = 5.0,
) -> dict[str, Any]:
    with Image.open(src_png) as raw:
        raw.load()
        if raw.width < 120 or raw.height < 120:
            raise ValueError(f"{src_png.name}: image too small ({raw.width}x{raw.height})")
        stddev = compute_rgb_stddev(raw)
        if stddev < min_stddev:
            raise ValueError(
                f"{src_png.name}: pixel stddev {stddev:.2f} < {min_stddev:.2f} (blank/uniform render)"
            )
        scaled = resize_max_width(raw, max_width=max_width)
        dst_webp.parent.mkdir(parents=True, exist_ok=True)
        scaled.save(dst_webp, format="WEBP", quality=quality, method=6)
        w, h = scaled.size

    size_bytes = dst_webp.stat().st_size
    return {
        "file": dst_webp.name,
        "format": "webp",
        "width": w,
        "height": h,
        "bytes": size_bytes,
        "rgb_stddev": round(stddev, 2),
        "sha256": sha256_file(dst_webp),
    }


def encode_animated_gif(
    frames_dir: pathlib.Path,
    dst_gif: pathlib.Path,
    max_width: int = 840,
    frame_duration_ms: int | list[int] = 140,
) -> dict[str, Any]:
    frame_paths = sorted(frames_dir.glob("*.png"))
    if len(frame_paths) < 3:
        raise ValueError(f"{frames_dir}: expected >= 3 PNG frames, found {len(frame_paths)}")

    pal_frames: list[Image.Image] = []
    stddevs: list[float] = []
    for fp in frame_paths:
        with Image.open(fp) as im:
            im.load()
            stddevs.append(compute_rgb_stddev(im))
            resized = resize_max_width(im.convert("RGB"), max_width=max_width)
            quant = resized.quantize(colors=192, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
            pal_frames.append(quant)

    avg_std = sum(stddevs) / len(stddevs)
    if avg_std < 5.0:
        raise ValueError(f"{dst_gif.name}: animated frames appear blank (stddev={avg_std:.2f})")

    dst_gif.parent.mkdir(parents=True, exist_ok=True)
    pal_frames[0].save(
        dst_gif,
        format="GIF",
        save_all=True,
        append_images=pal_frames[1:],
        duration=frame_duration_ms,
        loop=0,
        optimize=True,
    )
    w, h = pal_frames[0].size
    size_bytes = dst_gif.stat().st_size
    return {
        "file": dst_gif.name,
        "format": "gif",
        "frames": len(pal_frames),
        "width": w,
        "height": h,
        "bytes": size_bytes,
        "rgb_stddev": round(avg_std, 2),
        "sha256": sha256_file(dst_gif),
    }


def build_gallery(
    electron_raw_dir: pathlib.Path,
    android_raw_dirs: list[pathlib.Path],
    gallery_dir: pathlib.Path,
) -> dict[str, Any]:
    gallery_dir.mkdir(parents=True, exist_ok=True)
    entries: list[dict[str, Any]] = []

    electron_targets = [
        ("desktop_v2_hub_home.png", "desktop_v2_hub_home.webp", 1560),
        ("desktop_v2_settings_cascade.png", "desktop_v2_settings_cascade.webp", 1560),
        ("desktop_v2_ai_and_budget.png", "desktop_v2_ai_and_budget.webp", 1560),
        ("desktop_v1_casings_and_studio.png", "desktop_v1_casings_and_studio.webp", 1520),
        ("comp_single_shell_glance.png", "comp_single_shell_glance.webp", 1120),
        ("comp_multi_shell_squad.png", "comp_multi_shell_squad.webp", 1560),
        ("comp_tray_closed.png", "comp_tray_closed.webp", 1080),
        ("comp_tray_open.png", "comp_tray_open.webp", 1120),
        ("comp_whisper_input.png", "comp_whisper_input.webp", 1120),
        ("comp_chat_bubble_and_unread.png", "comp_chat_bubble_and_unread.webp", 1360),
        ("mobile_stage_ime_overlay.png", "mobile_stage_ime_overlay.webp", 960),
    ]

    for src_name, dst_name, max_w in electron_targets:
        src = electron_raw_dir / src_name
        if src.exists():
            meta = encode_webp(src, gallery_dir / dst_name, max_width=max_w, quality=90)
            entries.append(meta)
            print(f"  [webp] {dst_name:36s} {meta['width']:4d}x{meta['height']:<4d} {meta['bytes']/1024:6.1f} KB")

    # Encode multi-frame animated GIFs
    flow_dir = electron_raw_dir / "gif_tray_input_chat_frames"
    if flow_dir.is_dir():
        meta = encode_animated_gif(
            flow_dir,
            gallery_dir / "live_tray_input_chat_flow.gif",
            max_width=760,
            frame_duration_ms=[950, 950, 1050, 1050, 1150, 1450],
        )
        entries.append(meta)
        print(f"  [gif ] {meta['file']:36s} {meta['width']:4d}x{meta['height']:<4d} {meta['bytes']/1024:6.1f} KB ({meta['frames']}f)")

    squad_dir = electron_raw_dir / "gif_multi_shell_squad_frames"
    if squad_dir.is_dir():
        meta = encode_animated_gif(
            squad_dir,
            gallery_dir / "live_multi_shell_squad.gif",
            max_width=880,
            frame_duration_ms=115,
        )
        entries.append(meta)
        print(f"  [gif ] {meta['file']:36s} {meta['width']:4d}x{meta['height']:<4d} {meta['bytes']/1024:6.1f} KB ({meta['frames']}f)")

    # Discover Android Roborazzi captures across provided directories
    android_found: dict[str, pathlib.Path] = {}
    for adir in android_raw_dirs:
        if adir.is_dir():
            for png in sorted(adir.rglob("*.png")):
                android_found[png.name] = png

    for name, src in sorted(android_found.items()):
        stem = pathlib.Path(name).stem
        dst_name = f"{stem}.webp"
        meta = encode_webp(src, gallery_dir / dst_name, max_width=920, quality=90, min_stddev=3.5)
        entries.append(meta)
        print(f"  [mob ] {dst_name:36s} {meta['width']:4d}x{meta['height']:<4d} {meta['bytes']/1024:6.1f} KB")

    seen_files = {item["file"] for item in entries}
    for existing in sorted(gallery_dir.iterdir()):
        if existing.suffix.lower() in {".webp", ".gif"} and existing.name not in seen_files:
            with Image.open(existing) as im:
                im.load()
                w, h = im.size
                stddev = compute_rgb_stddev(im)
                n_frames = getattr(im, "n_frames", 1)
            meta_existing: dict[str, Any] = {
                "file": existing.name,
                "format": existing.suffix.lstrip(".").lower(),
                "width": w,
                "height": h,
                "bytes": existing.stat().st_size,
                "rgb_stddev": round(stddev, 2),
                "sha256": sha256_file(existing),
            }
            if meta_existing["format"] == "gif":
                meta_existing["frames"] = n_frames
            entries.append(meta_existing)

    entries.sort(key=lambda item: item["file"])
    total_bytes = sum(item["bytes"] for item in entries)
    if total_bytes > MAX_TOTAL_GALLERY_BYTES:
        raise ValueError(
            f"Gallery size {total_bytes / (1024 * 1024):.2f} MiB exceeds budget {MAX_TOTAL_GALLERY_BYTES / (1024 * 1024):.2f} MiB"
        )

    manifest = {
        "schema_version": 1,
        "asset_count": len(entries),
        "total_bytes": total_bytes,
        "assets": entries,
    }
    manifest_path = gallery_dir / "manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    print(f"\n[OK] Wrote {len(entries)} gallery assets ({total_bytes / 1024:.1f} KB total) -> {manifest_path}")
    return manifest


def verify_existing_gallery(gallery_dir: pathlib.Path) -> int:
    manifest_path = gallery_dir / "manifest.json"
    if not manifest_path.is_file():
        print(f"[FAIL] Missing gallery manifest: {manifest_path}", file=sys.stderr)
        return 1
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    assets = manifest.get("assets", [])
    if len(assets) < 10:
        print(f"[FAIL] Expected >= 10 gallery assets, found {len(assets)}", file=sys.stderr)
        return 1
    total = 0
    for item in assets:
        fp = gallery_dir / item["file"]
        if not fp.is_file():
            print(f"[FAIL] Missing gallery file: {fp}", file=sys.stderr)
            return 1
        actual_sha = sha256_file(fp)
        if actual_sha != item["sha256"]:
            print(f"[FAIL] SHA-256 mismatch for {fp.name}", file=sys.stderr)
            return 1
        with Image.open(fp) as im:
            im.load()
            if im.width != item["width"] or im.height != item["height"]:
                print(f"[FAIL] Dimension mismatch for {fp.name}", file=sys.stderr)
                return 1
            if compute_rgb_stddev(im) < 3.5:
                print(f"[FAIL] Low pixel variance in {fp.name}", file=sys.stderr)
                return 1
        total += fp.stat().st_size
    if total > MAX_TOTAL_GALLERY_BYTES:
        print(f"[FAIL] Gallery exceeds size ceiling: {total} bytes", file=sys.stderr)
        return 1
    print(f"[PASS] Verified {len(assets)} gallery screenshots/GIFs ({total / 1024:.1f} KB total).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Optimize & verify GhostShell visual gallery assets.")
    parser.add_argument("--electron-dir", type=pathlib.Path, help="Directory with raw Electron PNGs")
    parser.add_argument("--android-dir", type=pathlib.Path, action="append", default=[], help="Directory with raw Android Roborazzi PNGs")
    parser.add_argument("--gallery-dir", type=pathlib.Path, default=DEFAULT_GALLERY_DIR, help="Output gallery directory")
    parser.add_argument("--verify-only", action="store_true", help="Verify committed gallery manifest and files")
    args = parser.parse_args()

    if args.verify_only:
        return verify_existing_gallery(args.gallery_dir)

    if not args.electron_dir or not args.electron_dir.is_dir():
        print("[FAIL] --electron-dir is required when building gallery assets", file=sys.stderr)
        return 1

    default_android_dirs = [
        REPO_ROOT / "app" / "build" / "outputs" / "roborazzi",
        REPO_ROOT / "v2" / "apps" / "android" / "app" / "build" / "outputs" / "roborazzi",
    ]
    build_gallery(args.electron_dir, [*args.android_dir, *default_android_dirs], args.gallery_dir)
    return verify_existing_gallery(args.gallery_dir)


if __name__ == "__main__":
    raise SystemExit(main())
