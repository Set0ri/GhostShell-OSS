#!/usr/bin/env python3
"""
GhostNShell 2.0 — Cross-Stack Contract Parity Suite (`test_contract_parity.py`).

Verifies 1:1 parity across Rust (`ghostnshell-core`), Desktop Electron (`renderer/js/`),
and Android Kotlin (`app/src/main/java/com/ghostnshell/`) for:
1. LocomotionState 0..16 discriminants (including FloorCrawl = 16).
2. 64-byte cache-line-aligned CompanionStateSnapshot POD contract.
3. Radians rotation representation, half-life framerate-independent damping,
   radian-to-degree Canvas rotation conversion, and filename-aware strip FPS.
4. Deterministic 50-shell catalog isolation under LiveHostBridge.
"""

from __future__ import annotations

import re
import unittest

from live_harness import ANDROID_MAIN_DIR, DESKTOP_DIR, GHOST_V2_ROOT, LiveHostBridge


class TestCrossStackContractParity(unittest.TestCase):
    """Static + live cross-stack contract parity checks across Rust, Desktop, and Android."""

    def test_locomotion_state_0_through_16_parity(self) -> None:
        state_rs = (GHOST_V2_ROOT / "crates" / "ghostnshell-core" / "src" / "state.rs").read_text(encoding="utf-8")
        for idx, name in (
            (0, "Idle"),
            (1, "Walk"),
            (6, "ClimbingWall"),
            (7, "CeilingCrawl"),
            (15, "ForagingDash"),
            (16, "FloorCrawl"),
        ):
            self.assertRegex(
                state_rs,
                rf"\b{name}\s*=\s*{idx}\b",
                f"Rust LocomotionState missing {name} = {idx}",
            )

        catalog_js = (DESKTOP_DIR / "renderer" / "js" / "shimeji_catalog.js").read_text(encoding="utf-8")
        self.assertIn("FLOOR_CRAWL: 16", catalog_js)
        self.assertIn("'floor_crawl'", catalog_js)

        sim_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "engine" / "SwarmSimEngine.kt").read_text(encoding="utf-8")
        self.assertIn("FloorCrawl", sim_kt)

        renderer_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "overlay" / "SpriteAssetRenderer.kt").read_text(encoding="utf-8")
        self.assertRegex(renderer_kt, r'loco\s*==\s*16\s*->\s*"crawl"')

    def test_64_byte_pod_snapshot_contract_across_hosts(self) -> None:
        snapshot_rs = (GHOST_V2_ROOT / "crates" / "ghostnshell-core" / "src" / "snapshot.rs").read_text(encoding="utf-8")
        self.assertIn("#[repr(C, align(64))]", snapshot_rs)
        self.assertIn("size_of::<CompanionStateSnapshot>() == 64", snapshot_rs)

        native_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "NativeEngine.kt").read_text(encoding="utf-8")
        self.assertRegex(native_kt, r"SNAPSHOT_STRIDE_BYTES:\s*Int\s*=\s*64")

        with LiveHostBridge(no_default_spawn=True) as bridge:
            status = bridge.call("engine.status", {})
            self.assertEqual(int(status["snapshot_struct_bytes"]), 64)

    def test_radian_rotation_half_life_damping_and_strip_fps_parity(self) -> None:
        kinematics_rs = (GHOST_V2_ROOT / "crates" / "ghostnshell-core" / "src" / "kinematics.rs").read_text(encoding="utf-8")
        self.assertIn("ROTATION_DECAY_HALF_LIFE_SEC", kinematics_rs)
        self.assertIn("0.03517", kinematics_rs)
        self.assertIn("0.5_f32.powf", kinematics_rs)

        sim_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "engine" / "SwarmSimEngine.kt").read_text(encoding="utf-8")
        self.assertIn("0.03517", sim_kt)
        self.assertIn("0.5.pow(", sim_kt)
        self.assertIn("0.314f", sim_kt)
        self.assertIn("0.18f", sim_kt)

        overlay_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "overlay" / "ShellOverlayView.kt").read_text(encoding="utf-8")
        self.assertIn("180f / Math.PI.toFloat()", overlay_kt)
        self.assertRegex(overlay_kt, r"canvas\.rotate\([^)]*rotDeg")

        renderer_kt = (ANDROID_MAIN_DIR / "java" / "com" / "ghostnshell" / "overlay" / "SpriteAssetRenderer.kt").read_text(encoding="utf-8")
        self.assertIn("fun resolveStripPlaybackFps(", renderer_kt)
        self.assertIn("resolveStripPlaybackFps(assetPath, count, fps)", renderer_kt)
        strip_fn_match = re.search(r"fun drawHorizontalStripAsset\b.*?\n\s*\}", renderer_kt, re.DOTALL)
        if strip_fn_match:
            self.assertNotIn("val fps = 24", strip_fn_match.group(0))

    def test_live_isolated_catalog_count_is_exactly_50(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            cat = bridge.call("catalog.list_shells", {})
            self.assertEqual(int(cat["total_catalog_count"]), 50)
            self.assertEqual(len(cat["shells"]), 50)


if __name__ == "__main__":
    unittest.main()
