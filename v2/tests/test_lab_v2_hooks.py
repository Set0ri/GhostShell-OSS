#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 6: Telemetry Lab, Progressive 4-Step Studio,
Real PNG/GIF Sprite Slicing, <0.2ms GenUI Lookup, Living Light `.hook.json` & Outbound MCP.

Drives the real compiled Rust `host_bridge` binary and `ghostnshell_pipeline` codecs (zero mocks).
"""

from __future__ import annotations

import base64
import json
import unittest
from pathlib import Path

from live_harness import LiveHostBridge, make_test_gif_bytes, make_test_png_bytes


class TestLiveLabStudioGenUiAndHooks(unittest.TestCase):
    """Live integration tests for Telemetry Lab, Progressive Studio, GenUI, Visual Hooks & MCP."""

    def test_live_os_telemetry_hud_bounding_boxes_and_error_ring(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=False) as bridge:
            bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
            tel = bridge.call("lab.get_telemetry", {})
            hud = tel["hud"]
            self.assertGreater(float(hud["resources"]["measured_process_ram_mb"]), 0.0, "Real OS RSS memory must be > 0 MB")
            self.assertGreater(int(hud["resources"]["measured_process_rss_bytes"]), 0)
            self.assertGreaterEqual(float(hud["resources"]["cpu_usage_pct"]), 0.0)
            self.assertGreater(float(tel["estimated_gpu_percent"]), 0.0)

            t1 = bridge.call("lab.toggle_bounding_boxes", {})
            self.assertTrue(t1["enabled"])
            tick_on = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
            self.assertTrue(tick_on["bounding_boxes_enabled"])

            t2 = bridge.call("lab.toggle_bounding_boxes", {})
            self.assertFalse(t2["enabled"])

            logged = bridge.call(
                "lab.log_error",
                {"subsystem": "e2e-lab", "code": 4201, "message": "Synthetic probe warning", "severity": "Warning"},
            )
            self.assertTrue(logged["logged"])
            self.assertTrue(any(e["code"] == 4201 for e in logged["recent_errors"]))

    def test_progressive_four_step_studio_and_real_png_gif_slicing_persistence(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            bridge.call("studio.reset", {})

            # Out-of-order Step 3 before Step 1 MUST fail with -32602
            bad_order = bridge.call_raw("studio.step3", {"pipeline": "STRIP_1XN"})
            self.assertEqual(bad_order["error"]["code"], -32602)

            # Empty name in Step 1 MUST fail with -32602
            bad_name = bridge.call_raw("studio.step1", {"name": "   ", "description": "Valid description"})
            self.assertEqual(bad_name["error"]["code"], -32602)

            # Valid progressive Step 1 -> Step 2 -> Step 3 -> Step 4
            s1 = bridge.call(
                "studio.step1",
                {
                    "name": "Nebula Lyra",
                    "description": "Astral harpist companion",
                    "bio": "Weaves starlight melodies.",
                    "speech_cadence": "Chill",
                    "personality_traits": ["Musical", "Serene"],
                },
            )
            self.assertTrue(str(s1["stage"]).startswith("Step2"))

            s2 = bridge.call("studio.step2", {"image_filenames": ["lyra_ref.png"], "anchor_y": 58.0})
            self.assertTrue(str(s2["stage"]).startswith("Step3"))

            s3 = bridge.call("studio.step3", {"pipeline": "STRIP_1XN"})
            self.assertTrue(str(s3["stage"]).startswith("Step4"))

            s4 = bridge.call("studio.step4", {"recipe_ids": ["eat_popcorn", "wand_duel"]})
            lyra_id = s4["manifest"].get("id") or s4["manifest"].get("shell_id")
            self.assertTrue(lyra_id)
            self.assertEqual(len(bridge.call("catalog.list_shells", {})["shells"]), 51)

            # One-shot `lab.studio.compile` with REAL 4-frame 256x64 PNG strip
            png_strip_b64 = base64.b64encode(make_test_png_bytes(width=256, height=64, frames=4)).decode("ascii")
            comp_png = bridge.call(
                "lab.studio.compile",
                {
                    "name": "Solaris Blade",
                    "description": "24fps cel guardian",
                    "pipeline": "CEL_24FPS",
                    "recipe_ids": ["eat_popcorn"],
                    "spawn": True,
                    "reference_images": [{"filename": "solaris_strip.png", "bytes_base64": png_strip_b64}],
                },
            )
            self.assertTrue(comp_png["success"])
            self.assertGreaterEqual(int(comp_png["frames_sliced"]), 4)
            solaris_dir = bridge.data_dir / "studio_shells" / comp_png["shell_id"]
            self.assertTrue((solaris_dir / "walk.gif").is_file() or any(solaris_dir.glob("*.png")))

            # One-shot `lab.studio.compile` with REAL 3-frame animated GIF89a
            gif_b64 = base64.b64encode(make_test_gif_bytes(width=48, height=48, frame_count=3)).decode("ascii")
            comp_gif = bridge.call(
                "lab.studio.compile",
                {
                    "name": "Prism Echo",
                    "description": "Animated GIF sprite companion",
                    "pipeline": "GIF",
                    "recipe_ids": ["eat_popcorn"],
                    "spawn": False,
                    "reference_images": [{"filename": "prism_anim.gif", "bytes_base64": gif_b64}],
                },
            )
            self.assertTrue(comp_gif["success"])
            self.assertEqual(comp_gif["catalog_count"], 53)

            # Corrupt base64 rejected cleanly
            bad_b64 = bridge.call_raw(
                "lab.studio.compile",
                {"name": "Broken", "reference_images": [{"filename": "bad.png", "bytes_base64": "%%%NOT_B64%%%"}]},
            )
            self.assertEqual(bad_b64["error"]["code"], -32602)

            # Restart host_bridge -> verify all 3 custom Studio shells persist in catalog!
            bridge.restart(no_default_spawn=True)
            ids_after = {s["id"] for s in bridge.call("catalog.list_shells", {})["shells"]}
            self.assertIn(lyra_id, ids_after)
            self.assertIn(comp_png["shell_id"], ids_after)
            self.assertIn(comp_gif["shell_id"], ids_after)

    def test_sub_0_2ms_genui_lookup_living_light_hooks_and_outbound_mcp(self) -> None:
        import math

        with LiveHostBridge(no_default_spawn=True) as bridge:
            # 1. Sub-0.2ms Wyhash + PQ vector fallback GenUI queries + predownload (including Android widget_0042, query_vector & widget_ids + tag)
            for params, expected_id in (
                ({"widget_id": "weather_card"}, "genui_widget_0"),
                ({"widget_id": "pomodoro_timer"}, "genui_widget_1"),
                ({"widget_id": "widget_0042"}, "genui_widget_42"),
                ({"widget_id": "", "force_vector_scan": True, "vector_seed": 0.77}, None),
                ({"query_vector": [math.sin((7 * 0.013) + (d * 0.071)) for d in range(128)]}, "genui_widget_7"),
            ):
                q = bridge.call("genui.query", params)
                self.assertTrue(q["sla_under_0_2ms"], f"GenUI exceeded 0.2ms SLA: {q}")
                self.assertLess(float(q["elapsed_ms"]), 0.2)
                self.assertIsNotNone(q["component"])
                self.assertTrue(str(q["component"].get("title") or "").startswith("GenUiComponent_"))
                if expected_id is not None:
                    self.assertEqual(q["component"]["id"], expected_id)

            pre = bridge.call("genui.predownload", {"component_ids": ["weather_card", "budget_meter"]})
            self.assertTrue(pre["success"])
            self.assertGreaterEqual(int(pre["total_predownloaded"]), 2)

            pre_android = bridge.call(
                "genui.predownload",
                {"widget_ids": ["widget_0001", "widget_0002", "widget_0042"], "tag": "card"},
            )
            self.assertTrue(pre_android["success"])
            self.assertGreaterEqual(int(pre_android["total_predownloaded"]), 5)
            self.assertIn("genui_widget_42", pre_android["cached_ids"])

            # 2. Living Light `.hook.json` registration + persistence across restart
            hook_payload = {
                "action_id": "emerald_flare",
                "aura_state": "Charged",
                "spring_impulse": 0.28,
                "contact_shadow_scale": 1.15,
                "emit_particles": True,
            }
            reg = bridge.call("anim.register_visual_hook", {"hook_json": json.dumps(hook_payload)})
            self.assertTrue(reg["success"])
            self.assertGreaterEqual(int(reg["registered_count"]), 1)

            bad_hook = bridge.call_raw("anim.register_visual_hook", {"hook_json": "{not_valid_json"})
            self.assertEqual(bad_hook["error"]["code"], -32602)

            bridge.restart(no_default_spawn=True)
            hooks = bridge.call("anim.get_visual_hooks", {})["hooks"]
            self.assertTrue(any(h["action_id"] == "emerald_flare" and h["aura_state"] == "Charged" for h in hooks))

            # 3. Outbound MCP Client (Google Tasks, Browser Control, Email)
            t_created = bridge.call("mcp.client_call", {"mcp_method": "tasks.create_task", "mcp_params": {"title": "Audit 24fps cels"}})
            self.assertIn("result", t_created)
            t_list = bridge.call("mcp.client_call", {"mcp_method": "tasks.list_tasks", "mcp_params": {}})
            self.assertTrue(any("Audit 24fps cels" in json.dumps(item) for item in t_list["result"]["tasks"]))

            b_nav = bridge.call(
                "mcp.client_call",
                {"mcp_method": "browser.navigate", "mcp_params": {"url": "https://example.com", "title": "Docs"}},
            )
            self.assertIn("result", b_nav)

            e_list = bridge.call("mcp.client_call", {"mcp_method": "email.list_threads", "mcp_params": {}})
            self.assertGreaterEqual(len(e_list["result"]["messages"]), 1)


if __name__ == "__main__":
    unittest.main()
