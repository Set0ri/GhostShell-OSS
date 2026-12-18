"""Verify the Android client uses the published card data and the native client contains both ABIs."""
from hashlib import sha256
import json
from pathlib import Path
from zipfile import ZipFile

root = Path(__file__).resolve().parents[1]
assets = {
    "shelldex/registry.json": "shelldex/registry.json",
    "shelldex/stats.json": "shelldex/stats.json",
    "shelldex/panorama.json": "shelldex/panorama.json",
    "still-worlds/index.json": "mobile/prints/index.json",
    "still-worlds/community.json": "mobile/prints/community.json",
}

for script in ("egg_art.js", "shell_light.js", "shelldex_hatch.js"):
    assets[script] = "scenes/" + script
for catalog in ("index", "community"):
    cards = json.loads((root / "shared/mobile/prints" / f"{catalog}.json").read_text())
    for card in cards.values():
        file = "still-worlds/" + card["art"] + ".webp"
        assets[file] = "scenes/" + file

project = "apps/android/app"
with ZipFile(root / project / "build/outputs/apk/debug/app-debug.apk") as apk:
    for target, source in assets.items():
        if apk.read("assets/" + target) != (root / "shared" / source).read_bytes():
            raise SystemExit(f"{project} contains stale {target}")
    for slug, count in (("mother", 114), ("kaajal", 118)):
        base = f"assets/characters/{slug}/"
        manifest = (root / base / "manifest.json").read_bytes()
        checks = json.loads(manifest)["checksums"]
        if len(checks) != count or apk.read(base + "manifest.json") != manifest:
            raise SystemExit(f"Incomplete starter manifest for {slug}")
        for name, digest in checks.items():
            if sha256(apk.read(base + name)).hexdigest() != digest:
                raise SystemExit(f"Stale starter clip {slug}/{name}")
    for clip in (root / "shared/shelldex/growth").glob("*_hd/**/*"):
        if clip.is_file() and apk.read("assets/" + clip.relative_to(root / "shared").as_posix()) != clip.read_bytes():
            raise SystemExit(f"Stale mobile clip {clip.name}")
    for plate in (root / "assets/cards/card-backs").iterdir():
        if plate.suffix in {".webp", ".png"} and apk.read(plate.relative_to(root).as_posix()) != plate.read_bytes():
            raise SystemExit(f"{project} contains stale {plate.name}")
    for abi in ("arm64-v8a", "x86_64"):
        if not apk.getinfo(f"lib/{abi}/libghostnshell_ffi.so").file_size:
            raise SystemExit(f"Empty Rust library for {abi}")
    print(f"Verified {project} debug APK")
