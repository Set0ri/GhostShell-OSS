"""Package the current Android lineup's craft using the desktop mount measurements."""
import json
import re
import shutil
import sys
from pathlib import Path


def collect(root):
    prints = root / "shared/mobile/prints"
    roster = set()
    for name in ("index.json", "community.json"):
        roster.update(json.loads((prints / name).read_text(encoding="utf-8")))
    renderer = root / "apps/desktop/renderer"
    source = (renderer / "js/physics/air_ride.js").read_text(encoding="utf-8")
    mounts = re.findall(
        r"^  mount\('([a-z0-9-]+)', '([^']+)', ([.0-9]+), \[([0-9, ]+)\], \{([^}]+)\}\);",
        source, re.MULTILINE,
    )
    if not mounts or len(mounts) != source.count("\n  mount("):
        raise ValueError("Check the desktop air ride profile format")
    profiles = {}
    for art, label, width, rect, feet in mounts:
        pixels, height, deck, _ = map(int, rect.split(","))
        for pair in feet.strip().rstrip(",").split(","):
            shell, standing = pair.split(":")
            shell = shell.strip().strip("'")
            if shell not in roster:
                continue
            if shell in profiles:
                raise ValueError("Duplicate ride for " + shell)
            profiles[shell] = dict(art=art, label=label, width=float(width),
                                   ratio=height/pixels, deck=deck/height, standing=float(standing))
    return renderer / "assets/rides", profiles


if __name__ == "__main__":
    art_dir, profiles = collect(Path(__file__).resolve().parents[2])
    out = Path(sys.argv[1]) / "rides"
    out.mkdir(exist_ok=True, parents=True)
    for art in sorted({item["art"] for item in profiles.values()}):
        shutil.copyfile(art_dir / (art + ".webp"), out / (art + ".webp"))
    (out / "index.json").write_text(json.dumps(profiles, sort_keys=True), encoding="utf-8")
    print(f"Bundled air rides for {len(profiles)} Android editions")
