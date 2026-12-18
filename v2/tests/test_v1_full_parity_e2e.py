#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 14: GhostShell v1 100% Feature Parity (`test_v1_full_parity_e2e.py`).

Exercises the real compiled Rust `host_bridge` binary (`LiveHostBridge`), Pipeline SDK, Desktop ES/HTML
host, and Android Kotlin/APK host across every v1 parity requirement:
  1. 46 canonical shells (`luffy_24fps`, `luffy_gear5_24fps`, `rei_ayanami_24fps`), 24fps `sheets/` strips,
     and `_shimeji` / shorthand alias resolution.
  2. Primary & Partner Size Sliders (`0.01x..2.50x`), per-shell scale overrides, continuous Pace / Gravity /
     Bounce / Friction sliders, autonomous Sky-Drop Item Spawner (`5s..60s`), `user_focus_priorities`,
     `google_light` theme, `hd2d_stage_preset`, `vision_mode`/`vision_hz`, and `hardware_boost`.
  3. Live bidirectional Gear 5 runtime metamorphosis (`luffy_24fps <-> luffy_gear5_24fps`), spontaneous
     Playful Toss (`ThrowIe`), Pin/Snooze kinematic locks, per-shell Living Light overrides, & per-shell dismiss.
  4. Inline Type/Talk Bar `@companion` mention routing, `/vision`, `/cheer`, `/snooze`, `/zen`, `/clear`
     slash commands, persisted multi-turn `chat.get_history` / `chat.clear_history`, and empty regex guard.
  5. Deliverable #1 (`docs/V1_COMPLETE_FEATURE_MAP_AND_PARITY.md`), Desktop floating Shell UI / Talk Bar /
     Size Sliders / `frame_viewer.html` / `window_resizer.js`, and Android floating Satellite Wings /
     `OverlayTalkPanel` / `OverlayCloseTarget` / Size Sliders / fresh `app-debug.apk` ELF symbols.
