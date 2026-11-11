"""
Universal Model-Agnostic Character Sprite & Dual-Set Animation Pipeline (`Spec v3.2`).

Provides a strongly typed, 4-gate (`G1..G4`), model-agnostic character animation SDK and `uap` CLI
producing both Set A (`pure_cel` / `as_is`) and Set B (`subtle_motion` / `with_motion`) across
multiple resolutions (`128`, `256`, `768`) plus runtime horizontal RGBA strips and transparent GIFs.
"""

from __future__ import annotations

__version__ = "3.2.0"
