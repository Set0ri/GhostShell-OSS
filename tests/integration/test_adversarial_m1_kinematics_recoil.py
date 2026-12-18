#!/usr/bin/env python3
"""
Adversarial Stress Test for Milestone M1:
Kinematics, Head-On Recoil, Boundary Pinning, Zero Chatter, and Directional Facing Parity.
"""

from __future__ import annotations

import unittest
from live_harness import LiveHostBridge


class TestAdversarialM1KinematicsRecoil(unittest.TestCase):
    """Adversarial stress testing of M1 collision dynamics and kinematics."""

    def test_multi_companion_simultaneous_bump_cluster(self) -> None:
        """Stress-test 4 companions spawned tightly in a collision cluster."""
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            gy = 1000.0
            # 4 companions packed within 40px
            c0 = bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 480.0, "y": gy})["companion_id"]
            c1 = bridge.call("engine.spawn_companion", {"shell_id": "triple_blade_wanderer", "x": 494.0, "y": gy})["companion_id"]
            c2 = bridge.call("engine.spawn_companion", {"shell_id": "flame_chef", "x": 508.0, "y": gy})["companion_id"]
            c3 = bridge.call("engine.spawn_companion", {"shell_id": "weather_navigator", "x": 520.0, "y": gy})["companion_id"]

            for step in range(90):
                tick = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
                comps = {c["id"]: c for c in tick["companions"]}

                for cid in (c0, c1, c2, c3):
                    self.assertIn(cid, comps, f"Step {step}: Companion {cid} vanished")
                    snap = comps[cid]
                    self.assertTrue(float("-inf") < snap["x"] < float("inf"), f"Non-finite x: {snap['x']}")
                    self.assertTrue(float("-inf") < snap["y"] < float("inf"), f"Non-finite y: {snap['y']}")
                    self.assertTrue(float("-inf") < snap["vx"] < float("inf"), f"Non-finite vx: {snap['vx']}")
                    self.assertTrue(float("-inf") < snap["vy"] < float("inf"), f"Non-finite vy: {snap['vy']}")
                    self.assertLess(abs(snap["vx"]), 1500.0, f"Step {step}: vx exploded: {snap['vx']}")

    def test_companion_pinned_against_boundary_wall_collision(self) -> None:
        """Stress-test collision when one companion is pinned against screen boundary."""
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            gy = 1000.0
            # Left wall boundary: x = 20.0 (near bounds.min_x = 0)
            c_pinned = bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 10.0, "y": gy})["companion_id"]
            c_rammer = bridge.call("engine.spawn_companion", {"shell_id": "antigravity", "x": 28.0, "y": gy})["companion_id"]

            for step in range(60):
                tick = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
                comps = {c["id"]: c for c in tick["companions"]}
                snap_pinned = comps[c_pinned]
                snap_rammer = comps[c_rammer]

                # Pinned companion must remain inside or bounded at min_x
                self.assertGreaterEqual(snap_pinned["x"], -10.0, f"Step {step}: Pinned companion fell through left wall")
                self.assertTrue(float("-inf") < snap_rammer["x"] < float("inf"))
                self.assertTrue(float("-inf") < snap_rammer["vx"] < float("inf"))

    def test_bump_cooldown_eliminates_high_frequency_chatter(self) -> None:
        """Verify head-on bump triggers spring recoil and doesn't oscillate frame-by-frame."""
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            bump = bridge.call("swarm.trigger_bump", {"shell_a": "elastic_captain", "shell_b": "triple_blade_wanderer"})
            self.assertTrue(bump["bumped"])
            self.assertLess(float(bump["post_vx_a"]), 0.0, "Left companion must recoil left")
            self.assertGreater(float(bump["post_vx_b"]), 0.0, "Right companion must recoil right")

            # Tick immediately following bump: must continue separating, not flip back into each other
            tick1 = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
            comps1 = {c["id"]: c for c in tick1["companions"]}
            id_a = bump["id_a"]
            id_b = bump["id_b"]

            snap_a1 = comps1[id_a]
            snap_b1 = comps1[id_b]

            # In tick 1, a is moving left or facing left, b is moving right or facing right
            self.assertTrue(snap_a1["facing_left"], "Companion A recoiling left must face left")
            self.assertFalse(snap_b1["facing_left"], "Companion B recoiling right must face right")

            # Tick for next 15 frames (250ms < 300ms cooldown window): distance must not collapse back into chatter
            for _ in range(15):
                tick_sub = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
                comps_sub = {c["id"]: c for c in tick_sub["companions"]}
                dist = comps_sub[id_b]["x"] - comps_sub[id_a]["x"]
                self.assertGreater(dist, 10.0, "Companions must not stick together or chatter during cooldown")


if __name__ == "__main__":
    unittest.main()
