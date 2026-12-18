#!/usr/bin/env python3
"""Compatibility entry point for tools/dev/cargo_reproducible.py."""
from pathlib import Path
from runpy import run_path

_impl = Path(__file__).resolve().parents[2] / "tools/dev/cargo_reproducible.py"
globals().update(run_path(str(_impl), run_name=__name__))
