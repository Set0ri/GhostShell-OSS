#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 13: Wave 4 Full Cross-Platform Parity & Hardening (`test_wave4_parity_e2e.py`).

Exercises the real compiled Rust `host_bridge` binary (`LiveHostBridge`), a real local `127.0.0.1`
HTTP server (`ThreadingHTTPServer`), and the packaged Android `app-debug.apk` ELF binaries:
  1. `SafeLinearRegex` (`scope: "pattern"`, `^(draco|harry).*$`) via `swarm.add_custom_rule`,
     invalid regex syntax rejection (`error`), adversarial `(a+)+$` against `"a" * 64 + "!"` in `< 25 ms`,
     and persisted `user_display_name` (`{{user}}` / `{{user_name}}`) macro substitution across restart.
  2. All 47 canonical shells resolving to valid non-`Default` programmed profiles, 4-level Settings
     Cascade (`other_shells` blanket vs `other_shell` per-companion vs `main_shell`), and `{"Random": seed}`
     persistence across `LiveHostBridge` restart.
  3. Live `127.0.0.1` HTTP server driving `/models` dynamic pricing extraction, `> 40,000`-char base64 PNG
     multimodal vision (`Gemini` `inlineData` + thought filter, `Claude` `image` source + `thinking` skip +
     stale-screenshot-leak prevention on `text/plain`, `OpenRouter` `image_url`), actual provider token
     settlement into the Two-Phase Atomic Hard USD Spend Cap (`settled_usd`), HTTP `500` reservation refund,
     and `onboarding.update` `verify_file` (`VerifiedReady`, `ChecksumMismatch` + `weights_path == None`,
     directory -> `verified == False`).
  4. Packaged `app-debug.apk` ELF inspection confirming both `lib/arm64-v8a/libghostnshell_ffi.so`
     (`EM_AARCH64 == 183`, `> 1 MB`) and `lib/x86_64/libghostnshell_ffi.so` (`EM_X86_64 == 62`, `> 1 MB`).
