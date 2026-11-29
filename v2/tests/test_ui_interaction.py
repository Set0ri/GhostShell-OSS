#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 5: UI Interaction State Machine, <5px Click vs >=5px Grab,
3-Case Tray/Chat/Bubble Transitions, Exponential Snooze Backoff, Settings Cascade & Multimodal Ports.

Exercises the real compiled Rust `host_bridge` binary and Desktop ES modules (zero mock classes).
"""

from __future__ import annotations

import json
import subprocess
import unittest
from urllib.parse import quote

from live_harness import DESKTOP_DIR, NODE_BIN, LiveHostBridge


class TestLiveUiInteractionAndCascade(unittest.TestCase):
    """Live verification of overlay pointer thresholds, bubble snooze FSM, cascade, and sensory ports."""

    def test_click_under_5px_vs_drag_at_or_above_5px_and_fling_velocity(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            cid = bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 500.0, "y": 600.0})["companion_id"]

            # 1. Sub-threshold move (3px, 3px -> hypot = 4.24px < 5.0px) MUST register as Click -> TrayOpened
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 500.0, "y": 600.0})
            mv_sub = bridge.call("ui.pointer_move", {"companion_id": cid, "x": 503.0, "y": 603.0})
            self.assertFalse(mv_sub["is_dragging"])
            up_click = bridge.call("ui.pointer_up", {"companion_id": cid, "vx": 0.0, "vy": 0.0})
            self.assertEqual(up_click["event"], "TrayOpened")
            self.assertTrue(up_click["button_tray_open"])

            # Close tray via second click
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 500.0, "y": 600.0})
            up_close = bridge.call("ui.pointer_up", {"companion_id": cid, "vx": 0.0, "vy": 0.0})
            self.assertEqual(up_close["event"], "UiClosed")
            self.assertFalse(up_close["button_tray_open"])

            # 2. Supra-threshold move (4px, 4px -> hypot = 5.66px >= 5.0px) MUST register as Drag + retain fling velocity
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 500.0, "y": 600.0})
            mv_drag = bridge.call(
                "ui.pointer_move",
                {"companion_id": cid, "x": 504.0, "y": 604.0, "world_x": 620.0, "world_y": 540.0},
            )
            self.assertTrue(mv_drag["is_dragging"])
            up_drag = bridge.call("ui.pointer_up", {"companion_id": cid, "vx": 340.0, "vy": -180.0})
            self.assertEqual(up_drag["event"], "DragCompleted")
            self.assertFalse(up_drag["button_tray_open"], "Completing a drag MUST NOT toggle button tray")

            snap = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
            self.assertAlmostEqual(float(snap["vx"]), 340.0, places=2)
            self.assertAlmostEqual(float(snap["vy"]), -180.0, places=2)

    def test_three_case_click_chat_tray_fsm_and_exponential_bubble_snooze(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            cid = bridge.call("engine.spawn_companion", {"shell_id": "serpent_heiress", "x": 640.0, "y": 500.0})["companion_id"]
            bridge.call("settings.update_cascade", {"tier": "system", "chat_display_mode": "NotificationBubble"})

            # 0 unread -> bubble hidden & clicking bubble opens neither message modal nor chat composer
            snap0 = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
            self.assertEqual(snap0["unread_count"], 0)
            self.assertFalse(snap0["bubble_visible"])
            empty_bub = bridge.call("ui.bubble_click", {"companion_id": cid})
            self.assertFalse(empty_bub["message_opened"])
            self.assertFalse(empty_bub["chat_opened"])

            # Queue unread message -> bubble visible, message modal & chat stay closed
            pushed = bridge.call("ui.push_message", {"companion_id": cid, "message": "Slytherin dispatch"})
            self.assertEqual(pushed["unread_count"], 1)
            self.assertTrue(pushed["bubble_visible"])
            self.assertFalse(pushed["message_modal_open"])
            self.assertFalse(pushed["chat_open"])

            # Message-First: Click notification bubble -> opens standalone message_modal_open == True, chat_open == False, clears unread
            bub = bridge.call("ui.bubble_click", {"companion_id": cid})
            self.assertTrue(bub["message_opened"])
            self.assertFalse(bub["chat_opened"])
            snap_bub = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
            self.assertTrue(snap_bub["message_modal_open"])
            self.assertFalse(snap_bub["chat_open"])
            self.assertFalse(snap_bub["button_tray_open"])
            self.assertEqual(snap_bub["unread_count"], 0)
            self.assertEqual(snap_bub["active_speech"], "Slytherin dispatch")

            # Variant B (Case C with standalone message_modal_open): clicking shell opens button_tray_open while keeping message_modal_open
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
            var_b = bridge.call("ui.pointer_up", {"companion_id": cid})
            self.assertEqual(var_b["event"], "TrayOpened")
            self.assertTrue(var_b["button_tray_open"])
            self.assertTrue(var_b["message_modal_open"])
            self.assertFalse(var_b["chat_open"])

            # Flow 1 (Case A: open_reply -> chat_open && !button_tray_open): clicking shell closes chat & message modal and switches to tray
            bridge.call("ui.companion_control", {"companion_id": cid, "command": "open_reply", "open": True})
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
            case_a = bridge.call("ui.pointer_up", {"companion_id": cid})
            self.assertEqual(case_a["event"], "SwitchedToTray")
            self.assertFalse(case_a["chat_open"])
            self.assertFalse(case_a["message_modal_open"])
            self.assertTrue(case_a["button_tray_open"])

            # Queue new unread message, then dismiss UI 7 times without clicking bubble -> snooze_k = 1..7, capped <= 300s
            bridge.call("ui.push_message", {"companion_id": cid, "message": "Unaddressed note"})
            # First close currently open tray (k -> 1)
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
            c1 = bridge.call("ui.pointer_up", {"companion_id": cid})
            self.assertEqual(c1["event"], "UiClosed")
            self.assertFalse(c1["button_tray_open"])
            self.assertFalse(c1["chat_open"])
            self.assertEqual(c1["snooze_k"], 1)
            self.assertFalse(c1["bubble_visible"], "Bubble must hide during active snooze window")

            for expected_k in range(2, 8):
                # Open tray
                bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
                bridge.call("ui.pointer_up", {"companion_id": cid})
                # Close tray without addressing bubble
                bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
                closed = bridge.call("ui.pointer_up", {"companion_id": cid})
                self.assertEqual(closed["snooze_k"], expected_k)

            # Dock Snooze sleep + 1-Click Shell Wake (`CompanionWoken`, UI stays closed)
            slp = bridge.call("ui.companion_control", {"companion_id": cid, "command": "snooze", "snoozed": True})
            self.assertTrue(slp["ok"])
            snap_slp = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
            self.assertEqual(snap_slp["locomotion_state"], 9)
            self.assertTrue(snap_slp["is_snoozed"])
            self.assertTrue(snap_slp["snooze_zzz_visible"])
            bridge.call("ui.pointer_down", {"companion_id": cid, "x": 640.0, "y": 500.0})
            woke = bridge.call("ui.pointer_up", {"companion_id": cid})
            self.assertEqual(woke["event"], "CompanionWoken")
            self.assertFalse(woke["button_tray_open"], "1-Click Wake MUST NOT open button tray")
            snap_wake = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == cid)
            self.assertFalse(snap_wake["is_snoozed"])
            self.assertEqual(snap_wake["locomotion_state"], 0)

    def test_non_clobbering_settings_cascade_and_restart_persistence(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            bridge.call("engine.spawn_companion", {"shell_id": "antigravity", "x": 300.0, "y": 500.0})
            bridge.call("engine.spawn_companion", {"shell_id": "weather_navigator", "x": 600.0, "y": 500.0})

            bridge.call(
                "settings.update_cascade",
                {
                    "tier": "main_shell",
                    "companion_id": "antigravity",
                    "chat_ai": {"Custom": {"initial": "Phrase", "follow_up": "Antigravity"}},
                    "speech_cadence": "Chill",
                    "physical_behavior": "Balanced",
                },
            )
            bridge.call(
                "settings.update_cascade",
                {
                    "tier": "other_shell",
                    "companion_id": "weather_navigator",
                    "chat_ai": "Default",
                    "speech_cadence": "Emotional",
                    "physical_behavior": "Active",
                    "chat_display_mode": "ShowChatMessage",
                },
            )

            # Turn 0 uses initial=Phrase; Turn 1 uses follow_up=Antigravity when controller enabled
            bridge.call("ai.set_key", {"provider": "antigravity", "enabled": True})
            t0_reply = bridge.call("talk_bar.send", {"companion_id": "antigravity", "message": "Hello initial"})
            t1_reply = bridge.call("talk_bar.send", {"companion_id": "antigravity", "message": "Hello follow up"})
            self.assertNotIn("[Antigravity", t0_reply["reply"])
            self.assertIn("[Antigravity", t1_reply["reply"])

            # Restart host_bridge -> verify both Main Shell and Other Shell profiles survived without clobbering
            bridge.restart(no_default_spawn=True)
            casc = bridge.call("settings.get_cascade", {"main_shell_id": "antigravity", "companion_id": "weather_navigator"})
            self.assertEqual(casc["resolved_preview"]["other_shell"]["speech_cadence"], "Emotional")
            self.assertEqual(casc["resolved_preview"]["other_shell"]["physical_behavior"], "Active")
            self.assertEqual(casc["cascade"]["main_shell"]["speech_cadence"], "Chill")

    def test_multimodal_sensory_channels_and_desktop_es_module_parity(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            cid = bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 400.0, "y": 500.0})["companion_id"]
            bridge.call("ui.multimodal", {"action": "mic_toggle", "listening": True})
            bridge.call("ui.multimodal", {"action": "mic_transcribed", "companion_id": cid, "text": "sit calmly"})
            bridge.call("ui.multimodal", {"action": "attach_file", "filename": "diagram.png", "mime_type": "image/png", "size_bytes": 512})
            bridge.call("ui.multimodal", {"action": "screenshot", "width": 1920, "height": 1080, "regions_hash": "abcd1234ef567890"})
            bridge.call("ui.multimodal", {"action": "screen_recording", "duration_secs": 3.0, "frame_count": 30})
            bridge.call("ui.multimodal", {"action": "live_screenshare", "active": True, "regions_hash": "abcd1234ef567891"})
            st = bridge.call("ui.multimodal", {"action": "status"})
            self.assertGreaterEqual(int(st["attachments_count"]), 1)
            self.assertGreaterEqual(int(st["screenshots_count"]), 1)
            self.assertGreaterEqual(int(st["recordings_count"]), 1)
            self.assertEqual(st["mic_state"]["Transcribed"]["text"], "sit calmly")

        # Execute real Desktop ES modules (`shimeji_catalog.js` & `multimodal_ooda.js`) via Node
        shimeji_url = "file:///" + quote(str((DESKTOP_DIR / "renderer" / "js" / "shimeji_catalog.js").resolve()).replace("\\", "/"), safe=":/")
        ooda_url = "file:///" + quote(str((DESKTOP_DIR / "renderer" / "js" / "multimodal_ooda.js").resolve()).replace("\\", "/"), safe=":/")
        node_code = (
            f"const s = await import('{shimeji_url}');"
            f"const o = await import('{ooda_url}');"
            "console.log(JSON.stringify({"
            "themes: s.LIQUID_THEMES.length,"
            "actions: s.SHIMEJI_35_ACTIONS.length,"
            "jitterIgnored: !o.comparePerceptualHashes('aaaa0000bbbb1111', 'aaaa0000bbbb1110', 4).changed,"
            "sceneChanged: o.comparePerceptualHashes('aaaa0000bbbb1111', 'ffff999900001111', 4).changed"
            "}));"
        )
        proc = subprocess.run([NODE_BIN, "--input-type=module", "-e", node_code], capture_output=True, text=True, check=True, timeout=5.0)
        js_out = json.loads(proc.stdout.strip())
        self.assertGreaterEqual(js_out["themes"], 5)
        self.assertGreaterEqual(js_out["actions"], 35)
        self.assertTrue(js_out["jitterIgnored"])
        self.assertTrue(js_out["sceneChanged"])


if __name__ == "__main__":
    unittest.main()
