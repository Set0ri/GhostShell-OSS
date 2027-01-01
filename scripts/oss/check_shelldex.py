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


def check_archives(catalog):
    for row in catalog["shells"]:
        slug = row["slug"]
        check(re.fullmatch(r"[a-z0-9_]+", slug) and row["zipFile"] == "zips/" + slug + ".zip", slug)
        # A dated release may be dedicated to one edition, such as Apricot Bloom.
        # A named batch is valid only for the specific release and its published members.
        repository = r"Set0ri/(?:Shelldex|GhostShell-shell-packs)"
        tag = r"shells-[0-9]{4}\.[0-9]{2}\.[0-9]{2}(?:-" + re.escape(slug.replace("_", "-")) + r")?"
        if slug in {"goku", "hinata_24fps", "boa_hancock_amber_dream", "boa_hancock_ink_pond", "ino_yamanaka"}:
            batch = re.escape("shells-2027.01.01-five-editions")
            tag = rf"(?:{tag}|{batch})"
        source = (rf"https://(?:raw\.githubusercontent\.com/{repository}/[0-9a-f]{{40}}/zips/|"
                  rf"github\.com/{repository}/releases/download/{tag}/)")
        check(re.fullmatch(source + re.escape(slug + ".zip"), row["downloadUrl"]), slug)


def release(dex=None, downloads=None):
    files = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode().split("\0")
    for name in files:
        check(not name.startswith(("archive/", "output/", ".codex-attachments/",
                                   "packs/local_imported/", "packs/installed/",
                                   "apps/desktop/renderer/assets/encounters/")), name)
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
    # Older clients use the preview mirror. Current clients read the shared
    # snapshot, which also includes new downloads and built-in companions.
    legacy = json.loads(registry)
    catalog = json.loads((ROOT / "shared/shelldex/registry.json").read_text(encoding="utf8"))
    for source in (legacy, catalog):
        check_archives(source)
        slugs = {s["slug"] for s in source["shells"]}
        check(len(slugs) == len(source["shells"]) == source["count"], "Catalog count")
    published = {s["slug"]: s for s in catalog["shells"]}
    for row in legacy["shells"]:
        current = published.get(row["slug"])
        check(current and all(current[k] == row[k] for k in ("id", "sha256", "sizeBytes", "zipFile")),
              "Legacy pack identity changed: " + row["slug"])
    slugs = set(published)
    print(f"Verified {len(names)} assets and {len(slugs)} optional entries")
    if dex is None:
        return
    root = Path(dex).resolve()
    # Apply the same URL normalization and field allowlist as the app. The
    # public feed also carries starter order, which clients manage locally.
    subprocess.run(["node", "scripts/pull-shelldex.cjs", str(root / "registry.json"), "--check"],
                   cwd=ROOT, check=True)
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
