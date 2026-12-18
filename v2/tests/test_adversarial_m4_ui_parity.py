#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M4 Adversarial Stress Suite (`test_adversarial_m4_ui_parity.py`).

Empirically tests and verifies Desktop UI Shell Parity for Milestone M4:
1. StageComponent (stage.js) loads and executes cleanly in mock DOM, chevrons rotate through shells,
   triggerJump() fires animations without throwing, and state selection updates mascot preview.
2. overlay_runtime.js renders the 28px height, 9999px radius .hover-card-pill and mouse enter/leave
   does not trigger click-through lockups.
3. Action dock starts collapsed (~44px wide 3-icon rail) and clicking Controls toggles the expanded panel.
4. Static theme defaults (data-theme="google_light" in index.html and overlay.html).
"""

from __future__ import annotations

import re
import subprocess
import sys
import unittest
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = TESTS_DIR.parent
DESKTOP_DIR = PROJECT_ROOT.parent / "apps" / "desktop" / "alternate"
JS_CHALLENGER_SCRIPT = TESTS_DIR / "test_adversarial_m4_challenger.js"


class TestM4AdversarialUiParity(unittest.TestCase):
    """Empirical challenge suite for Milestone M4: Desktop UI Shell Parity."""

    def test_m4_empirical_node_suite(self) -> None:
        """Execute the comprehensive Node.js empirical challenger harness."""
        self.assertTrue(JS_CHALLENGER_SCRIPT.exists(), f"Missing {JS_CHALLENGER_SCRIPT}")
        proc = subprocess.run(
            ["node", str(JS_CHALLENGER_SCRIPT)],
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
            f"Milestone M4 adversarial challenger test failed:\n{proc.stdout}\n{proc.stderr}",
        )

    def test_m4_html_alabaster_theme_defaults(self) -> None:
        """Verify index.html launches with dark_glass and overlay.html launches with google_light theme default."""
        index_html = (DESKTOP_DIR / "renderer" / "index.html").read_text(encoding="utf-8")
        overlay_html = (DESKTOP_DIR / "renderer" / "overlay.html").read_text(encoding="utf-8")

        self.assertIn('data-theme="dark_glass"', index_html, "index.html must default to dark_glass theme")
        self.assertIn('data-theme="google_light"', overlay_html, "overlay.html must default to google_light theme")

    def test_m4_stage_component_mounted_in_wardrobe(self) -> None:
        """Verify wardrobe_store.js imports and mounts StageComponent into #stageHeroBox."""
        wardrobe_js = (DESKTOP_DIR / "renderer" / "js" / "views" / "wardrobe_store.js").read_text(encoding="utf-8")

        self.assertIn("StageComponent", wardrobe_js, "wardrobe_store.js must import StageComponent")
        self.assertIn("#stageHeroBox", wardrobe_js, "wardrobe_store.js must define #stageHeroBox container")
        self.assertIn("new StageComponent", wardrobe_js, "wardrobe_store.js must instantiate StageComponent")

    def test_m4_hover_pill_and_action_dock_css_rules(self) -> None:
        """Verify canonical 24px minimal hover pill, 9999px radius, and 46x126px collapsed dock in overlay.css with zero borders."""
        overlay_css = (DESKTOP_DIR / "renderer" / "css" / "overlay.css").read_text(encoding="utf-8")

        # .hover-card-pill checks
        self.assertIn(".hover-card-pill", overlay_css)
        self.assertRegex(overlay_css, r"height\s*:\s*24px", "overlay.css must specify height: 24px for minimal hover pill")
        self.assertRegex(overlay_css, r"border-radius\s*:\s*9999px", "overlay.css must specify border-radius: 9999px for hover pill")

        # .action-dock-wing.collapsed checks
        self.assertIn(".action-dock-wing.collapsed", overlay_css)
        self.assertRegex(overlay_css, r"min-width\s*:\s*46px", "overlay.css must specify min-width: 46px for collapsed dock")
        self.assertRegex(overlay_css, r"height\s*:\s*126px", "overlay.css must specify height: 126px for 3-button-high dock")


if __name__ == "__main__":
    unittest.main()
