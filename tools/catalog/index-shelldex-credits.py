"""Index verified public ZIP manifests for offline desktop cards. No artwork is copied."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import zipfile

root = Path(__file__).resolve().parents[2]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("folders", type=Path, nargs="+", help="Folders holding published shell ZIPs")
parser.add_argument("--check", action="store_true")
args = parser.parse_args()
catalog = json.loads((root / "shared/shelldex/registry.json").read_text())
output = root / "desktop_electron/shelldex_credits.json"
index = {}


def samples(z, actions):
    """Pin four small GIF payloads by offset and hash. Never store artwork here."""
    preferred = ["wave", "walk", "jump", "special", "cheer", "sleep", "run", "balloon", "climb"]
    result = {}
    with open(z.filename, "rb") as source:
        keys = [k for k in dict.fromkeys(preferred + actions) if k in actions and k != "idle"]
        for key in sorted(keys, key=lambda k: z.getinfo(k + ".gif").compress_size > 768 * 1024):
            info = z.getinfo(key + ".gif")
            if info.compress_size > 1536 * 1024:
                continue
            if (info.file_size > 2 * 1024**2
                    or info.compress_type not in (zipfile.ZIP_DEFLATED, zipfile.ZIP_STORED)):
                continue
            # Local headers may have different extra fields than the central directory.
            source.seek(info.header_offset + 26)
            name_len, extra_len = struct.unpack("<HH", source.read(4))
            offset = source.seek(name_len + extra_len, 1)
            data = source.read(info.compress_size)
            if not z.read(info).startswith((b"GIF87a", b"GIF89a")):
                continue
            result[key] = dict(offset=offset, size=len(data), deflated=info.compress_type == zipfile.ZIP_DEFLATED,
                               sha256=hashlib.sha256(data).hexdigest())
            if len(result) == 4:
                break
    return result


for row in catalog["shells"]:
    slug = row["slug"]
    if not re.fullmatch(r"[a-z0-9_]+", slug):
        raise ValueError("Invalid pack ID")
    filename = slug + ".zip"
    archive = next((p / filename for p in args.folders if (p / filename).is_file()), None)
    if not archive or archive.stat().st_size != row["sizeBytes"]:
        raise ValueError(f"Missing or incomplete {filename}")
    digest = hashlib.sha256()
    with archive.open("rb") as stream:
        for chunk in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(chunk)
    if digest.hexdigest() != row["sha256"]:
        raise ValueError(f"Wrong revision of {filename}")
    with zipfile.ZipFile(archive) as z:
        if z.getinfo("manifest.json").file_size > 4 * 1024**2:
            raise ValueError("Manifest too large")
        manifest = json.loads(z.read("manifest.json"))
        if manifest.get("slug") != slug or manifest.get("license") != row.get("license"):
            raise ValueError(f"Conflicting credits in {filename}")
        # Root clips exclude subfolders, transitions and duplicate WebP encodings.
        files = {f for f in z.namelist() if re.fullmatch(r"[a-z0-9][a-z0-9_-]{0,79}\.gif", f)}
        sprites = set(manifest.get("sprites", {}).values())
        actions = sorted(f[:-4] for f in (files & sprites if sprites else files))
        previews = samples(z, actions)
    generation = manifest.get("generation", {})
    credits = {k: generation[k] for k in ("generated_by", "generated_on", "image_model",
               "image_tool", "animation_pipeline") if isinstance(generation.get(k), str)}
    tags = [t for t in manifest.get("role_tags", []) if isinstance(t, str) and t not in ("imported", "local")]
    index[row["sha256"]] = dict(slug=slug, generation=credits, date=manifest.get("date"),
                                 tags=tags, actions=actions, samples=previews)
text = "{\n" + ",\n".join("  " + json.dumps(k) + ": " + json.dumps(v, ensure_ascii=False)
                         for k, v in index.items()) + "\n}\n"
if args.check:
    if output.read_text(encoding="utf-8") != text:
        raise SystemExit("ShellDex credits need updating")
else:
    output.write_text(text, encoding="utf-8")
print(f"{len(index)} verified edition records, {sum(len(x['actions']) for x in index.values())} actions, "
      f"{sum(len(x['samples']) for x in index.values())} previews")
