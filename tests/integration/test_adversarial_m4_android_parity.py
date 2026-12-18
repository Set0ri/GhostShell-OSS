#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M4 Android UI Parity & Canonical Shell UI Rig Adversarial Suite.

Empirically tests and stress-verifies:
1. StageObserverScreen.kt:
   - 52-shell carousel circular rotation math (forward/backward, wrap-around, unknown ID fallback).
   - Grounded pedestal disc and bobbing coordinate math (zero-divide guard, positive finite scale, alpha).
   - 8-canonical preview states mapping to valid Shimeji engine actions and RPC dispatch.
2. Canonical 2.0 Shell UI Rig Android Default Architecture:
   - Constant-126.dp-high two-tone `wing-shell` (`46x126.dp` darker `spineColumn`: `Talk`, `Vision`,
     8-tooth `Settings` + lighter outward `drawerContainer`: `2x3` `132x126.dp` `visionGrid` & `3x3`
     `172x126.dp` `settingsGrid`, reversing `[drawer, spine]` on `left-wing`, zero resting icon circles).
   - Decoupled L5 Antigravity-style Talk Composer (`chatRow` + `talkComposerLp`) & `micDotView` indicator.
   - L1a Standalone `28x27.dp` borderless sculpted `OverlayNotificationBubbleView` + Message-First `ui.bubble_click`.
   - L2 `OverlaySpeechBubbleController` (`close_message` inside `x`, 3-dot wave, `open_reply` `↩` pill, TTL pause).
   - L3 `OverlayHoverPillController` (`140ms` dwell, Unified Combined Pill, `hover_modal_enabled` toggle).
   - Scenario 1 — Variant B Spatial Solver (`resolveShellChromeLayout`, `>= 18.dp` lateral clearance + portrait fallback).
   - `87px` reference-phone default companion size and canonical presets + `4.8s` `OverlaySnoozeZzzView`.
   - Zero-border policy (`0.dp`) and zero raw Unicode emoji hacks across Android UI & Overlay files.
