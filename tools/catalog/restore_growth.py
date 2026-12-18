"""Restore just the reviewed mobile clips from the two published ShellDex packs."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import tempfile
from urllib.request import urlopen
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parents[2]
DEX = ROOT / "shared/shelldex"


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            sha.update(chunk)
    return sha.hexdigest()


def install_clip(target, data, expected):
    """Publish complete clips without replacing another build's verified work."""
    if hashlib.sha256(data).hexdigest() != expected:
        raise ValueError(f"Clip checksum mismatch for {target.name}")
    target.parent.mkdir(parents=True, exist_ok=True)
    # Both native builds can restore the same missing clip. A hard link makes
    # the whole file visible at once and fails if another writer got there first.
    with tempfile.TemporaryDirectory(dir=target.parent) as tmp:
        staged = Path(tmp) / "clip"
        staged.write_bytes(data)
        try:
            os.link(staged, target)
        except FileExistsError:
            if target.is_symlink() or not target.is_file() or digest(target) != expected:
                raise ValueError(f"Conflicting growth clip {target.name}") from None


def restore(pack, files, packs=None):
    slug = pack["slug"]
    if slug not in {"nightlight_pastoral_hd", "milk_pastoral_hd"}:
        raise ValueError(f"Unexpected growth pack {slug}")
    base = DEX / "growth" / slug
    missing = []
    for relative, (member, expected) in files.items():
        target = base / relative
        if (not target.resolve().is_relative_to(base.resolve()) or
                target.suffix not in (".gif", ".webp") or target.is_symlink()):
            raise ValueError(f"Unsafe output {relative}")
        if not target.exists():
            missing.append((target, member, expected))
        elif digest(target) != expected:
            raise ValueError(f"Preserved locally modified file {target}")
    if not missing:
        return
    with tempfile.TemporaryDirectory() as tmp:
        archive = (packs or Path(tmp)) / (slug + ".zip")
        if not packs:
            url = pack["downloadUrl"]
            if not url.startswith("https://github.com/Set0ri/Shelldex/releases/download/"):
                raise ValueError(f"Unexpected download source for {slug}")
            print(f"Restoring mobile clips from {slug}", flush=True)
            with urlopen(url, timeout=120) as response, archive.open("xb") as output:
                shutil.copyfileobj(response, output, length=1024 * 1024)
        if archive.stat().st_size != pack["sizeBytes"] or digest(archive) != pack["sha256"]:
            raise ValueError(f"Pack checksum mismatch for {slug}")
        with ZipFile(archive) as z:
            for target, member, expected in missing:
                install_clip(target, z.read(member), expected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--packs", type=Path, help="Use an existing directory of ShellDex ZIPs offline")
    args = parser.parse_args()
    registry = json.loads((DEX / "registry.json").read_text(encoding="utf-8"))
    catalog = {entry["slug"]: entry for entry in registry["shells"]}
    manifest = json.loads(Path(__file__).with_name("growth-files.json").read_text(encoding="utf-8"))
    for slug, files in manifest.items():
        restore(catalog[slug], files, args.packs)
    print(f"Verified {sum(map(len, manifest.values()))} mobile growth files")
