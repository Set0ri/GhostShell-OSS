#!/usr/bin/env python3
"""
GhostNShell 2.0 — Shell UI Feel & Motion Rig Test Suite Wrapper (`test_shell_ui_rig.py`).

Executes `apps/shell_ui_rig/test_rig.mjs` via Node.js to validate:
- 7-State Per-Companion FSM, Attentive Hold, `< 5px` click vs `>= 5px` grab, and Notification Backoff
- 108-Case Spatial Constraint Solver (`9 zones × 4 scales × 3 viewports`, 0 px Talk Bar / Wing overlap)
- Zero-Moonwalk Kinematics & Fling/Toss Physics
- Preset CRUD HTTP Server + Path-Traversal Security + SSE Hot-Reload
- Zero-Border (`border: none !important;`), Liquid-Glass `blur(24px)`, and Zero-Emoji Lint
"""

from __future__ import annotations

import shutil
import subprocess
import unittest
from pathlib import Path

GHOST_V2_ROOT = Path(__file__).resolve().parent.parent
RIG_TEST_MJS = GHOST_V2_ROOT.parent / "apps" / "desktop" / "shell_ui_rig" / "test_rig.mjs"


class TestShellUiRig(unittest.TestCase):
    def test_shell_ui_rig_suite_passes(self) -> None:
        self.assertTrue(RIG_TEST_MJS.is_file(), f"Missing {RIG_TEST_MJS}")
        node_bin = shutil.which("node")
        self.assertIsNotNone(node_bin, "Node.js binary is required to run test_rig.mjs")
        proc = subprocess.run(
            [node_bin, str(RIG_TEST_MJS)],
            cwd=str(GHOST_V2_ROOT),
            capture_output=True,
            text=True,
            timeout=30,
        )
        self.assertEqual(
            proc.returncode,
            0,
            f"test_rig.mjs failed (rc={proc.returncode}):\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}",
        )
        self.assertIn("SHELL_UI_RIG_TESTS_PASSED", proc.stdout)


if __name__ == "__main__":
    unittest.main()
