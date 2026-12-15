"""Restore optional visual test fixtures from a pinned GhostShell source tree."""
import hashlib
import json
from pathlib import Path
import sys
from urllib.request import urlopen

REVISION = "2fa6bea8a086a6669d30dafe180585e9f818e46c"
BASE = f"https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/{REVISION}/docs/media/screenshots/"
GALLERY = Path(__file__).resolve().parents[2] / "docs/media/screenshots"


def restore(local=None):
    entries = json.loads((GALLERY / "manifest.json").read_text(encoding="utf-8"))["assets"]
    for item in entries:
        name = item["file"]
        if Path(name).name != name or Path(name).suffix not in (".webp", ".gif", ".png"):
            raise ValueError(f"Invalid fixture name {name}")
        dest = GALLERY / name
        if dest.exists():
            data = dest.read_bytes()
        elif local:
            data = (Path(local) / name).read_bytes()
        else:
            with urlopen(BASE + name, timeout=30) as response:
                data = response.read(10 * 1024 * 1024)
        if hashlib.sha256(data).hexdigest() != item["sha256"]:
            raise ValueError(f"Gallery checksum mismatch for {name}")
        if not dest.exists():
            with dest.open("xb") as out:
                out.write(data)
    print(f"Verified {len(entries)} gallery assets")


if __name__ == "__main__":
    restore(*sys.argv[1:])
