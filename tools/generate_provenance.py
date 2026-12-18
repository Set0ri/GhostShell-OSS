#!/usr/bin/env python3
"""
Provenance Manifest Generator (generate_provenance.py)
Author: Set0ri & GhostShell Contributors
License: CC-BY-4.0 / MIT

Generates or updates assets/PROVENANCE.json with SHA-256 hashes, byte sizes,
dimensions, and CC-BY-4.0 attribution metadata.
"""

from __future__ import annotations

import datetime
import hashlib
import json
import mimetypes
import os
import sys
from pathlib import Path
from PIL import Image

def get_mime_type(p: Path) -> str:
    ext = p.suffix.lower()
    if ext == ".png":
        return "image/png"
    if ext == ".gif":
        return "image/gif"
    if ext == ".webp":
        return "image/webp"
    if ext in (".jpg", ".jpeg"):
        return "image/jpeg"
    if ext == ".svg":
        return "image/svg+xml"
    if ext == ".ico":
        return "image/vnd.microsoft.icon"
    if ext == ".html":
        return "text/html"
    if ext == ".json":
        return "application/json"
    if ext == ".toml":
        return "text/plain"
    m, _ = mimetypes.guess_type(str(p))
    return m or "application/octet-stream"

def get_dimensions(p: Path):
    ext = p.suffix.lower()
    if ext in (".png", ".gif", ".webp", ".jpg", ".jpeg"):
        try:
            with Image.open(p) as img:
                return img.width, img.height
        except Exception:
            return None, None
    return None, None

def generate_provenance_data(assets_dir: Path) -> dict:
    assets = {}
    for sub in ["brand", "cards", "characters", "recipes", "store_previews", "textures"]:
        sub_dir = assets_dir / sub
        if not sub_dir.is_dir():
            continue
        for root, _, files in os.walk(sub_dir):
            for file in sorted(files):
                fpath = Path(root) / file
                rel_posix = fpath.relative_to(assets_dir).as_posix()
                content = fpath.read_bytes()
                sha256 = hashlib.sha256(content).hexdigest()
                size_bytes = len(content)
                width, height = get_dimensions(fpath)
                mime = get_mime_type(fpath)
                assets[rel_posix] = {
                    "sha256": sha256,
                    "size_bytes": size_bytes,
                    "width": width,
                    "height": height,
                    "mime_type": mime,
                    "author": "Set0ri",
                    "license": "CC-BY-4.0",
                }

    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    return {
        "version": "1.0.0",
        "name": "GhostShell Canonical Assets Provenance",
        "license": "CC-BY-4.0",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "default_author": "Set0ri",
        "copyright": "Copyright (c) 2024-2026 Set0ri & GhostShell Contributors",
        "generated_at": now_iso,
        "total_assets": len(assets),
        "assets": assets,
    }

def main():
    repo_root = Path(__file__).resolve().parent.parent
    assets_dir = repo_root / "assets"
    if not assets_dir.is_dir():
        print(f"Error: assets directory not found at {assets_dir}", file=sys.stderr)
        sys.exit(1)

    data = generate_provenance_data(assets_dir)
    out_file = assets_dir / "PROVENANCE.json"
    out_file.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"Successfully generated PROVENANCE.json with {len(data['assets'])} entries.")

if __name__ == "__main__":
    main()
