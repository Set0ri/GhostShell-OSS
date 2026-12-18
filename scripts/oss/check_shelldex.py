"""Check the GhostShell/Shelldex release boundary from a clean app checkout."""
from hashlib import sha256
from pathlib import Path
import json
import re
import subprocess
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[2]


def check(condition, label):
    if not condition:
        raise ValueError(label)


def release(dex=None, downloads=None):
    files = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    for name in files:
        check(not name.startswith(("archive/", "output/", ".codex-attachments/",
                                   "packs/local_imported/", "packs/installed/",
                                   "desktop_electron/renderer/assets/encounters/")), name)
    assets = ROOT / "assets"
    proof = json.loads((assets / "PROVENANCE.json").read_text(encoding="utf8"))
    names = {f[7:] for f in files if f.startswith("assets/") and f != "assets/PROVENANCE.json"}
    check(names == set(proof["assets"]), "Incomplete asset inventory")
    check(len(names) == proof["total_assets"], "Asset count")
    for name, item in proof["assets"].items():
        p = assets / name
        check(p.stat().st_size == item["size_bytes"], name)
        check(sha256(p.read_bytes()).hexdigest() == item["sha256"], name)
    registry = (ROOT / "packs/registry.json").read_bytes()
    check(registry == (assets / "store_previews/registry.json").read_bytes(), "Registry mirror")
    catalog = json.loads(registry)
    slugs = {s["slug"] for s in catalog["shells"]}
    check(len(slugs) == len(catalog["shells"]) == catalog["count"], "Catalog count")
    for row in catalog["shells"]:
        slug = row["slug"]
        check(re.fullmatch(r"[a-z0-9_]+", slug) and row["zipFile"] == "zips/" + slug + ".zip", slug)
        check(re.fullmatch(r"https://(?:raw\.githubusercontent\.com/Set0ri/(?:Shelldex|GhostShell-shell-packs)/[0-9a-f]{40}/zips/|github\.com/Set0ri/(?:Shelldex|GhostShell-shell-packs)/releases/download/shells-[0-9.]+/)" +
                           re.escape(slug + ".zip"), row["downloadUrl"]), slug)
    print(f"Verified {len(names)} assets and {len(slugs)} optional entries")
    if dex is None:
        return
    root = Path(dex)
    check(registry == (root / "registry.json").read_bytes(), "Cross-repository registry")
    retired = json.loads((root / "archive/registry.json").read_text(encoding="utf8"))
    check(slugs.isdisjoint(row["slug"] for row in retired["shells"]), "Retired pack exposed")
    for row in catalog["shells"] + retired["shells"]:
        z = root / row["zipFile"]
        if downloads and "/releases/download/" in row["downloadUrl"]:
            z = Path(downloads) / z.name
        check(z.stat().st_size == row["sizeBytes"], z)
        check(sha256(z.read_bytes()).hexdigest() == row["sha256"], z)
        with zipfile.ZipFile(z) as f:
            check(f.testzip() is None, z)
            check(json.loads(f.read("manifest.json"))["slug"] == row["slug"], z)
            if row["slug"] in slugs:
                check({"idle.gif", "walk.gif", "run.gif"}.issubset(f.namelist()), z)
    print(f"Verified all ZIPs including {len(retired['shells'])} archived packs")


if __name__ == "__main__":
    release(*sys.argv[1:])
