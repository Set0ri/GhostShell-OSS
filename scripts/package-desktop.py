"""Compatibility entry point for tools/release/package-desktop.py."""
from pathlib import Path
from runpy import run_path

_impl = Path(__file__).resolve().parents[1] / "tools/release/package-desktop.py"
globals().update(run_path(str(_impl), run_name=__name__))
