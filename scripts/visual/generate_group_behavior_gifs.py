#!/usr/bin/env python3
"""Compatibility entry point for tools/dev/generate_group_behavior_gifs.py."""
from pathlib import Path
from runpy import run_path

_impl = Path(__file__).resolve().parents[2] / "tools/dev/generate_group_behavior_gifs.py"
globals().update(run_path(str(_impl), run_name=__name__))