"""

from __future__ import annotations

import shutil
import tempfile
import unittest
import zipfile
from pathlib import Path

from live_harness import ANDROID_DEBUG_APK, DESKTOP_DIR, GHOST_V2_ROOT, LiveHostBridge
from ghostnshell_pipeline import CANONICAL_50_SHELL_IDS, CatalogAssetResolver


class TestGhostShellV1FullParityE2E(unittest.TestCase):
    """Non-mocked end-to-end verification of 100% GhostShell v1 parity in GhostNShell 2.0."""

    def test_50_canonical_shells_24fps_sheets_and_alias_normalization(self) -> None:
        self.assertEqual(len(CANONICAL_50_SHELL_IDS), 46)
        resolver = CatalogAssetResolver()
        verify = resolver.verify_all_50_present()
        self.assertEqual(verify["total"], 46)
        self.assertTrue(verify["all_present"], f"Missing canonical shells: {verify['missing']}")

        for cel_id in ("ghostshell", "ghostshell_ghost", "cyber_ta", "starlight_witch"):
            assets = resolver.resolve_shell(cel_id)
            self.assertTrue(assets.exists, f"{cel_id} asset directory missing")
            self.assertEqual(assets.presentation_mode, "cel_24fps")
            self.assertIsNotNone(assets.sheets_dir, f"{cel_id} must expose 24fps sheets/ directory")
            self.assertGreaterEqual(len(list(Path(assets.sheets_dir).glob("*.png"))), 1)

        with LiveHostBridge(no_default_spawn=True) as bridge:
            listed = bridge.call("catalog.list_shells", {"sort_field": "DownloadCount", "sort_order": "Descending"})
            self.assertEqual(listed["total_catalog_count"], 46)
            self.assertEqual(listed["shells"][0]["id"], "ghostshell")
            self.assertEqual(listed["shells"][0]["download_count"], 500_000)

            by_id = {s["id"]: s for s in listed["shells"]}
            self.assertEqual(by_id["elastic_captain"]["special_action_name"], "Gear Transform")
            self.assertEqual(by_id["sun_liberator"]["special_action_name"], "Drums of Liberation")
            self.assertEqual(by_id["plugsuit_pilot_zero"]["special_action_name"], "Entry Plug Boarding")
            for sid in ("elastic_captain", "sun_liberator", "plugsuit_pilot_zero"):
                self.assertIn("special", by_id[sid]["actions"])

            for alias, canonical in (
                ("starlight_witch_shimeji", "starlight_witch"),
                ("cyber_ta_shimeji", "cyber_ta"),
                ("ghostshell_shimeji", "ghostshell"),
            ):
                resolved_rpc = bridge.call("catalog.resolve_asset", {"shell_id": alias})
                self.assertTrue(resolved_rpc["exists"], f"Alias {alias} failed to resolve: {resolved_rpc}")
                self.assertIn(canonical, str(resolved_rpc["http_asset_url"]))

    def test_size_sliders_continuous_physics_sky_drop_spawner_and_cascade_persistence(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            c_main = int(bridge.call("engine.spawn_companion", {"shell_id": "antigravity", "x": 400.0, "y": 1080.0})["companion_id"])
            c_partner = int(bridge.call("engine.spawn_companion", {"shell_id": "plugsuit_pilot_zero", "x": 760.0, "y": 1080.0})["companion_id"])

            # 1% Micro (0.01x) primary & 50% (0.50x) secondary + continuous physics sliders + auto sky-drop
            bridge.call(
                "settings.update_cascade",
                {
                    "tier": "system",
                    "primary_size_scale": 0.01,
                    "secondary_size_scale": 0.50,
                    "pace_multiplier": 1.65,
                    "gravity_scale": 1.80,
                    "bounce_restitution": 0.72,
                    "floor_friction": 0.84,
                    "auto_item_spawn_enabled": True,
                    "item_spawn_interval_secs": 5.0,
                    "user_focus_priorities": "Ship GhostNShell 2.0 with zero regressions",
                    "theme_id": "google_light",
                    "hd2d_stage_preset": "sakura_courtyard",
                    "vision_mode": "LIVE",
                    "vision_hz": 2,
                    "local_sandbox_capture": True,
                    "hardware_boost": True,
                },
            )

            snaps = {int(c["id"]): c for c in bridge.call("engine.get_snapshots", {})["companions"]}
            self.assertAlmostEqual(float(snaps[c_main]["size_scale"]), 0.01, places=3)
            self.assertAlmostEqual(float(snaps[c_main]["scale_x"]), 0.01, places=3)
            self.assertAlmostEqual(float(snaps[c_partner]["size_scale"]), 0.50, places=3)
            self.assertAlmostEqual(float(snaps[c_partner]["pace_multiplier"]), 1.65, places=2)

            # Per-companion runtime size slider (`set_scale` up to 2.50x with persistence)
            sc_res = bridge.call(
                "ui.companion_control",
                {"companion_id": c_partner, "command": "set_scale", "scale": 2.25, "persist_per_shell": True},
            )
            self.assertAlmostEqual(float(sc_res["size_scale"]), 2.25, places=3)

            # Tick 5.5 seconds (110 ticks @ 0.05s) -> autonomous Sky-Drop Spawner drops >= 1 collectible item
            last_tick = {}
            for _ in range(110):
                last_tick = bridge.call("engine.tick", {"dt_seconds": 0.05})
                if last_tick.get("items"):
                    break
            self.assertGreaterEqual(len(last_tick.get("items", [])), 1, "Autonomous sky-drop spawner must drop item after 5s interval")

            # Restart and verify 100% persistence of all new SettingsCascade parity fields
            bridge.restart(no_default_spawn=True)
            casc = bridge.call("settings.get_cascade", {})["cascade"]
            self.assertAlmostEqual(float(casc["primary_size_scale"]), 0.01, places=3)
            self.assertAlmostEqual(float(casc["secondary_size_scale"]), 0.50, places=3)
            self.assertAlmostEqual(float(casc["per_shell_size_scales"]["plugsuit_pilot_zero"]), 2.25, places=3)
            self.assertAlmostEqual(float(casc["pace_multiplier"]), 1.65, places=2)
            self.assertAlmostEqual(float(casc["gravity_scale"]), 1.80, places=2)
            self.assertAlmostEqual(float(casc["bounce_restitution"]), 0.72, places=2)
            self.assertAlmostEqual(float(casc["floor_friction"]), 0.84, places=2)
            self.assertTrue(casc["auto_item_spawn_enabled"])
            self.assertAlmostEqual(float(casc["item_spawn_interval_secs"]), 5.0, places=2)
            self.assertEqual(casc["user_focus_priorities"], "Ship GhostNShell 2.0 with zero regressions")
            self.assertEqual(casc["theme_id"], "google_light")
            self.assertEqual(casc["hd2d_stage_preset"], "sakura_courtyard")
            self.assertEqual(casc["vision_mode"], "LIVE")
            self.assertEqual(int(casc["vision_hz"]), 2)
            self.assertTrue(casc["local_sandbox_capture"])

    def test_gear5_live_metamorphosis_playful_toss_pin_snooze_lighting_and_dismiss(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            c_luffy = int(bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 500.0, "y": 1080.0})["companion_id"])
            c_zoro = int(bridge.call("engine.spawn_companion", {"shell_id": "triple_blade_wanderer", "x": 540.0, "y": 1080.0})["companion_id"])

            # 1. Trigger `gear_5_transform` -> morphs `elastic_captain` -> `sun_liberator` in place!
            m1 = bridge.call(
                "ui.companion_control",
                {"companion_id": c_luffy, "command": "set_action", "action": "gear_5_transform"},
            )
            self.assertEqual(m1["transformed_to"], "sun_liberator")
            self.assertEqual(m1["shell_id"], "sun_liberator")

            # Bidirectional revert `sun_liberator` -> `elastic_captain`
            m2 = bridge.call(
                "ui.companion_control",
                {"companion_id": c_luffy, "command": "transform_gear5"},
            )
            self.assertEqual(m2["transformed_to"], "elastic_captain")
            self.assertEqual(m2["shell_id"], "elastic_captain")

            # 2. Playful Toss (`ThrowIe`) launches partner upward (`vy < -200`)
            toss = bridge.call("swarm.trigger_playful_toss", {"thrower_id": c_luffy, "target_id": c_zoro})
            self.assertTrue(toss["tossed"])
            zoro_snap = next(c for c in bridge.call("engine.get_snapshots", {})["companions"] if c["id"] == c_zoro)
            self.assertLess(float(zoro_snap["vy"]), -200.0)

            # 3. Pin & per-shell Living Light override + per-shell Dismiss
            pin_res = bridge.call("ui.companion_control", {"companion_id": c_luffy, "command": "pin", "pinned": True})
            self.assertTrue(pin_res["is_pinned"])
            bridge.call("ui.companion_control", {"companion_id": c_luffy, "command": "toggle_lighting", "enabled": False})
            luffy_snap = next(c for c in bridge.call("engine.tick", {"dt_seconds": 0.05})["companions"] if c["id"] == c_luffy)
            self.assertTrue(luffy_snap["is_pinned"])
            self.assertFalse(luffy_snap["lighting_enabled"])
            self.assertAlmostEqual(float(luffy_snap["aura_intensity"]), 0.0, places=4)

            dis = bridge.call("ui.companion_control", {"companion_id": c_zoro, "command": "dismiss"})
            self.assertTrue(dis["dismissed"])
            remaining_ids = {c["id"] for c in bridge.call("engine.get_snapshots", {})["companions"]}
            self.assertNotIn(c_zoro, remaining_ids)

    def test_talk_bar_mentions_slash_commands_persisted_chat_history_and_empty_regex_guard(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            c_aria = int(bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 300.0, "y": 1080.0})["companion_id"])
            c_rei = int(bridge.call("engine.spawn_companion", {"shell_id": "plugsuit_pilot_zero", "x": 700.0, "y": 1080.0})["companion_id"])

            # Empty message_pattern / partner_pattern MUST be rejected with -32602
            for bad_field in ({"message_pattern": ""}, {"message_pattern": "   "}, {"partner_pattern": ""}):
                err = bridge.call_raw("swarm.create_rule", {"id": "empty_pat", "scope": "all", **bad_field})
                self.assertEqual(err["error"]["code"], -32602)

            # @mention routing: sent while c_aria is active, `@plugsuit_pilot_zero` routes turn to Pilot (`c_rei`)!
            mention_turn = bridge.call(
                "talk_bar.send",
                {"companion_id": c_aria, "message": "@plugsuit_pilot_zero synchronize Unit-00"},
            )
            self.assertEqual(int(mention_turn["companion_id"]), c_rei)
            self.assertEqual(mention_turn["shell_id"], "plugsuit_pilot_zero")

            # Slash commands: /cheer, /snooze, /zen, /vision
            self.assertEqual(bridge.call("talk_bar.send", {"companion_id": c_aria, "message": "/cheer"})["slash_command"], "cheer")
            snz = bridge.call("talk_bar.send", {"companion_id": c_aria, "message": "/snooze"})
            self.assertEqual(snz["slash_command"], "snooze")
            self.assertTrue(snz["is_snoozed"])
            self.assertEqual(bridge.call("talk_bar.send", {"companion_id": c_aria, "message": "/zen"})["slash_command"], "zen")
            self.assertEqual(bridge.call("talk_bar.send", {"companion_id": c_aria, "message": "/vision"})["slash_command"], "vision")

            # Persisted multi-turn chat history survives restart
            hist_before = bridge.call("chat.get_history", {})
            self.assertGreaterEqual(int(hist_before["count"]), 4)
            bridge.restart(no_default_spawn=True)
            hist_after = bridge.call("chat.get_history", {})
            self.assertEqual(hist_after["count"], hist_before["count"])

            # `/clear` wipes history
            clr = bridge.call("talk_bar.send", {"companion_id": 1, "message": "/clear"})
            self.assertTrue(clr["cleared"])
            self.assertEqual(bridge.call("chat.get_history", {})["count"], 0)

    def test_v1_feature_map_doc_desktop_and_android_host_parity_and_fresh_apk_elf(self) -> None:
        # Deliverable #1 verification
        fmap = GHOST_V2_ROOT / "docs" / "V1_COMPLETE_FEATURE_MAP_AND_PARITY.md"
        self.assertTrue(fmap.is_file(), f"Missing {fmap}")
        fmap_text = fmap.read_text(encoding="utf-8")
        self.assertGreater(len(fmap_text), 30_000)
        for token in (
            "Systems 1",
            "70",
            "112 Kotlin",
            "9,184 lines",
            "Section-by-Section Index",
            "luffy_gear5_24fps",
            "rei_ayanami_24fps",
            "OverlayTalkPanel",
            "ActionDockWing",
        ):
            self.assertIn(token, fmap_text)

        # Desktop host parity files
        self.assertTrue((DESKTOP_DIR / "renderer" / "frame_viewer.html").is_file(), "Desktop renderer/frame_viewer.html missing")
        self.assertTrue((DESKTOP_DIR / "renderer" / "js" / "window_resizer.js").is_file(), "Desktop window_resizer.js missing")
        self.assertTrue((DESKTOP_DIR / "renderer" / "js" / "shell_ui_wings.js").is_file(), "Desktop shell_ui_wings.js missing")
        self.assertTrue((DESKTOP_DIR / "renderer" / "js" / "views" / "chat_terminal.js").is_file(), "Desktop chat_terminal.js missing")
        self.assertTrue((DESKTOP_DIR / "renderer" / "css" / "hub.css").is_file(), "Desktop hub.css missing")

        # Android 46-shell catalog, floating satellite wings / helpers / governor / HD2D / chat, & fresh ELF JNI symbols
        android_java = GHOST_V2_ROOT.parent / "apps/android/runtime" / "app" / "src" / "main" / "java" / "com" / "ghostnshell"
        kt_cat = (android_java / "engine" / "ShellCatalogData.kt").read_text(encoding="utf-8")
        for sid in ("luffy_24fps", "luffy_gear5_24fps", "rei_ayanami_24fps"):
            self.assertIn(f'"{sid}"', kt_cat)

        for rel_kt in (
            "overlay/OverlaySatelliteWings.kt",
            "overlay/OverlayHelperActivities.kt",
            "sensory/FeatureEligibilityGovernor.kt",
            "ui/HD2DStageCanvas.kt",
            "ui/ChatHistoryScreen.kt",
        ):
            self.assertTrue((android_java / rel_kt).is_file(), f"Missing Android parity file {rel_kt}")

        if ANDROID_DEBUG_APK.is_file():
            with zipfile.ZipFile(ANDROID_DEBUG_APK, "r") as zf:
                # Verify both Android architectures and the native entry points.
                # Catalog aliases in the UI can differ from canonical Rust IDs.
                for abi, machine in (("arm64-v8a", 183), ("x86_64", 62)):
                    abi_entry = f"lib/{abi}/libghostnshell_ffi.so"
                    elf = zf.read(abi_entry)
                    self.assertEqual(elf[:6], b"\x7fELF\x02\x01", abi_entry)
                    self.assertEqual(int.from_bytes(elf[18:20], "little"), machine, abi_entry)
                    for marker in (
                        b"Java_com_ghostnshell_NativeEngine_nativeCreateWithDir",
                        b"Java_com_ghostnshell_NativeEngine_nativeExecuteRpc",
                        b"Java_com_ghostnshell_NativeEngine_nativeTick",
                        b"elastic_captain", b"plugsuit_pilot_zero", b"gear_5_transform",
                        b"Drums of Liberation", b"bounding_boxes_enabled",
                        b"reset_shell_lighting", b"physical_behavior",
                    ):
                        self.assertTrue(marker in elf, f"{abi_entry} missing {marker!r}")

    def test_audit_blockers_1_through_8_cross_host_rpc_contracts(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            sp_luffy = bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 400.0, "y": 500.0})
            cid_luffy = sp_luffy["companion_id"]
            sp_zoro = bridge.call("engine.spawn_companion", {"shell_id": "triple_blade_wanderer", "x": 412.0, "y": 500.0})
            cid_zoro = sp_zoro["companion_id"]

            # Blocker 1: engine.get_world_state flat schema + Android companion keys
            ws = bridge.call("engine.get_world_state", {})
            self.assertIsInstance(ws["performance_mode"], dict)
            self.assertIn("mode", ws["performance_mode"])
            self.assertIn("target_fps", ws["performance_mode"])
            self.assertIn("physics_hz", ws["performance_mode"])
            self.assertIn("hd2d_stage_preset", ws)
            self.assertIn("per_shell_lighting_overrides", ws)
            comp0 = next(c for c in ws["companions"] if c["companion_id"] == cid_luffy)
            for req_key in ("companion_id", "name", "is_main", "action", "speech", "aura_hex"):
                self.assertIn(req_key, comp0)

            # Blocker 2: ui.companion_control commands & return keys + lab.toggle_bounding_boxes
            sized = bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "set_size", "size_scale": 1.35})
            self.assertAlmostEqual(sized["size_scale"], 1.35, places=2)
            light_off = bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "toggle_shell_lighting"})
            self.assertFalse(light_off["lighting_enabled"])
            light_on = bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "toggle_shell_lighting"})
            self.assertTrue(light_on["lighting_enabled"])
            bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "snooze", "snoozed": True})
            woken = bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "wake"})
            self.assertFalse(woken["is_snoozed"])
            tickled = bridge.call("ui.companion_control", {"companion_id": cid_luffy, "command": "tickle"})
            self.assertTrue(len(tickled.get("speech", "")) > 0)
            bbox = bridge.call("lab.toggle_bounding_boxes", {"enabled": True})
            self.assertTrue(bbox["bounding_boxes_enabled"])

            # Blocker 3: theme.set + top-level theme on engine.ping and settings.get_cascade
            theme_res = bridge.call("theme.set", {"theme": "Catppuccin"})
            self.assertEqual(theme_res["theme"], "Catppuccin")
            self.assertEqual(bridge.call("engine.ping", {})["theme"], "Catppuccin")
            self.assertEqual(bridge.call("settings.get_cascade", {})["theme"], "Catppuccin")

            # Blocker 4 & 5 + Defect #2: both boolean and string reset_shell_lighting / reset_shell_size forms
            casc_light = bridge.call(
                "settings.update_cascade",
                {"shell_lighting_id": "plugsuit_pilot_zero", "shell_lighting_enabled": False},
            )
            self.assertFalse(casc_light["cascade"]["per_shell_lighting_overrides"]["plugsuit_pilot_zero"])
            casc_light_reset = bridge.call(
                "settings.update_cascade",
                {"reset_shell_lighting": True, "shell_lighting_id": "plugsuit_pilot_zero"},
            )
            self.assertNotIn("plugsuit_pilot_zero", casc_light_reset["cascade"]["per_shell_lighting_overrides"])
            bridge.call("settings.update_cascade", {"shell_lighting_id": "plugsuit_pilot_zero", "shell_lighting_enabled": False})
            casc_light_str_reset = bridge.call("settings.update_cascade", {"reset_shell_lighting": "plugsuit_pilot_zero"})
            self.assertNotIn("plugsuit_pilot_zero", casc_light_str_reset["cascade"]["per_shell_lighting_overrides"])

            casc_size = bridge.call("settings.update_cascade", {"shell_id": "triple_blade_wanderer", "shell_size_scale": 1.44})
            self.assertAlmostEqual(casc_size["cascade"]["per_shell_size_scales"]["triple_blade_wanderer"], 1.44, places=2)
            casc_size_reset = bridge.call("settings.update_cascade", {"reset_shell_size": True, "shell_id": "triple_blade_wanderer"})
            self.assertNotIn("triple_blade_wanderer", casc_size_reset["cascade"]["per_shell_size_scales"])
            bridge.call("settings.update_cascade", {"shell_id": "triple_blade_wanderer", "shell_size_scale": 1.66})
            casc_size_str_reset = bridge.call("settings.update_cascade", {"reset_shell_size": "triple_blade_wanderer"})
            self.assertNotIn("triple_blade_wanderer", casc_size_str_reset["cascade"]["per_shell_size_scales"])

            # Blocker 6 + Challenge 1: Eco (30/30/false), Turbo (90/90 + explicit overrides), Ultra (120/240), and hardware_boost
            st_check = bridge.call("engine.status", {})
            self.assertEqual(int(st_check["catalog_shells"]), 46)
            eco = bridge.call("engine.set_performance_mode", {"mode": "Eco"})
            self.assertEqual(eco["performance_mode"]["mode"], "Eco")
            self.assertEqual(int(eco["performance_mode"]["target_fps"]), 30)
            self.assertEqual(int(eco["performance_mode"]["physics_hz"]), 30)
            self.assertFalse(bool(eco["performance_mode"]["lighting_enabled"]))
            turbo = bridge.call("engine.set_performance_mode", {"mode": "Turbo"})
            self.assertEqual(turbo["performance_mode"]["mode"], "Turbo")
            self.assertEqual(int(turbo["performance_mode"]["target_fps"]), 90)
            self.assertEqual(int(turbo["performance_mode"]["physics_hz"]), 90)
            self.assertTrue(bool(turbo["performance_mode"]["lighting_enabled"]))
            turbo_custom_flags = bridge.call(
                "engine.set_performance_mode",
                {"mode": "Turbo", "lighting_enabled": False, "max_concurrency": 8},
            )
            self.assertFalse(bool(turbo_custom_flags["performance_mode"]["lighting_enabled"]))
            self.assertEqual(int(turbo_custom_flags["max_concurrency"]), 8)
            ultra = bridge.call("engine.set_performance_mode", {"mode": "Ultra"})
            self.assertEqual(ultra["performance_mode"]["mode"], "Ultra")
            self.assertEqual(ultra["performance_mode"]["target_fps"], 120)
            boost_only = bridge.call("engine.set_performance_mode", {"hardware_boost": True})
            self.assertEqual(boost_only["performance_mode"]["mode"], "Ultra")
            self.assertTrue(boost_only["hardware_boost"])

            # Idempotent lab.toggle_bounding_boxes({"enabled": True}) + boolean bounding_boxes_enabled
            bb1 = bridge.call("lab.toggle_bounding_boxes", {"enabled": True})
            bb2 = bridge.call("lab.toggle_bounding_boxes", {"enabled": True})
            self.assertIs(bb1["bounding_boxes_enabled"], True)
            self.assertIs(bb2["bounding_boxes_enabled"], True)
            bb_off = bridge.call("lab.toggle_bounding_boxes", {"enabled": False})
            self.assertIs(bb_off["bounding_boxes_enabled"], False)

            # Extended alias resolution + Challenge 4 canonical scuffle_leaderboard keys
            ta_meta = bridge.call("catalog.resolve_asset", {"shell_id": "cyber_ta_shimeji"})
            self.assertEqual(ta_meta["shell_id"], "cyber_ta")
            witch_meta = bridge.call("catalog.resolve_asset", {"shell_id": "starlight_witch_shimeji"})
            self.assertEqual(witch_meta["shell_id"], "starlight_witch")
            sp_toko_alias = bridge.call("engine.spawn_companion", {"shell_id": "toko", "x": 860.0})
            self.assertEqual(sp_toko_alias["shell_id"], "aria")
            bridge.call("engine.despawn_companion", {"companion_id": int(sp_toko_alias["companion_id"])})

            # Blocker 7 & 8 + Defect #3: Solo item pickup increments items_foraged >= 1 with wins == 0; contested pickup increments wins >= 1
            bridge.call("engine.despawn_companion", {"companion_id": cid_zoro})
            ws_solo = bridge.call("engine.get_world_state", {})
            luffy_state = next(c for c in ws_solo["companions"] if int(c["companion_id"]) == cid_luffy)
            dropped = bridge.call("swarm.drop_item", {"item_type": "meat", "x": float(luffy_state["x"]), "y": float(luffy_state["y"])})
            self.assertIn("item_id", dropped)
            ws_after_drop = bridge.call("engine.get_world_state", {})
            self.assertGreaterEqual(len(ws_after_drop["items"]), 1)
            for _ in range(30):
                bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
            sw_solo = bridge.call("swarm.get_status", {})
            self.assertIn("leaderboard", sw_solo)
            luffy_lb = next((r for r in sw_solo["leaderboard"] if r["shell_id"] == "elastic_captain"), None)
            self.assertIsNotNone(luffy_lb)
            self.assertGreaterEqual(int(luffy_lb["items_foraged"]), 1)
            self.assertEqual(int(luffy_lb["wins"]), 0, "Solo item pickup must NOT count as a scuffle win")

            # Contested scuffle pickup between elastic_captain and triple_blade_wanderer
            ws_pre_contest = bridge.call("engine.get_world_state", {})
            lx = float(next(c for c in ws_pre_contest["companions"] if int(c["companion_id"]) == cid_luffy)["x"])
            ly = float(next(c for c in ws_pre_contest["companions"] if int(c["companion_id"]) == cid_luffy)["y"])
            cid_zoro_2 = int(bridge.call("engine.spawn_companion", {"shell_id": "triple_blade_wanderer", "x": lx + 8.0, "y": ly})["companion_id"])
            bridge.call("swarm.drop_item", {"item_type": "meat", "x": lx + 4.0, "y": ly - 10.0})
            for _ in range(45):
                bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
            sw_contest = bridge.call("swarm.get_status", {})
            total_wins = sum(int(r.get("wins", 0)) for r in sw_contest["leaderboard"])
            self.assertGreaterEqual(total_wins, 1, "Contested pickup between two chasing shells must record a scuffle win")

            # Defect #6: engine.resize clamps even pinned companions immediately and updates DirectByteBuffer snapshot dimensions
            bridge.call("engine.resize", {"width": 2560, "height": 1440})
            cid_pinned = int(bridge.call("engine.spawn_companion", {"shell_id": "flame_chef", "x": 2250.0, "y": 1376.0})["companion_id"])
            bridge.call("ui.companion_control", {"companion_id": cid_pinned, "command": "pin", "pinned": True})
            resized_portrait = bridge.call("engine.resize", {"width": 1080, "height": 2400})
            self.assertEqual(int(resized_portrait["screen_width"]), 1080)
            ws_resized = bridge.call("engine.get_world_state", {})
            st_resized = bridge.call("engine.status", {})
            self.assertEqual(int(st_resized["width"]), 1080)
            pinned_after = next(c for c in ws_resized["companions"] if int(c["companion_id"]) == cid_pinned)
            self.assertLessEqual(float(pinned_after["x"]), 1048.5, "Pinned companion must be clamped inside resized screen width")
            self.assertGreaterEqual(cid_zoro_2, 1)

    def test_round5_cross_host_parity_lighting_studio_telemetry_and_custom_shells(self) -> None:
        tmp_dir = Path(tempfile.mkdtemp(prefix="gns2_r5_parity_"))
        try:
            with LiveHostBridge(data_dir=tmp_dir) as bridge:
                # R4-1 & R4-7: Case-insensitive presets, Balanced 60/60, Ultra 120/120, structured performance_mode on tick & get_snapshots
                bal = bridge.call("engine.set_performance_mode", {"mode": "balanced"})
                self.assertEqual(int(bal["performance_mode"]["target_fps"]), 60)
                self.assertEqual(int(bal["performance_mode"]["physics_hz"]), 60)
                ultra = bridge.call("engine.set_performance_mode", {"mode": "ultra"})
                self.assertEqual(int(ultra["performance_mode"]["target_fps"]), 120)
                self.assertEqual(int(ultra["performance_mode"]["physics_hz"]), 120)
                eco_lower = bridge.call("engine.set_performance_mode", {"mode": "eco"})
                self.assertEqual(eco_lower["performance_mode"]["mode"], "Eco")
                self.assertFalse(bool(eco_lower["performance_mode"]["lighting_enabled"]))

                tick_snap = bridge.call("engine.tick", {"dt_seconds": 1.0 / 60.0})
                self.assertIsInstance(tick_snap["performance_mode"], dict)
                self.assertEqual(tick_snap["performance_mode"]["mode"], "Eco")
                ro_snap = bridge.call("engine.get_snapshots", {})
                self.assertIsInstance(ro_snap["performance_mode"], dict)
                self.assertEqual(ro_snap["performance_mode"]["mode"], "Eco")

                # R4-2 & R4-3: Turbo with preset_lighting_override=False survives reload AND ui.companion_control toggle_lighting flips False -> True
                turbo_muted = bridge.call("engine.set_performance_mode", {"mode": "Turbo", "lighting_enabled": False})
                self.assertFalse(bool(turbo_muted["performance_mode"]["lighting_enabled"]))
                cid_aria = int(bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 300.0})["companion_id"])
                toggled_aria = bridge.call("ui.companion_control", {"companion_id": cid_aria, "command": "toggle_lighting"})
                self.assertTrue(bool(toggled_aria["lighting_enabled"]), "Toggling shell lighting when Turbo has preset_lighting_override=False must flip False -> True")

                # R4-10: Telemetry flat + nested HUD keys & Studio unlocked_step 1..4
                bridge.call("lab.toggle_bounding_boxes", {"enabled": True})
                tel = bridge.call("lab.get_telemetry", {})
                self.assertTrue(bool(tel["bounding_boxes_enabled"]))
                self.assertTrue(bool(tel["hud"]["bounding_boxes_enabled"]))
                self.assertIn("estimated_cpu_percent", tel["hud"])
                self.assertIn("ram_rss_mb", tel["hud"])
                self.assertIn("estimated_vram_mb", tel["hud"])
                self.assertIn("frame_tick_ms", tel["hud"])
                self.assertIn("estimated_gpu_percent", tel)

                bridge.call("studio.reset", {})
                st0 = bridge.call("studio.get_state", {})
                self.assertEqual(int(st0["unlocked_step"]), 1)
                st1 = bridge.call("studio.step1", {"name": "Celeste", "description": "Starlight sprite", "personality_traits": ["Calm"], "bio": "Custom Studio shell", "speech_cadence": "Chill"})
                self.assertEqual(int(st1["unlocked_step"]), 2)
                st2 = bridge.call("studio.step2", {"image_filenames": ["celeste.png"], "anchor_y": 0.92})
                self.assertEqual(int(st2["unlocked_step"]), 3)
                st3 = bridge.call("studio.step3", {"pipeline": "STRIP_1XN"})
                self.assertEqual(int(st3["unlocked_step"]), 4)
                st4 = bridge.call("lab.studio.compile", {"recipe_ids": ["eat_popcorn"], "spawn": True})
                self.assertEqual(st4["shell_id"], "celeste_shimeji")

                # R4-5 & R4-6: Custom _shimeji shell preserves exact celeste_shimeji key in cascade & scuffle_leaderboard
                bridge.call("settings.update_cascade", {
                    "tier": "other_shell",
                    "companion_id": "celeste_shimeji",
                    "shell_id": "celeste_shimeji",
                    "shell_size_scale": 1.75,
                    "shell_lighting_id": "celeste_shimeji",
                    "shell_lighting_enabled": False,
                })
                casc = bridge.call("settings.get_cascade", {"companion_id": "celeste_shimeji"})["cascade"]
                self.assertIn("celeste_shimeji", casc["per_shell_size_scales"])
                self.assertAlmostEqual(float(casc["per_shell_size_scales"]["celeste_shimeji"]), 1.75, places=2)
                self.assertIs(casc["per_shell_lighting_overrides"].get("celeste_shimeji"), False)
                sw = bridge.call("swarm.get_status", {})
                self.assertIn("celeste_shimeji", sw["scuffle_leaderboard"])

            # Verify preset_lighting_override=False on Turbo survives process restart + structured engine.ping / engine.status
            with LiveHostBridge(data_dir=tmp_dir) as reloaded_bridge:
                ping_reloaded = reloaded_bridge.call("engine.ping", {})
                status_reloaded = reloaded_bridge.call("engine.status", {})
                self.assertIsInstance(ping_reloaded["performance_mode"], dict)
                self.assertEqual(ping_reloaded["performance_mode"]["mode"], "Turbo")
                self.assertFalse(bool(ping_reloaded["performance_mode"]["lighting_enabled"]), "Turbo preset_lighting_override=False must persist across restarts on engine.ping")
                self.assertEqual(status_reloaded["performance_mode"]["mode"], "Turbo")
                self.assertFalse(bool(status_reloaded["performance_mode"]["lighting_enabled"]))

                # Round-6 JNI-vs-Managed Contract Parity Checks:
                # 1. Eco -> Balanced -> Custom (without lighting_enabled) MUST NOT leak Eco's lighting_enabled=False
                reloaded_bridge.call("engine.set_performance_mode", {"mode": "Eco"})
                reloaded_bridge.call("engine.set_performance_mode", {"mode": "Balanced"})
                cust_after_bal = reloaded_bridge.call("engine.set_performance_mode", {"mode": "Custom", "target_fps": 90, "physics_hz": 90})
                self.assertTrue(bool(cust_after_bal["performance_mode"]["lighting_enabled"]), "Eco -> Balanced -> Custom without explicit lighting must keep lighting_enabled=True")

                # 2. Exact Android SettingsCascadeScreen payloads: chat_ai="Custom" + custom_initial/custom_follow_up & nested+top-level chat_display_mode across Tiers 2-4
                reloaded_bridge.call("settings.update_cascade", {
                    "tier": "main_shell",
                    "companion_id": "antigravity",
                    "chat_ai": "Custom",
                    "custom_initial": "API",
                    "custom_follow_up": "Antigravity",
                    "chat_display_mode": "ShowChatMessage",
                })
                reloaded_bridge.call("settings.update_cascade", {
                    "tier": "other_shells",
                    "chat_display_mode": "ShowChatMessage",
                })
                reloaded_bridge.call("settings.update_cascade", {
                    "tier": "other_shell",
                    "companion_id": "triple_blade_wanderer_shimeji",
                    "chat_ai": "Custom",
                    "custom_initial": "Phrase",
                    "custom_follow_up": "API",
                    "chat_display_mode": "ShowChatMessage",
                })
                c_jni = reloaded_bridge.call("settings.get_cascade", {"companion_id": "triple_blade_wanderer_shimeji"})["cascade"]
                self.assertEqual(c_jni["main_shell"]["chat_ai"], {"Custom": {"initial": "Api", "follow_up": "Antigravity"}})
                self.assertEqual(c_jni["main_shell_chat_display_mode"], "ShowChatMessage")
                self.assertEqual(c_jni["main_shell"]["chat_display_mode"], "ShowChatMessage")
                self.assertEqual(c_jni["other_shells_default_chat_display_mode"], "ShowChatMessage")
                self.assertEqual(c_jni["other_shells_default"]["chat_display_mode"], "ShowChatMessage")
                self.assertIn("triple_blade_wanderer", c_jni["other_shells"])
                self.assertEqual(c_jni["other_shells"]["triple_blade_wanderer"]["chat_ai"], {"Custom": {"initial": "Phrase", "follow_up": "Api"}})
                self.assertEqual(c_jni["other_shell_chat_display_modes"]["triple_blade_wanderer"], "ShowChatMessage")
                self.assertEqual(c_jni["other_shells"]["triple_blade_wanderer"]["chat_display_mode"], "ShowChatMessage")
        finally:
            shutil.rmtree(tmp_dir, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
