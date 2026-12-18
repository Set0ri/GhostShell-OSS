"""Compatibility entry point for tools/release/package-desktop.py."""
from pathlib import Path
from runpy import run_path
import sys

_impl = Path(__file__).resolve().parents[1] / "tools/release/package-desktop.py"
sys.path.insert(0, str(_impl.parent))
globals().update(run_path(str(_impl), run_name=__name__))
