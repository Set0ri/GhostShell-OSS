#!/usr/bin/env python3
"""
Reproducible Rust Builder & Binary Host-Path Sanitizer (`cargo_reproducible.py`).
Author: Set0ri & GhostShell Contributors
License: MIT

Computes explicit `CARGO_ENCODED_RUSTFLAGS` (`\x1f`-delimited, safe for paths with spaces)
remapping local workspace, `$CARGO_HOME`, `$RUSTUP_HOME`, and `$HOME`/`%USERPROFILE%`
prefixes across both native and POSIX slash forms so compiled `.exe`/`.dll`/`.so`/`.rlib`
artifacts contain zero local host user paths (`P1-3` / `RULING-06`).

Usage:
  python scripts/oss/cargo_reproducible.py build --release --bin host_bridge
  python scripts/oss/cargo_reproducible.py test --workspace
  python scripts/oss/cargo_reproducible.py --verify-binaries engine/target/release
"""

from __future__ import annotations

import os
import re
import subprocess
import sys
from pathlib import Path
from typing import Dict, List

REPO_ROOT = Path(__file__).resolve().parents[2]
ENGINE_ROOT = REPO_ROOT / "engine"


def compute_reproducible_rustflags(extra_flags: List[str] | None = None) -> str:
    home = Path.home().resolve()
    cargo_home = Path(os.environ.get("CARGO_HOME") or (home / ".cargo")).resolve()
    rustup_home = Path(os.environ.get("RUSTUP_HOME") or (home / ".rustup")).resolve()

    mappings = [
        (ENGINE_ROOT.resolve(), "/workspace/engine"),
        (REPO_ROOT.resolve(), "/workspace"),
        (cargo_home, "/cargo"),
        (rustup_home, "/rustup"),
        (home, "/user"),
    ]

    flags: List[str] = []
    seen = set()
    for src_path, dst_prefix in mappings:
        variants = {
            str(src_path),
            str(src_path).replace("\\", "/"),
            str(src_path).lower(),
            str(src_path).lower().replace("\\", "/"),
        }
        # Include Windows extended-length UNC prefix `\\?\C:\...` emitted by std::fs::canonicalize / cargo
        raw = str(src_path)
        if os.name == "nt" and not raw.startswith("\\\\?\\"):
            variants.add(f"\\\\?\\{raw}")
            variants.add(f"\\\\?\\{raw.lower()}")
        # Equal-length spellings must keep the same order across Python processes.
        for v in sorted(variants, key=lambda value: (-len(value), value)):
            if v and v not in seen:
                seen.add(v)
                flags.extend(["--remap-path-prefix", f"{v}={dst_prefix}"])

    if extra_flags:
        flags.extend(extra_flags)

    return "\x1f".join(flags)


ELF_AND_MACHO_MAGICS = (
    b"\x7fELF",
    b"\xfe\xed\xfa\xce",
    b"\xfe\xed\xfa\xcf",
    b"\xce\xfa\xed\xfe",
    b"\xcf\xfa\xed\xfe",
    b"\xca\xfe\xba\xbe",
)


def _is_binary_candidate(p: Path, exts: set[str]) -> bool:
    suffix = p.suffix.lower()
    if suffix in exts:
        return True
    if suffix == "" and not p.name.startswith("."):
        try:
            with p.open("rb") as fh:
                head = fh.read(4)
            return head.startswith(ELF_AND_MACHO_MAGICS)
        except OSError:
            return False
    return False


def verify_binary_paths_clean(target_dir: Path) -> int:
    host_re = re.compile(rb"(?:[A-Za-z]:[\\/][Uu]sers[\\/]|/Users/[A-Za-z0-9_.-]+|/home/(?!runner\b)[A-Za-z0-9_.-]+)")
    exts = {".exe", ".dll", ".so", ".dylib"}
    skip_dirs = {"build", "deps", ".fingerprint", "incremental", "examples"}
    scanned = 0
    leaks = []
    if target_dir.is_file():
        candidates = [target_dir]
    else:
        candidates = []
        for root, dirs, files in os.walk(target_dir):
            dirs[:] = [d for d in dirs if d not in skip_dirs]
            for f in files:
                p = Path(root) / f
                if _is_binary_candidate(p, exts):
                    candidates.append(p)
    for p in candidates:
        scanned += 1
        data = p.read_bytes()
        m = host_re.search(data)
        if m:
            leaks.append((p, m.group(0).decode("utf-8", errors="replace")))
    if scanned == 0:
        print(f"[FAIL] Zero binary artifacts found in {target_dir}", file=sys.stderr)
        return 1
    if leaks:
        for p, snippet in leaks:
            print(f"[FAIL] Host path leaked in binary {p}: {snippet!r}", file=sys.stderr)
        return 1
    print(f"[PASS] Verified {scanned} compiled binary artifact(s) in {target_dir} — 0 host paths found.")
    return 0


def main(argv: List[str] | None = None) -> int:
    args = list(sys.argv[1:] if argv is None else argv)
    if args and args[0] == "--print-encoded-rustflags":
        sys.stdout.write(compute_reproducible_rustflags())
        return 0
    if len(args) == 2 and args[0] == "--verify-binaries":
        return verify_binary_paths_clean(Path(args[1]).resolve())

    manifest_dir = ENGINE_ROOT
    build_release_bin: str | None = None
    verify_binaries_dir: Path | None = None
    passthrough: List[str] = []

    i = 0
    while i < len(args):
        a = args[i]
        if a == "--manifest-path" and i + 1 < len(args):
            mp = Path(args[i + 1]).resolve()
            manifest_dir = mp.parent if mp.name.lower() == "cargo.toml" else mp
            i += 2
        elif a == "--build-release-bin" and i + 1 < len(args):
            build_release_bin = args[i + 1]
            i += 2
        elif a == "--verify-binaries" and i + 1 < len(args):
            verify_binaries_dir = Path(args[i + 1]).resolve()
            i += 2
        else:
            passthrough.append(a)
            i += 1

    env: Dict[str, str] = dict(os.environ)
    env["CARGO_ENCODED_RUSTFLAGS"] = compute_reproducible_rustflags()

    if build_release_bin:
        cmd = ["cargo", "build", "--release", "--bin", build_release_bin, *passthrough]
        proc = subprocess.run(cmd, cwd=str(manifest_dir), env=env)
        if proc.returncode != 0:
            return proc.returncode
        if verify_binaries_dir is not None:
            return verify_binary_paths_clean(verify_binaries_dir)
        return 0

    if passthrough:
        proc = subprocess.run(["cargo", *passthrough], cwd=str(manifest_dir), env=env)
        if proc.returncode != 0:
            return proc.returncode

    if verify_binaries_dir is not None:
        return verify_binary_paths_clean(verify_binaries_dir)

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
