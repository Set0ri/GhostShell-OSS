#!/usr/bin/env python3
"""Compatibility entry point for tools/dev/optimize_and_verify.py."""
from pathlib import Path
from runpy import run_path

_impl = Path(__file__).resolve().parents[2] / "tools/dev/optimize_and_verify.py"
globals().update(run_path(str(_impl), run_name=__name__))
