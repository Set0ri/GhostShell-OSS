"""
Backed-Up Journaled Flat Publisher (`release/sync.py`).

Enforces `Spec v3.2` Section 6.3 + Android/Electron 1:1 Parity:
1. Backs up existing target files from canonical `assets/characters/<slug>/` (or custom
   desktop/android target roots) into `releases/<release_id>/previous/{desktop,android}/`.
2. Stages `.tmp` payloads in both targets; replaces strips/GIFs first and `manifest_24fps_2s.json` LAST.
3. Verifies cross-platform SHA-256 parity across Electron & Android.
4. Automatically rolls back both targets from `previous/` if any write or fault fails mid-sync!
"""

from __future__ import annotations

import json
import os
import shutil
import uuid
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Mapping, Optional

from ..domain.enums import RenderVariant
from ..domain.errors import SyncRollbackError
from ..state.json_store import sha256_file


@dataclass(frozen=True)
class SyncReceipt:
    release_id: str
    desktop_dir: Path
    android_dir: Path
    backup_root: Path
    files_synced: int
    manifest_sha256: str


def _backup_existing_dir(target_dir: Path, backup_dir: Path) -> None:
    backup_dir.mkdir(parents=True, exist_ok=True)
    if not target_dir.exists():
        return
    for item in target_dir.iterdir():
        if item.is_file() and not item.name.endswith(".tmp"):
            shutil.copy2(item, backup_dir / item.name)


def rollback_release_sync(desktop_dir: Path, android_dir: Path, backup_root: Path) -> None:
    """Restores `desktop_dir` and `android_dir` cleanly from `backup_root/{desktop,android}`."""
    for target, sub in ((desktop_dir, "desktop"), (android_dir, "android")):
        b_dir = backup_root / sub
        target.mkdir(parents=True, exist_ok=True)
        for cur in list(target.iterdir()):
            if cur.is_file():
                cur.unlink(missing_ok=True)
        if b_dir.exists():
            for saved in b_dir.iterdir():
                if saved.is_file():
                    shutil.copy2(saved, target / saved.name)


def sync_character_pack_flat(
    *,
    slug: str,
    display_name: str,
    default_variant: RenderVariant,
    action_deliverables: Mapping[str, Mapping[str, object]],
    desktop_root: Path,
    android_root: Path,
    releases_root: Path,
    simulate_crash_after_n_writes: Optional[int] = None,
) -> SyncReceipt:
    """
    Atomically publishes strips, transparent GIFs, dual-set showcase GIFs, and backward-compatible
    `manifest_24fps_2s.json` to both Electron and Android character directories.
    """
    release_id = uuid.uuid4().hex[:12]
    desktop_dir = (desktop_root / slug).resolve()
    android_dir = (android_root / slug).resolve()
    backup_root = (releases_root / slug / release_id / "previous").resolve()

    _backup_existing_dir(desktop_dir, backup_root / "desktop")
    _backup_existing_dir(android_dir, backup_root / "android")

    desktop_dir.mkdir(parents=True, exist_ok=True)
    android_dir.mkdir(parents=True, exist_ok=True)

    # Assemble flat file map: `(dest_filename -> source_path)`
    payload_files: Dict[str, Path] = {}
    manifest_actions: Dict[str, object] = {}

    for action_name, info in sorted(action_deliverables.items()):
        variants_map = info["variants"]  # type: ignore[index]
        active = variants_map[default_variant.value]  # type: ignore[index]
        # Canonical runtime filenames expected by Electron `stage.js` & Android `ShimejiSpriteEngine`
        payload_files[f"{action_name}_strip.png"] = Path(active["strip_256"])
        payload_files[f"{action_name}.gif"] = Path(active["transparent_256"])
        # Also publish explicit dual-set (`pure_cel` & `subtle_motion`) strips/GIFs side-by-side!
        for v_key, v_paths in variants_map.items():  # type: ignore[union-attr]
            payload_files[f"{action_name}__{v_key}__strip_256.png"] = Path(v_paths["strip_256"])
            payload_files[f"{action_name}__{v_key}__24fps_on2s_256.gif"] = Path(v_paths["matted_256"])

        manifest_actions[action_name] = {
            "strip": f"{action_name}_strip.png",
            "gif": f"{action_name}.gif",
            "frames": len(info["durations_ms"]),  # type: ignore[arg-type]
            "durations_ms": list(info["durations_ms"]),  # type: ignore[arg-type]
            "default_variant": default_variant.value,
            "variants": {
                "as_is": f"{action_name}__pure_cel__24fps_on2s_256.gif",
                "with_motion": f"{action_name}__subtle_motion__24fps_on2s_256.gif",
            },
        }

    manifest_bytes = json.dumps(
        {
            "schema": "universal_animation_pipeline_v3.2",
            "slug": slug,
            "display_name": display_name,
            "fps_timeline": 24,
            "cadence": "24fps_on2s",
            "default_variant": default_variant.value,
            "actions": manifest_actions,
        },
        indent=2,
        sort_keys=True,
        ensure_ascii=False,
    ).encode("utf-8")

    writes_done = 0
    try:
        # 1. Stage & atomically replace all strips and GIFs FIRST
        for fname, src_path in sorted(payload_files.items()):
            for target_dir in (desktop_dir, android_dir):
                if simulate_crash_after_n_writes is not None and writes_done >= simulate_crash_after_n_writes:
                    raise RuntimeError("Simulated mid-sync crash fault injection.")
                tmp = target_dir / f"{fname}.tmp"
                shutil.copy2(src_path, tmp)
                os.replace(str(tmp), str(target_dir / fname))
                writes_done += 1

        # 2. Replace `manifest_24fps_2s.json` LAST on both targets
        for target_dir in (desktop_dir, android_dir):
            if simulate_crash_after_n_writes is not None and writes_done >= simulate_crash_after_n_writes:
                raise RuntimeError("Simulated mid-sync crash before manifest commit.")
            m_tmp = target_dir / "manifest_24fps_2s.json.tmp"
            with m_tmp.open("wb") as f:
                f.write(manifest_bytes)
                f.flush()
                os.fsync(f.fileno())
            os.replace(str(m_tmp), str(target_dir / "manifest_24fps_2s.json"))
            writes_done += 1

        # 3. Cross-platform SHA-256 parity check across Electron & Android
        all_names = list(payload_files.keys()) + ["manifest_24fps_2s.json"]
        for fname in all_names:
            d_sha = sha256_file(desktop_dir / fname)
            a_sha = sha256_file(android_dir / fname)
            if d_sha != a_sha:
                raise RuntimeError(f"Cross-platform SHA-256 parity mismatch on {fname}!")

        manifest_sha = sha256_file(desktop_dir / "manifest_24fps_2s.json")
    except Exception as exc:
        rollback_release_sync(desktop_dir, android_dir, backup_root)
        raise SyncRollbackError(
            f"Sync failed for '{slug}' ({exc}); automatically rolled back Electron & Android directories cleanly.",
            details={"release_id": release_id, "writes_before_fault": writes_done},
        ) from exc

    return SyncReceipt(
        release_id=release_id,
        desktop_dir=desktop_dir,
        android_dir=android_dir,
        backup_root=backup_root,
        files_synced=len(payload_files) + 1,
        manifest_sha256=manifest_sha,
    )
