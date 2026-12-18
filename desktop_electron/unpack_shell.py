"""Extract a verified ShellDex data archive into a fresh staging directory."""
import json
import ntpath
from pathlib import PureWindowsPath
from pathlib import Path
import shutil
import stat
import sys
import zipfile


def reserved(part):
    # Windows device names are unsafe even on a non-Windows build host.
    if hasattr(ntpath, "isreserved"):
        return ntpath.isreserved(part)
    return PureWindowsPath(part).is_reserved()


def unpack(archive, destination, slug):
    destination.mkdir()
    with zipfile.ZipFile(archive) as pack:
        entries = pack.infolist()
        if len(entries) > 10000 or sum(item.file_size for item in entries) > 4 * 1024**3:
            raise ValueError("Pack exceeds extraction limits")
        for item in entries:
            if item.is_dir():
                continue
            parts = item.filename.split("/")
            if any(part in ("", ".", "..") or "\\" in part or ":" in part or
                   part.rstrip(" .") != part or reserved(part) for part in parts):
                raise ValueError("Unsafe pack path")
            target = destination.joinpath(*parts)
            if stat.S_ISLNK(item.external_attr >> 16) or target.suffix.lower() not in {
                ".png", ".gif", ".webp", ".jpg", ".jpeg", ".json", ".toml", ".txt", ".md", ".csv"
            }:
                raise ValueError("Unsupported pack file")
            target.parent.mkdir(parents=True, exist_ok=True)
            with pack.open(item) as source, target.open("xb") as output:
                shutil.copyfileobj(source, output)
    manifest = destination / "manifest.json"
    if manifest.stat().st_size > 4 * 1024**2:
        raise ValueError("Manifest exceeds size limit")
    record = json.loads(manifest.read_text(encoding="utf-8"))
    if record.get("slug") != slug or record.get("schema_version") != 1:
        raise ValueError("Wrong shell or unsupported manifest")
    for action in ("idle", "walk", "run"):
        with (destination / (action + ".gif")).open("rb") as image:
            header = image.read(16)
            # The published Cozy Hoodie idle is a PNG under the legacy idle.gif
            # name. Chromium decodes by content. Keep the verified bytes intact.
            if action == "idle" and header == b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR":
                continue
            if header[:6] not in (b"GIF87a", b"GIF89a"):
                raise ValueError("Missing or invalid " + action)


if __name__ == "__main__":
    unpack(sys.argv[1], Path(sys.argv[2]), sys.argv[3])
