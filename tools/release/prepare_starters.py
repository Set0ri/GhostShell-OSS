"""Prepare the pinned offline GIF starters for desktop, Android and iOS builds."""

import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import tempfile
import urllib.request
import zipfile


ROOT = Path(__file__).resolve().parents[2]
CHARACTERS = ROOT / "assets/characters"
STARTERS = {"mother": 114, "kaajal": 118}
ARCHIVE = "mother-kaajal-starters.zip"
URL = "https://github.com/Set0ri/Shelldex/releases/download/shells-2026.12.19/" + ARCHIVE
SHA256 = "ab9d0f1aadb71a1fec7892e48a594fdc6db9d8bd980e70d6f642edb957762c8a"
SIZE = 93815665


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            sha.update(chunk)
    return sha.hexdigest()


def inventory():
    files = {}
    for slug, count in STARTERS.items():
        manifest = json.loads((CHARACTERS / slug / "manifest.json").read_text(encoding="utf-8"))
        checks = manifest["checksums"]
        if (manifest["slug"] != slug or len(checks) != count or
                set(manifest["sprites"].values()) != set(checks)):
            raise ValueError("Incomplete starter manifest for " + slug)
        for name, sha in checks.items():
            if not re.fullmatch(r"[a-z0-9_]+\.gif", name) or not re.fullmatch(r"[a-f0-9]{64}", sha):
                raise ValueError("Invalid starter file for " + slug)
            files[slug + "/" + name] = sha
    return files


def download(target):
    print("Preparing Mother and Kaajal from Shelldex (94 MB)", flush=True)
    with urllib.request.urlopen(URL, timeout=120) as response, target.open("xb") as dest:
        remaining = SIZE
        while remaining:
            chunk = response.read(min(1024 * 1024, remaining))
            if not chunk:
                raise ValueError("Incomplete starter archive")
            dest.write(chunk)
            remaining -= len(chunk)
        if response.read(1):
            raise ValueError("Oversized starter archive")


def prepare():
    files = inventory()
    missing = []
    for name, sha in files.items():
        path = CHARACTERS / name
        if path.is_symlink() or path.parent.is_symlink():
            raise ValueError("Unexpected link in starter path " + name)
        if not path.exists():
            missing.append(name)
        elif digest(path) != sha:
            raise ValueError("Preserve or move the modified starter before rebuilding: " + name)
    if not missing:
        return files

    with tempfile.TemporaryDirectory(prefix="ghostshell-starters-") as tmp:
        archive = Path(os.environ.get("GHOSTSHELL_STARTER_ZIP", ROOT.parent / "Shelldex/zips" / ARCHIVE))
        if not archive.exists() and "GHOSTSHELL_STARTER_ZIP" not in os.environ:
            archive = Path(tmp) / ARCHIVE
            download(archive)
        if archive.stat().st_size != SIZE or digest(archive) != SHA256:
            raise ValueError("Starter download failed size or SHA-256 verification")
        with zipfile.ZipFile(archive) as pack:
            if sorted(pack.namelist()) != sorted(files):
                raise ValueError("Unexpected starter archive contents")
            for name in missing:
                path = CHARACTERS / name
                with pack.open(name) as source:
                    data = source.read()
                if hashlib.sha256(data).hexdigest() != files[name]:
                    raise ValueError("Starter GIF checksum failed for " + name)
                # Use a complete temporary file and never replace an existing drawing.
                with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as output:
                    output.write(data)
                temporary = Path(output.name)
                try:
                    try:
                        os.link(temporary, path)
                    except FileExistsError:
                        if digest(path) != files[name]:
                            raise
                finally:
                    temporary.unlink()
    return files


def bundle(app):
    for name in prepare():
        shutil.copyfile(CHARACTERS / name, app / "assets/characters" / name)


if __name__ == "__main__":
    print(f"Verified {len(prepare())} offline starter GIFs")
