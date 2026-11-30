#!/usr/bin/env python3
"""
GhostShell Rounded-Dark App Icon Builder (build_brand_icon.py)
Author: GhostShell Contributors
License: MIT

Composites the transparent teal GhostShell mech character (with white ghost
pilot) onto a sleek, dark, slightly rounded square surface (zero borders) and
exports multi-resolution `.ico` + `.png` assets for Electron 1.0, v2, tray, and
Windows shortcuts.
"""

from __future__ import annotations

import argparse
from pathlib import Path
from PIL import Image, ImageDraw

ICO_SIZES = [(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)]


def make_rounded_dark_badge(fg_rgba: Image.Image, size: int = 1024) -> Image.Image:
    """Composites foreground character centered inside a borderless dark rounded tile."""
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))

    # Subtle vertical dark obsidian-slate gradient (#282C38 -> #1A1D26)
    grad = Image.new("RGBA", (size, size), (0, 0, 0, 255))
    px = grad.load()
    top_rgb = (40, 44, 56)
    bot_rgb = (26, 29, 38)
    denom = max(1, size - 1)
    for y in range(size):
        t = y / denom
        r = int(round(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t))
        g = int(round(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t))
        b = int(round(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t))
        for x in range(size):
            px[x, y] = (r, g, b, 255)

    # Slightly rounded corners (~21% radius), rendered 4x supersampled then downsampled for crisp AA
    mask_hi = Image.new("L", (size * 2, size * 2), 0)
    draw = ImageDraw.Draw(mask_hi)
    radius = int(round(size * 2 * 0.21))
    draw.rounded_rectangle([(0, 0), (size * 2 - 1, size * 2 - 1)], radius=radius, fill=255)
    mask = mask_hi.resize((size, size), Image.Resampling.LANCZOS)

    canvas.paste(grad, (0, 0), mask)

    # Trim transparent margins from source artwork and center cleanly with 13% breathing room
    bbox = fg_rgba.getbbox()
    trimmed = fg_rgba.crop(bbox) if bbox else fg_rgba
    max_dim = int(round(size * 0.76))
    tw, th = trimmed.size
    scale = min(max_dim / max(1, tw), max_dim / max(1, th))
    nw = max(1, int(round(tw * scale)))
    nh = max(1, int(round(th * scale)))
    resized = trimmed.resize((nw, nh), Image.Resampling.LANCZOS)

    ox = (size - nw) // 2
    oy = (size - nh) // 2
    canvas.alpha_composite(resized, (ox, oy))
    return canvas


def main() -> None:
    parser = argparse.ArgumentParser(description="Build rounded-dark GhostShell .ico and .png assets")
    parser.add_argument("--source", type=str, required=True, help="Path to transparent GhostShell mech .ico or .png")
    args = parser.parse_args()

    src_path = Path(args.source).resolve()
    src_img = Image.open(src_path).convert("RGBA")

    master_1024 = make_rounded_dark_badge(src_img, size=1024)
    master_256 = master_1024.resize((256, 256), Image.Resampling.LANCZOS)

    repo_root = Path(__file__).resolve().parent.parent
    targets = [
        repo_root / "desktop_electron" / "assets",
        repo_root / "v2" / "apps" / "desktop" / "assets",
    ]
    for out_dir in targets:
        out_dir.mkdir(parents=True, exist_ok=True)
        ico_out = out_dir / "ghostshell.ico"
        png_out = out_dir / "ghostshell.png"
        master_256.save(png_out, format="PNG")
        master_1024.save(ico_out, format="ICO", sizes=ICO_SIZES)
        print(f"Wrote {ico_out} ({ico_out.stat().st_size} bytes) and {png_out} ({png_out.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