"""

from __future__ import annotations

import math
import random
import re
import unittest
from pathlib import Path

from live_harness import LiveHostBridge

REPO_ROOT = Path(__file__).resolve().parent.parent
ANDROID_SRC = REPO_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main" / "java" / "com" / "ghostnshell"


class TestMilestone4AndroidUiParityEmpirical(unittest.TestCase):
    """Empirical adversarial test suite for Milestone M4 Android UI Parity & Canonical Shell UI Rig."""

    def test_canonical_50_shells_carousel_rotation_math_and_boundaries(self) -> None:
        """Verify carousel rotation (< and >) cycles cleanly through all 50 shells with no out-of-bounds or zero-division."""
        catalog_kt = (ANDROID_SRC / "engine" / "ShellCatalogData.kt").read_text(encoding="utf-8")
        stage_kt = (ANDROID_SRC / "ui" / "StageObserverScreen.kt").read_text(encoding="utf-8")

        shell_ids = re.findall(r'ShellRecord\("([^"]+)"', catalog_kt)
        self.assertEqual(len(shell_ids), 50, f"Expected exactly 50 canonical shells in ShellCatalogData.kt, got {len(shell_ids)}")
        self.assertEqual(len(set(shell_ids)), 50, "All 50 canonical shell IDs must be unique")

        self.assertTrue({"mother", "kaajal"} <= set(shell_ids))
        self.assertIn("rotateShellSelection", stage_kt)
        self.assertIn("(currentIdx + direction + allShellsList.size) % allShellsList.size", stage_kt)
        self.assertIn(".coerceAtLeast(0)", stage_kt)

        current_idx = 0
        visited_forward = [shell_ids[current_idx]]
        for _ in range(1, len(shell_ids)):
            current_idx = (current_idx + 1 + len(shell_ids)) % len(shell_ids)
            visited_forward.append(shell_ids[current_idx])

        self.assertEqual(len(set(visited_forward)), 50, "Forward rotation must visit all 50 distinct shells")
        current_idx = (current_idx + 1 + len(shell_ids)) % len(shell_ids)
        self.assertEqual(current_idx, 0, "50 forward steps must wrap back to index 0")

        current_idx = 0
        next_idx = (current_idx - 1 + len(shell_ids)) % len(shell_ids)
        self.assertEqual(next_idx, 49, "Backward rotation from 0 must wrap around to index 49 (zoro)")
        self.assertEqual(shell_ids[next_idx], "zoro")

        for edge_id in ["", "unknown_shell_xyz", "null", "MISSING_SHELL", "   "]:
            try:
                idx = shell_ids.index(edge_id)
            except ValueError:
                idx = -1
            coerced_idx = max(0, idx)
            self.assertEqual(coerced_idx, 0, f"Unknown shell '{edge_id}' must safely coerce to index 0")
            next_fwd = (coerced_idx + 1 + len(shell_ids)) % len(shell_ids)
            next_bwd = (coerced_idx - 1 + len(shell_ids)) % len(shell_ids)
            self.assertTrue(0 <= next_fwd < len(shell_ids))
            self.assertTrue(0 <= next_bwd < len(shell_ids))

        random.seed(42)
        idx = 0
        for _ in range(2000):
            step = random.choice([-1, 1])
            idx = (idx + step + len(shell_ids)) % len(shell_ids)
            self.assertTrue(0 <= idx < len(shell_ids))
            self.assertIsNotNone(shell_ids[idx])

    def test_pedestal_disc_bobbing_coordinates_and_zero_division_resilience(self) -> None:
        """Verify pedestal disc bobbing and scale animations calculate coordinates without crashing or dividing by zero."""
        stage_kt = (ANDROID_SRC / "ui" / "StageObserverScreen.kt").read_text(encoding="utf-8")

        self.assertIn('"FloatPedestal"', stage_kt)
        self.assertIn("initialValue = -5f", stage_kt)
        self.assertIn("targetValue = 5f", stage_kt)
        self.assertIn("targetValue = if (isPedestalJumping) -45f else 0f", stage_kt)
        self.assertIn("pedestalRotation += 360f", stage_kt)
        self.assertIn("1f - (floatOffset / 60f).coerceIn(-0.06f, 0.06f)", stage_kt)

        test_offsets = [-5.0, -2.5, 0.0, 2.5, 5.0, -100.0, 100.0, 1e-7, -1e-7, 0.0]
        for _ in range(500):
            test_offsets.append(random.uniform(-10.0, 10.0))

        for offset in test_offsets:
            raw_clamp = max(-0.06, min(0.06, offset / 60.0))
            scale_idle = 1.0 - raw_clamp
            self.assertFalse(math.isnan(scale_idle))
            self.assertFalse(math.isinf(scale_idle))
            self.assertGreater(scale_idle, 0.0)
            self.assertTrue(0.939 <= scale_idle <= 1.061)
            for jump in [0.0, -45.0]:
                trans_y = offset + jump
                self.assertFalse(math.isnan(trans_y))
                self.assertFalse(math.isinf(trans_y))

    def test_eight_state_preview_dropdown_mapping_and_rpc_dispatch(self) -> None:
        """Verify the 8 canonical preview states in StageObserverScreen map cleanly to Shimeji actions and dispatch via RPC."""
        stage_kt = (ANDROID_SRC / "ui" / "StageObserverScreen.kt").read_text(encoding="utf-8")
        catalog_kt = (ANDROID_SRC / "engine" / "ShellCatalogData.kt").read_text(encoding="utf-8")

        expected_states = [
            ("Stand", "resting"),
            ("Walk", "walking"),
            ("Run", "running"),
            ("Jump", "jumping"),
            ("Sit", "sitting"),
            ("Sleep", "sleeping"),
            ("ClimbWall", "climbing"),
            ("Cheer", "cheering"),
        ]

        self.assertIn("eightPreviewStates", stage_kt)
        for action_id, label in expected_states:
            self.assertIn(f'"{action_id}" to "{label}"', stage_kt)
            self.assertIn(f'ShimejiActionDef("{action_id}"', catalog_kt)

        with LiveHostBridge(no_default_spawn=False) as bridge:
            world = bridge.call("engine.get_world_state")
            comps = world.get("companions", [])
            self.assertTrue(len(comps) > 0, "Expected at least 1 spawned companion")
            cid = comps[0]["companion_id"]

            for action_id, _ in expected_states:
                res = bridge.call("ui.companion_control", {"companion_id": cid, "command": "set_action", "action": action_id})
                self.assertTrue(res.get("ok", False), f"RPC ui.companion_control failed for action {action_id}")
                self.assertEqual(res.get("action"), action_id, f"RPC response did not update action to {action_id}")

    def test_shared_wing_shell_and_8_tooth_gear(self) -> None:
        """Verify tray rendering, dimensions and touch targets against shared mobile code."""
        tray_kt = (ANDROID_SRC / "overlay" / "OverlayTrayBuilder.kt").read_text(encoding="utf-8")
        icons_kt = (ANDROID_SRC / "overlay" / "OverlayVectorIcons.kt").read_text(encoding="utf-8")
        shared = REPO_ROOT.parent / "shared/android/com/ghostnshell/mobile"
        glyphs = (REPO_ROOT.parent / "apps/android/src/main/kotlin/com/ghostnshell/mobile/TrayGlyph.kt").read_text()
        self.assertIn("TrayDrawing", icons_kt)
        self.assertIn("Glyph.SETTINGS -> TrayGlyph.TOOLS", icons_kt)
        self.assertIn('TOOLS("settings", ShellPaths.TOOLS)', glyphs)
        paths = (shared / "ShellPaths.kt").read_text()
        # The eight teeth now come from the shared SVG's outer and inner arcs.
        gear = paths.split('const val TOOLS = "', 1)[1].split('"', 1)[0]
        self.assertEqual(gear.count("A9.65 9.65"), 8)
        self.assertEqual(gear.count("A7.25 7.25"), 8)
        for glyph in ["SIGNATURE", "MOON", "TREAT", "SCAN", "CLIP", "REPLY_LEFT", "NOTIF_BUBBLE"]:
            self.assertIn(glyph, icons_kt)

        metrics = (REPO_ROOT.parent / "apps/android/src/main/kotlin/com/ghostnshell/mobile/TrayMetrics.kt").read_text()
        self.assertIn("TARGET = 48", metrics)
        for symbol, expr in [("HEIGHT", "3 * TARGET + 18"), ("SPINE", "TARGET + 8"),
                             ("VISION", "2 * TARGET + 18"), ("SETTINGS", "3 * TARGET + 20")]:
            self.assertIn(f"{symbol} = {expr}", metrics)
            self.assertIn(f"TrayMetrics.{symbol} * dp", tray_kt)
        for spine_tip in ['"Chat"', '"Vision & Capture"', '"Shell tools"']:
            self.assertIn(spine_tip, tray_kt)
        for vis_item in ['"Voice input"', '"Snap Screenshot"', '"Attach File"', '"Live Share"', '"Record Clip"', '"Scan Screen"']:
            self.assertIn(vis_item, tray_kt)
        for set_item in ['"Signature"', '"Pin"', '"Snooze"', 'Size · ', '"Living Light: ON"', '"Switch Theme"', '"Drop Treat"', '"Center"', '"Recall"']:
            self.assertIn(set_item, tray_kt)

        # Left-wing reverses [drawerContainer, spineColumn] child order and resting tiles have background = null
        self.assertIn("wingShellBar.addView(drawerContainer)", tray_kt)
        self.assertIn("wingShellBar.addView(spineColumn)", tray_kt)
        self.assertIn("background = null", tray_kt)

    def test_decoupled_talk_composer_mic_dot_and_2_0_chrome_contract(self) -> None:
        """Verify decoupled L5 Talk Composer, micDotView, Variant B solver, Android size defaults, hover modal, and 4.8s snooze Zzz."""
        tray_kt = (ANDROID_SRC / "overlay" / "OverlayTrayBuilder.kt").read_text(encoding="utf-8")
        wings_kt = (ANDROID_SRC / "overlay" / "OverlaySatelliteWings.kt").read_text(encoding="utf-8")
        service_kt = (ANDROID_SRC / "overlay" / "GhostOverlayService.kt").read_text(encoding="utf-8")
        cascade_rs = (REPO_ROOT.parent / "engine/crates/ghostnshell-persistence/src/settings_cascade.rs").read_text(encoding="utf-8")
        settings_ui_kt = (ANDROID_SRC / "ui" / "SettingsCascadeScreen.kt").read_text(encoding="utf-8")

        # micDotView reactive indicator
        self.assertIn("lateinit var micDotView: View", tray_kt)
        self.assertIn("val updateMic: (Boolean) -> Unit = { listening ->", tray_kt)
        self.assertIn("micDotView.visibility = if (listening) View.VISIBLE else View.GONE", tray_kt)

        # Standalone L1a OverlayNotificationBubbleView + L2 close_message & open_reply + L3 Hover Pill + Variant B solver + 4.8s Zzz
        self.assertIn("class OverlayNotificationBubbleView", tray_kt)
        self.assertIn("resolveShellChromeLayout", wings_kt)
        self.assertIn("minLateralClearancePx = (18 * dp).toInt()", wings_kt)
        self.assertIn("class OverlayHoverPillController", wings_kt)
        self.assertIn("class OverlaySnoozeZzzView", wings_kt)
        self.assertIn('"close_message"', service_kt)
        self.assertIn('"open_reply"', service_kt)
        self.assertIn("talkComposerLp", service_kt)

        sizing = (REPO_ROOT.parent / "apps/android/src/main/kotlin/com/ghostnshell/mobile/ShellSizing.kt").read_text()
        self.assertIn("const val TINY = .18f", sizing)
        self.assertIn("const val DEFAULT = 87f / (CELL_DP * (420f / 160f))", sizing)
        self.assertIn("listOf(TINY, DEFAULT, REFERENCE, .725f)", sizing)
        # The host bridge runs with desktop defaults. Check the Android branch
        # and the Compose fallbacks used before the first settings response.
        self.assertIn('if cfg!(target_os = "android") {', cascade_rs)
        self.assertIn("87.0 / (120.0 * (420.0 / 160.0))", cascade_rs)
        self.assertRegex(cascade_rs, r"fn default_secondary_size_scale\(\) -> f32 \{\s*default_primary_size_scale\(\)")
        for field in ("primary_size_scale", "secondary_size_scale"):
            self.assertIn(f"{field}: default_{field}()", cascade_rs)
            self.assertIn(f'numDouble("{field}", ShellSizing.DEFAULT.toDouble())', settings_ui_kt)
        self.assertIn("hover_modal_enabled: default_true_bool()", cascade_rs)
        self.assertIn('ws.bool("hover_modal_enabled", true)', service_kt)
        self.assertIn('"Show on hover"', settings_ui_kt)
        self.assertIn("ShellSizing.presets.map", settings_ui_kt)

    def test_zero_border_and_zero_raw_unicode_glyph_policy_in_android(self) -> None:
        """Verify Android UI and Overlay packages strictly comply with zero borders and zero raw Unicode triangle/emoji hacks."""
        checked_files = [
            ANDROID_SRC / "ui" / "StageObserverScreen.kt",
            ANDROID_SRC / "ui" / "SettingsCascadeScreen.kt",
            ANDROID_SRC / "overlay" / "OverlayTrayBuilder.kt",
            ANDROID_SRC / "overlay" / "OverlaySatelliteWings.kt",
            ANDROID_SRC / "overlay" / "OverlayVectorIcons.kt",
            ANDROID_SRC / "overlay" / "GhostOverlayService.kt",
        ]
        for path in checked_files:
            content = path.read_text(encoding="utf-8")
            border_matches = re.findall(r"\.border\([^)]+\)", content)
            self.assertEqual(len(border_matches), 0, f"{path.name} has illegal .border(...) modifier: {border_matches}")
            self.assertNotIn('text = "▼"', content, f"{path.name} must use crisp vector icon instead of raw Unicode triangle")


if __name__ == "__main__":
    unittest.main()