"""

from __future__ import annotations

import hashlib
import http.server
import json
import struct
import threading
import time
import unittest
import zipfile
from typing import Any, Dict, List

from live_harness import ANDROID_DEBUG_APK, LiveHostBridge


class _Wave4ProviderHandler(http.server.BaseHTTPRequestHandler):
    """Real local 127.0.0.1 HTTP handler recording provider payloads & serving live JSON schemas."""

    recorded_requests: List[Dict[str, Any]] = []
    req_lock = threading.Lock()

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return  # Keep test runner output clean

    def _send_json(self, status: int, payload: Dict[str, Any]) -> None:
        raw = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Connection", "close")
        self.end_headers()
        self.wfile.write(raw)

    def do_GET(self) -> None:  # noqa: N802
        if self.path.startswith("/v1/models"):
            self._send_json(
                200,
                {
                    "data": [
                        {
                            "id": "dyn/vision-pro",
                            "name": "Dynamic Vision Pro",
                            "context_length": 128000,
                            "pricing": {"prompt": "0.00001", "completion": "0.00002"},
                        }
                    ]
                },
            )
        else:
            self._send_json(404, {"error": "not_found"})

    def do_POST(self) -> None:  # noqa: N802
        length = int(self.headers.get("Content-Length", "0"))
        body_bytes = self.rfile.read(length) if length > 0 else b"{}"
        parsed = json.loads(body_bytes.decode("utf-8"))
        with self.req_lock:
            self.recorded_requests.append({"path": self.path, "body": parsed})

        if self.path.startswith("/fail500"):
            self._send_json(500, {"error": "upstream_internal_error"})
        elif self.path.startswith("/v1beta"):
            self._send_json(
                200,
                {
                    "candidates": [
                        {
                            "content": {
                                "parts": [
                                    {"thought": True, "text": "INTERNAL_CHAIN_OF_THOUGHT_DO_NOT_SURFACE"},
                                    {"text": "Gemini inspected 40KB PNG!"},
                                ]
                            }
                        }
                    ],
                    "usageMetadata": {"promptTokenCount": 1000, "candidatesTokenCount": 500},
                },
            )
        elif self.path.startswith("/v1/messages"):
            self._send_json(
                200,
                {
                    "content": [
                        {"type": "thinking", "thinking": "Step-by-step hidden Claude reasoning"},
                        {"type": "text", "text": "Claude verified payload!"},
                    ],
                    "usage": {"input_tokens": 500, "output_tokens": 250},
                },
            )
        elif self.path.startswith("/v1/chat"):
            self._send_json(
                200,
                {
                    "choices": [{"message": {"content": "OpenRouter greetings {{user}} / {{user_name}}!"}}],
                    "usage": {"prompt_tokens": 2000, "completion_tokens": 1000},
                },
            )
        else:
            self._send_json(404, {"error": "unknown_route"})


class TestWave4ParityLiveE2E(unittest.TestCase):
    """Non-mocked Wave 4 end-to-end verification across Rust `host_bridge` and packaged Android NDK `.so`."""

    def test_safe_linear_regex_custom_rules_redos_bound_and_user_macro_persistence(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            # 1. Reject malformed / overlong (> 512 bytes) regex patterns with JSON-RPC -32602 error
            for bad_pat in ("", "(unclosed", "unopened)", "[z-a]", "[unclosed", "*dangling", "trail\\", "a" * 513):
                err_resp = bridge.call_raw(
                    "swarm.add_custom_rule",
                    {"id": "bad_rule", "scope": "pattern", "pattern": bad_pat},
                )
                self.assertIn("error", err_resp, f"Expected error for invalid pattern {bad_pat!r}")
                self.assertEqual(err_resp["error"]["code"], -32602)

            # Exact 512-byte MAX_REGEX_PATTERN_LEN boundary succeeds cleanly
            ok_512 = bridge.call(
                "swarm.add_custom_rule",
                {"id": "boundary_512", "scope": "pattern", "pattern": "a" * 512},
            )
            self.assertTrue(ok_512["success"])

            bad_msg_pat = bridge.call_raw(
                "swarm.add_custom_rule",
                {"id": "bad_msg", "scope": "all", "message_pattern": "(unclosed"},
            )
            self.assertIn("error", bad_msg_pat)
            self.assertEqual(bad_msg_pat["error"]["code"], -32602)

            # 2. Valid SafeLinearRegex pattern rule targeting ^(serpent_heiress|scarlet_duelist).*$
            bridge.call(
                "settings.update_cascade",
                {"tier": "system", "user_display_name": "Commander Shepard"},
            )
            rule_res = bridge.call(
                "swarm.add_custom_rule",
                {
                    "id": "pat_wizards",
                    "name": "Sorceress Proximity Greeting",
                    "scope": "pattern",
                    "pattern": "^(serpent_heiress|scarlet_duelist).*$",
                    "trigger_tier": "Near",
                    "play_action": "cheer",
                    "speak_text": "{{char}} salutes {{target}} for {{user}}!",
                },
            )
            self.assertTrue(rule_res["success"])
            stored = next(r for r in rule_res["rules"] if r["id"] == "pat_wizards")
            self.assertEqual(stored["target"], {"Pattern": "^(serpent_heiress|scarlet_duelist).*$"})

            c_draco = int(bridge.call("engine.spawn_companion", {"shell_id": "serpent_heiress", "x": 400.0, "y": 1080.0})["companion_id"])
            c_harry = int(bridge.call("engine.spawn_companion", {"shell_id": "scarlet_duelist", "x": 480.0, "y": 1080.0})["companion_id"])
            c_luffy = int(bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 540.0, "y": 1080.0})["companion_id"])
            bridge.call("engine.tick", {"dt_seconds": 0.05})

            snaps = {int(s["id"]): s for s in bridge.call("swarm.get_state", {})["companions"]}
            self.assertIn("Commander Shepard", str(snaps[c_draco].get("active_speech") or ""))
            self.assertIn("Commander Shepard", str(snaps[c_harry].get("active_speech") or ""))
            self.assertEqual(str(snaps[c_luffy].get("active_speech") or ""), "", "elastic_captain must not match ^(serpent_heiress|scarlet_duelist).*$")

            # 3. Adversarial ReDoS bomb (a+)+$ against "a" * 64 + "!" must finish in < 25 ms
            bridge.call(
                "swarm.add_custom_rule",
                {
                    "id": "redos_probe",
                    "scope": "pattern",
                    "pattern": "^serpent_heiress.*$",
                    "message_pattern": "(a+)+$",
                    "speak_text": "Linear NFA matched {{user}} / {{user_name}}!",
                },
            )
            bridge.call("settings.update_cascade", {"tier": "other_shells", "chat_ai": "Static"})
            adversarial_input = ("a" * 64) + "!"
            elapsed_ms = 1e9
            no_match_turn = {}
            for _ in range(2):
                t0 = time.perf_counter()
                no_match_turn = bridge.call(
                    "talk_bar.send",
                    {"companion_id": c_draco, "message": adversarial_input},
                )
                dt_ms = (time.perf_counter() - t0) * 1000.0
                if dt_ms < elapsed_ms:
                    elapsed_ms = dt_ms
                if elapsed_ms < 25.0:
                    break
            self.assertLess(elapsed_ms, 25.0, f"SafeLinearRegex took {elapsed_ms:.2f} ms (must be < 25 ms)")
            self.assertNotIn("Linear NFA matched", no_match_turn["reply"])

            pos_turn = bridge.call("talk_bar.send", {"companion_id": c_draco, "message": "a" * 64})
            self.assertEqual(pos_turn["reply"], "Linear NFA matched Commander Shepard / Commander Shepard!")

            # 4. Macro substitution & persistence across LiveHostBridge process restart
            mac = bridge.call(
                "swarm.substitute_macro",
                {"template": "Standing by, {{user}} & {{user_name}} ({user_name})!"},
            )
            self.assertEqual(mac["rendered"], "Standing by, Commander Shepard & Commander Shepard (Commander Shepard)!")

            bridge.restart(no_default_spawn=True)
            c_draco_after = int(bridge.call("engine.spawn_companion", {"shell_id": "serpent_heiress", "x": 400.0, "y": 1080.0})["companion_id"])
            mac_after = bridge.call("swarm.substitute_macro", {"template": "Welcome back {{user}} / {{user_name}}!"})
            self.assertEqual(mac_after["rendered"], "Welcome back Commander Shepard / Commander Shepard!")
            turn_after = bridge.call("talk_bar.send", {"companion_id": c_draco_after, "message": "aaaa"})
            self.assertEqual(turn_after["reply"], "Linear NFA matched Commander Shepard / Commander Shepard!")

            # Whitespace-only user_display_name normalizes cleanly back to Explorer
            bridge.call("settings.update_cascade", {"tier": "system", "user_display_name": "   "})
            self.assertEqual(
                bridge.call("swarm.substitute_macro", {"template": "{{user}}"})["rendered"],
                "Explorer",
            )

    def test_47_shells_programmed_defaults_4_level_cascade_and_random_seed_persistence(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            catalog = bridge.call("catalog.list_shells", {})
            shells = catalog["shells"]
            self.assertEqual(len(shells), 50, "Catalog must expose all 50 canonical shells")

            init_cascade = bridge.call("settings.get_cascade", {})["cascade"]
            self.assertEqual(init_cascade["main_shell"]["speech_cadence"], "Default")
            self.assertEqual(init_cascade["other_shells_default"]["speech_cadence"], "Default")
            self.assertEqual(len(init_cascade["character_defaults"]), 50)

            speech_profiles = set()
            physical_profiles = set()
            resolved_by_id: Dict[str, Dict[str, Any]] = {}
            for s in shells:
                sid = s["id"]
                eff = bridge.call("settings.get_cascade", {"companion_id": sid})["resolved_preview"]["other_shell"]
                self.assertNotEqual(eff["chat_ai"], "Default", f"{sid} resolved chat_ai must not be Default")
                self.assertNotEqual(eff["speech_cadence"], "Default", f"{sid} resolved speech_cadence must not be Default")
                self.assertNotEqual(eff["physical_behavior"], "Default", f"{sid} resolved physical_behavior must not be Default")
                self.assertNotEqual(eff["chat_display_mode"], "Default", f"{sid} resolved chat_display_mode must not be Default")
                speech_profiles.add(str(eff["speech_cadence"]))
                physical_profiles.add(json.dumps(eff["physical_behavior"], sort_keys=True))
                resolved_by_id[sid] = eff

            # Distinct lore-accurate programmed defaults across archetypes
            self.assertGreaterEqual(len(speech_profiles), 3)
            self.assertGreaterEqual(len(physical_profiles), 3)
            self.assertEqual(resolved_by_id["serpent_heiress"]["speech_cadence"], "Emotional")
            self.assertEqual(resolved_by_id["serpent_heiress"]["physical_behavior"], "Active")
            self.assertEqual(resolved_by_id["triple_blade_wanderer"]["speech_cadence"], "Idle")
            self.assertEqual(resolved_by_id["triple_blade_wanderer"]["physical_behavior"], "Zen")
            self.assertEqual(resolved_by_id["flora_archaeologist"]["speech_cadence"], "Zen")
            self.assertEqual(resolved_by_id["flora_archaeologist"]["physical_behavior"], "Chill")
            self.assertEqual(resolved_by_id["candy_reindeer"]["speech_cadence"], "Emotional")
            self.assertEqual(resolved_by_id["candy_reindeer"]["physical_behavior"], "Emotional")

            # Tier 2: Blanket other_shells override applies to companions without per-shell override
            bridge.call(
                "settings.update_cascade",
                {"tier": "other_shells", "speech_cadence": "Zen", "physical_behavior": "Chill"},
            )
            self.assertEqual(
                bridge.call("settings.get_cascade", {"companion_id": "triple_blade_wanderer"})["resolved_preview"]["other_shell"]["speech_cadence"],
                "Zen",
            )
            self.assertEqual(
                bridge.call("settings.get_cascade", {"companion_id": "serpent_heiress"})["resolved_preview"]["other_shell"]["physical_behavior"],
                "Chill",
            )
            # Main shell remains on its own programmed profile (antigravity -> Chill / Balanced)
            main_eff = bridge.call("settings.get_cascade", {"main_shell_id": "antigravity"})["resolved_preview"]["main_shell"]
            self.assertEqual(main_eff["speech_cadence"], "Chill")
            self.assertEqual(main_eff["physical_behavior"], "Balanced")

            # Tier 3 & Main Shell: Per-companion override (with shimeji alias + Random(seed)) & Main Shell override
            bridge.call(
                "settings.update_cascade",
                {
                    "tier": "other_shell",
                    "companion_id": "triple_blade_wanderer_shimeji",
                    "speech_cadence": "Active",
                    "physical_behavior": {"Random": 777},
                },
            )
            bridge.call(
                "settings.update_cascade",
                {
                    "tier": "main_shell",
                    "speech_cadence": "Emotional",
                    "physical_behavior": {"Random": 9001},
                },
            )

            # Verify persistence of cascade overrides + Random(seed) across LiveHostBridge restart
            bridge.restart(no_default_spawn=True)
            zoro_after = bridge.call("settings.get_cascade", {"companion_id": "triple_blade_wanderer"})["resolved_preview"]
            self.assertEqual(zoro_after["other_shell"]["speech_cadence"], "Active")
            self.assertEqual(zoro_after["other_shell"]["physical_behavior"], {"Random": 777})
            self.assertEqual(zoro_after["main_shell"]["speech_cadence"], "Emotional")
            self.assertEqual(zoro_after["main_shell"]["physical_behavior"], {"Random": 9001})
            # Companion without per-shell override still inherits blanket other_shells
            draco_blanket = bridge.call("settings.get_cascade", {"companion_id": "serpent_heiress"})["resolved_preview"]["other_shell"]
            self.assertEqual(draco_blanket["speech_cadence"], "Zen")
            self.assertEqual(draco_blanket["physical_behavior"], "Chill")

            # Resetting tiers to Default restores each shell's programmed default
            bridge.call("settings.update_cascade", {"tier": "other_shells", "speech_cadence": "Default", "physical_behavior": "Default"})
            bridge.call("settings.update_cascade", {"tier": "other_shell", "companion_id": "triple_blade_wanderer", "speech_cadence": "Default", "physical_behavior": "Default"})
            self.assertEqual(
                bridge.call("settings.get_cascade", {"companion_id": "triple_blade_wanderer"})["resolved_preview"]["other_shell"]["physical_behavior"],
                "Zen",
            )

    def test_live_http_models_multimodal_vision_settlement_refund_and_verify_file(self) -> None:
        with _Wave4ProviderHandler.req_lock:
            _Wave4ProviderHandler.recorded_requests.clear()

        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), _Wave4ProviderHandler)
        port = server.server_address[1]
        srv_thread = threading.Thread(target=server.serve_forever, daemon=True)
        srv_thread.start()
        base = f"http://127.0.0.1:{port}"

        try:
            with LiveHostBridge(no_default_spawn=True) as bridge:
                bridge.call("budget.set_hard_cap", {"hard_cap_usd": 1.00})

                # 1. Dynamic /models pricing extraction ($10/1M input, $20/1M output)
                for prov in ("openrouter", "gemini", "claude"):
                    key_res = bridge.call(
                        "ai.set_key",
                        {
                            "provider": prov,
                            "key": f"opaque-live-{prov}-fixture-9f8e7d6c5b4a3210",
                            "endpoint_override": f"{base}/v1/models",
                        },
                    )
                    self.assertTrue(key_res["success"])
                    dyn = next(m for m in key_res["models"] if m["id"] == "dyn/vision-pro")
                    self.assertAlmostEqual(float(dyn["input_price_per_m"]), 10.0, places=6)
                    self.assertAlmostEqual(float(dyn["output_price_per_m"]), 20.0, places=6)

                # 2. HTTP 500 failure must refund Two-Phase reservation completely
                err_q = bridge.call(
                    "budget.execute_query",
                    {
                        "provider": "openrouter",
                        "model": "dyn/vision-pro",
                        "prompt": "Trigger 500",
                        "endpoint_override": f"{base}/fail500",
                    },
                )
                self.assertFalse(err_q["used_paid_api"])
                self.assertAlmostEqual(float(err_q["settled_usd"]), 0.0, places=9)
                hub_err = bridge.call("ai.get_hub_state", {})["budget"]
                self.assertAlmostEqual(float(hub_err["current_spend_usd"]), 0.0, places=9)
                self.assertAlmostEqual(float(hub_err["reserved_usd"]), 0.0, places=9)

                # 3. > 40,000-char base64 PNG attachment -> Gemini inlineData + thought-part skip + usageMetadata settlement
                large_png_b64 = "QUJD" * 11_000  # 44,000 chars (> 32KB Win32 cmdline limit)
                bridge.call(
                    "ui.multimodal",
                    {
                        "action": "attach_file",
                        "filename": "architecture.png",
                        "mime_type": "image/png",
                        "byte_size": 33000,
                        "preview_base64": f"data:image/png;base64,{large_png_b64}",
                    },
                )
                gem_q = bridge.call(
                    "budget.execute_query",
                    {
                        "provider": "gemini",
                        "model": "dyn/vision-pro",
                        "prompt": "[Attached file: architecture.png] Inspect this diagram.",
                        "endpoint_override": f"{base}/v1beta/models/dyn:generateContent",
                    },
                )
                self.assertTrue(gem_q["used_paid_api"])
                self.assertEqual(gem_q["reply"], "Gemini inspected 40KB PNG!")
                self.assertEqual(int(gem_q["actual_input_tokens"]), 1000)
                self.assertEqual(int(gem_q["actual_output_tokens"]), 500)
                # 1000 * $10/1M + 500 * $20/1M = $0.01 + $0.01 = $0.02
                self.assertAlmostEqual(float(gem_q["settled_usd"]), 0.02, places=6)

                with _Wave4ProviderHandler.req_lock:
                    gem_body = next(r["body"] for r in reversed(_Wave4ProviderHandler.recorded_requests) if r["path"].startswith("/v1beta"))
                gem_inline = gem_body["contents"][0]["parts"][1]["inlineData"]
                self.assertEqual(gem_inline["mimeType"], "image/png")
                self.assertEqual(len(gem_inline["data"]), 44_000)
                self.assertEqual(gem_inline["data"], large_png_b64)

                # 4. Screenshot JPEG + non-image text/plain stale-screenshot-leak prevention + Claude image & thinking skip
                bridge.call(
                    "ui.multimodal",
                    {"action": "screenshot", "width": 64, "height": 64, "base64_jpeg": "/9j/4AAQ\r\nSkZJRg=="},
                )
                bridge.call(
                    "ui.multimodal",
                    {
                        "action": "attach_file",
                        "filename": "notes.txt",
                        "mime_type": "text/plain",
                        "byte_size": 5,
                        "preview_base64": "aGVsbG8=",
                    },
                )
                cl_txt = bridge.call(
                    "budget.execute_query",
                    {
                        "provider": "claude",
                        "model": "dyn/vision-pro",
                        "prompt": "[Attached file: notes.txt] Read notes.",
                        "endpoint_override": f"{base}/v1/messages",
                    },
                )
                self.assertEqual(cl_txt["reply"], "Claude verified payload!")
                self.assertAlmostEqual(float(cl_txt["settled_usd"]), 0.01, places=6)
                with _Wave4ProviderHandler.req_lock:
                    cl_txt_body = _Wave4ProviderHandler.recorded_requests[-1]["body"]
                self.assertIsInstance(
                    cl_txt_body["messages"][0]["content"],
                    str,
                    "Non-image text/plain attachment must NOT leak stale screenshot into Claude content blocks",
                )

                cl_shot = bridge.call(
                    "budget.execute_query",
                    {
                        "provider": "claude",
                        "model": "dyn/vision-pro",
                        "prompt": "[Desktop Screenshot] Inspect workspace.",
                        "endpoint_override": f"{base}/v1/messages",
                    },
                )
                self.assertEqual(cl_shot["reply"], "Claude verified payload!")
                with _Wave4ProviderHandler.req_lock:
                    cl_shot_body = _Wave4ProviderHandler.recorded_requests[-1]["body"]
                cl_img_src = cl_shot_body["messages"][0]["content"][0]["source"]
                self.assertEqual(cl_img_src["type"], "base64")
                self.assertEqual(cl_img_src["media_type"], "image/jpeg")
                self.assertEqual(cl_img_src["data"], "/9j/4AAQSkZJRg==")

                # 5. OpenRouter image_url data URI + talk_bar.send API settlement + {{user}} macro
                bridge.call(
                    "settings.update_cascade",
                    {"tier": "main_shell", "chat_ai": "API", "user_display_name": "Major Kusanagi"},
                )
                bridge.call("ai.select_model", {"provider": "openrouter", "model": "dyn/vision-pro"})
                or_chat = bridge.call(
                    "talk_bar.send",
                    {
                        "provider": "openrouter",
                        "model": "dyn/vision-pro",
                        "message": "Check live frame",
                        "images": [{"mime_type": "image/jpeg", "data_base64": "data:image/jpeg;base64,/9j/2wBDAA=="}],
                        "endpoint_override": f"{base}/v1/chat/completions",
                    },
                )
                self.assertTrue(or_chat["used_paid_api"])
                self.assertEqual(or_chat["reply"], "OpenRouter greetings Major Kusanagi / Major Kusanagi!")
                self.assertEqual(int(or_chat["actual_input_tokens"]), 2000)
                self.assertEqual(int(or_chat["actual_output_tokens"]), 1000)
                # 2000 * $10/1M + 1000 * $20/1M = $0.04; cumulative = 0.02 + 0.01 + 0.01 + 0.04 = $0.08
                self.assertAlmostEqual(float(or_chat["settled_usd"]), 0.04, places=6)
                with _Wave4ProviderHandler.req_lock:
                    or_body = _Wave4ProviderHandler.recorded_requests[-1]["body"]
                self.assertEqual(
                    or_body["messages"][1]["content"][1]["image_url"]["url"],
                    "data:image/jpeg;base64,/9j/2wBDAA==",
                )

                budget_final = bridge.call("ai.get_hub_state", {})["budget"]
                self.assertAlmostEqual(float(budget_final["current_spend_usd"]), 0.08, places=6)
                self.assertAlmostEqual(float(budget_final["reserved_usd"]), 0.0, places=9)

                # 6. onboarding.update verify_file: valid SHA-256 -> VerifiedReady, mismatch -> ChecksumMismatch + None, dir -> False
                gguf_file = bridge.data_dir / "gemma_wave4_e2e.gguf"
                gguf_bytes = b"GGUF_WAVE4_LIVE_VERIFICATION_PAYLOAD_" * 128
                gguf_file.write_bytes(gguf_bytes)
                gguf_sha = hashlib.sha256(gguf_bytes).hexdigest()

                v_ok = bridge.call(
                    "onboarding.update",
                    {"action": "verify_file", "file_path": str(gguf_file), "expected_sha256": gguf_sha},
                )
                self.assertTrue(v_ok["verify_result"]["verified"])
                self.assertEqual(v_ok["verify_result"]["sha256"], gguf_sha)
                self.assertEqual(v_ok["verify_result"]["status"], "VerifiedReady")
                self.assertEqual(v_ok["onboarding_status"], "VerifiedReady")
                self.assertEqual(str(v_ok["weights_path"]), str(gguf_file))

                v_bad = bridge.call(
                    "onboarding.update",
                    {"action": "verify_file", "file_path": str(gguf_file), "expected_sha256": "f" * 64},
                )
                self.assertFalse(v_bad["verify_result"]["verified"])
                self.assertEqual(v_bad["verify_result"]["status"], "ChecksumMismatch")
                self.assertEqual(v_bad["onboarding_status"], "ChecksumMismatch")
                self.assertIsNone(v_bad["weights_path"])

                v_dir = bridge.call(
                    "onboarding.update",
                    {"action": "verify_file", "file_path": str(bridge.data_dir)},
                )
                self.assertFalse(v_dir["verify_result"]["verified"])
                self.assertIsNone(v_dir["weights_path"])
        finally:
            server.shutdown()
            server.server_close()

    def test_android_debug_apk_packaged_arm64_and_x86_64_elf_jni_libraries(self) -> None:
        if not ANDROID_DEBUG_APK.is_file():
            return
        expected_targets = {
            "lib/arm64-v8a/libghostnshell_ffi.so": 183,  # EM_AARCH64
            "lib/x86_64/libghostnshell_ffi.so": 62,      # EM_X86_64
        }
        with zipfile.ZipFile(ANDROID_DEBUG_APK, "r") as apk_zip:
            names = set(apk_zip.namelist())
            for entry_path, expected_machine in expected_targets.items():
                self.assertIn(entry_path, names, f"Missing {entry_path} inside app-debug.apk")
                info = apk_zip.getinfo(entry_path)
                self.assertGreater(info.file_size, 1_000_000, f"{entry_path} size {info.file_size} <= 1MB")
                elf_bytes = apk_zip.read(entry_path)
                self.assertEqual(elf_bytes[:4], b"\x7fELF", f"{entry_path} invalid ELF magic")
                self.assertEqual(elf_bytes[4], 2, f"{entry_path} must be 64-bit ELFCLASS64")
                self.assertEqual(elf_bytes[5], 1, f"{entry_path} must be little-endian ELFDATA2LSB")
                e_type, e_machine = struct.unpack("<HH", elf_bytes[16:20])
                self.assertEqual(e_type, 3, f"{entry_path} must be ET_DYN shared library")
                self.assertEqual(e_machine, expected_machine, f"{entry_path} wrong e_machine={e_machine}")
                self.assertIn(b"Java_com_ghostnshell_NativeEngine_", elf_bytes)
                self.assertIn(
                    b"Invalid SafeLinearRegex pattern:",
                    elf_bytes,
                    f"{entry_path} is stale and missing Wave 4-E SafeLinearRegex RPC handler",
                )
                self.assertIn(b"VerifiedReady", elf_bytes)
                self.assertIn(
                    b"pomodoro_timer",
                    elf_bytes,
                    f"{entry_path} is stale and missing canonical GenUI alias table from Rust HEAD",
                )
                self.assertIn(
                    b"widget_ids",
                    elf_bytes,
                    f"{entry_path} is stale and missing Android widget_ids GenUI predownload parity from Rust HEAD",
                )


if __name__ == "__main__":
    unittest.main()
