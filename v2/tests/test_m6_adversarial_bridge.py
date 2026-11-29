#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live Adversarial Boundary & Concurrency Stress Suite (`test_m6_adversarial_bridge.py`).

Exercises live `host_bridge` epsilon boundaries around `48/160/320/640px` foveated perception,
live `<5.0px` vs `>=5.0px` 360-degree pointer vectors + `cancelled` release, and 100-request
consecutive `bridge.js` stdio stress + deep nested JSON + malformed TTLs (zero mock math).
"""

from __future__ import annotations

import json
import math
import subprocess
import unittest

from live_harness import BRIDGE_JS, NODE_BIN, LiveHostBridge


class TestLiveM6AdversarialBoundariesAndBridgeStress(unittest.TestCase):
    """Live adversarial boundary probes on `host_bridge` and `bridge.js`."""

    def test_live_foveated_48_160_320_640px_epsilon_boundaries(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            gy = 1080.0
            root = bridge.call("engine.spawn_companion", {"shell_id": "antigravity", "x": 100.0, "y": gy})["companion_id"]
            probes = [
                ("aria", 147.9, "contact"),                  # 47.9px <= 48.0
                ("kaori", 148.1, "near"),                    # 48.1px > 48.0
                ("elemental_champion", 259.9, "near"),       # 159.9px <= 160.0
                ("loose_cannon", 260.1, "social"),           # 160.1px > 160.0
                ("chronobreak_scout", 419.9, "social"),      # 319.9px <= 320.0
                ("impact_brawler", 420.1, "peripheral"),     # 320.1px > 320.0
                ("hex_sheriff", 739.9, "peripheral"),        # 639.9px <= 640.0
                ("gilded_stateswoman", 740.2, None),         # 640.2px > 640.0
            ]
            spawned = [(bridge.call("engine.spawn_companion", {"shell_id": sid, "x": px, "y": gy})["companion_id"], tier) for sid, px, tier in probes]

            # Tick tiny dt (0.0005s) so positions stay within < 0.05px of exact boundary
            tick = bridge.call("engine.tick", {"dt_seconds": 0.0005})
            fov = next(c for c in tick["companions"] if c["id"] == root)["foveated_neighbors"]

            for cid, expected_tier in spawned:
                if expected_tier is None:
                    for tier_name, entries in fov.items():
                        self.assertNotIn(cid, [e["id"] for e in entries], f"Companion {cid} leaked into {tier_name}")
                else:
                    self.assertIn(cid, [e["id"] for e in fov[expected_tier]], f"Companion {cid} missing from {expected_tier}: {fov}")

    def test_live_angular_pointer_threshold_and_cancelled_drag_zero_velocity(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            cid = bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 600.0, "y": 600.0})["companion_id"]

            for deg in (0, 45, 135, 225, 315):
                rad = math.radians(deg)
                # 4.90px -> strictly Click (< 5.0px)
                bridge.call("ui.pointer_down", {"companion_id": cid, "x": 600.0, "y": 600.0})
                mv_c = bridge.call(
                    "ui.pointer_move",
                    {"companion_id": cid, "x": 600.0 + 4.90 * math.cos(rad), "y": 600.0 + 4.90 * math.sin(rad)},
                )
                self.assertFalse(mv_c["is_dragging"], f"4.90px at {deg} deg falsely triggered drag")
                up_c = bridge.call("ui.pointer_up", {"companion_id": cid})
                self.assertIn(up_c["event"], ("TrayOpened", "ButtonTrayOpened", "UiClosed"))

                # 5.10px -> strictly Drag (>= 5.0px), then `cancelled: True` -> zero velocity!
                bridge.call("ui.pointer_down", {"companion_id": cid, "x": 600.0, "y": 600.0})
                mv_g = bridge.call(
                    "ui.pointer_move",
                    {
                        "companion_id": cid,
                        "x": 600.0 + 5.10 * math.cos(rad),
                        "y": 600.0 + 5.10 * math.sin(rad),
                        "world_x": 640.0,
                        "world_y": 560.0,
                    },
                )
                self.assertTrue(mv_g["is_dragging"], f"5.10px at {deg} deg failed to trigger drag")
                up_cancel = bridge.call("ui.pointer_up", {"companion_id": cid, "vx": 900.0, "vy": -900.0, "cancelled": True})
                self.assertEqual(up_cancel["event"], "DragCompleted")
                snap = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
                self.assertAlmostEqual(float(snap["vx"]), 0.0, places=3)
                self.assertAlmostEqual(float(snap["vy"]), 0.0, places=3)

    def test_bridge_js_100_consecutive_requests_malformed_ttl_and_deep_json(self) -> None:
        proc = subprocess.Popen(
            [NODE_BIN, str(BRIDGE_JS)],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            bufsize=1,
        )
        try:
            assert proc.stdin and proc.stdout
            for i in range(100):
                proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": i, "method": "shell_get_state", "params": {"shell_id": "antigravity"}}) + "\n")
                proc.stdin.flush()
                res = json.loads(proc.stdout.readline())
                self.assertEqual(res.get("id"), i)
                self.assertEqual(res["result"]["companion_id"], "antigravity")

            for req_id, bad_params in (
                (201, {"ttl_seconds": -50.0}),
                (202, {"ttl_seconds": "invalid_string"}),
                (203, {"ttl_ms": -100}),
            ):
                proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": req_id, "method": "shell_takeover", "params": bad_params}) + "\n")
                proc.stdin.flush()
                err_res = json.loads(proc.stdout.readline())
                self.assertEqual(err_res["id"], req_id)
                self.assertEqual(err_res["error"]["code"], -32602)

            deep: dict = {"shell_id": "antigravity"}
            for d in range(60):
                deep = {f"nest_{d}": deep, "shell_id": "antigravity"}
            proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 300, "method": "shell_get_state", "params": deep}) + "\n")
            proc.stdin.flush()
            self.assertEqual(json.loads(proc.stdout.readline())["id"], 300)
        finally:
            if proc.stdin and not proc.stdin.closed:
                proc.stdin.close()
            proc.terminate()
            proc.wait(timeout=5)
            for stream in (proc.stdout, proc.stderr):
                if stream and not stream.closed:
                    stream.close()


if __name__ == "__main__":
    unittest.main()
