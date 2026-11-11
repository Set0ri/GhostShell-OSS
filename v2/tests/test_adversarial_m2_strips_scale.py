#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M2 Adversarial Stress Suite.

Empirically tests:
1. Desktop scaling stress test (0.1 to 5.0, negative, zero, NaN, division-by-zero, scale compounding).
2. 24fps strip animation stress test (rapid action transitions, keyframe alternation frame 0 reset, steady-state).
3. 404 fallback SVG avatar slicing stress test (verifying 24fps strip classes are NOT re-added on subsequent ticks).
"""

from __future__ import annotations

import subprocess
import sys
import unittest
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
JS_TEST_SCRIPT = TESTS_DIR / "test_adversarial_m2.js"


class TestM2AdversarialStripsScale(unittest.TestCase):
    """Empirical challenge suite for M2: Scale compounding and 24fps strip rendering."""

    def test_m2_empirical_node_suite(self) -> None:
        """Run Node.js empirical stress harness verifying scaling, keyframes, and 404 SVG slicing."""
        self.assertTrue(JS_TEST_SCRIPT.exists(), f"Missing {JS_TEST_SCRIPT}")
        proc = subprocess.run(
            ["node", str(JS_TEST_SCRIPT)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        if proc.stdout:
            sys.stdout.write(proc.stdout)
        if proc.stderr:
            sys.stderr.write(proc.stderr)
        self.assertEqual(
            proc.returncode,
            0,
            f"Milestone M2 adversarial stress test failed:\n{proc.stdout}\n{proc.stderr}",
        )


if __name__ == "__main__":
    unittest.main()
