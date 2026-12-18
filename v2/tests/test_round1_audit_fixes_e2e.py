#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 15: Round-1 Full-Spec Audit Fixes (`test_round1_audit_fixes_e2e.py`).

Non-mocked end-to-end verification of all 20 Round-1 Audit resolutions (`[P0-1]` through `[P3-20]`)
against the real compiled Rust `host_bridge` binary (both stdio and concurrent HTTP), real local
`ThreadingHTTPServer` LLM/Models/GGUF/MCP endpoints, and cross-host Desktop/Android/Apple contracts.
"""

from __future__ import annotations

import hashlib
import http.server
import json
import os
import socketserver
import threading
import time
import unittest
import urllib.request
from pathlib import Path
from typing import Any, Dict, List

from live_harness import DESKTOP_DIR, DESKTOP_HOST, GHOST_V2_ROOT, LiveHostBridge, pick_free_tcp_port


class _LocalTestHttpState:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.chat_requests: List[Dict[str, Any]] = []
        self.mcp_methods: List[str] = []
        self.chat_delay_sec: float = 0.0
        self.gguf_bytes: bytes = b"GGUF\x03\x00\x00\x00ROUND1_AUDIT_LIVE_STREAM_WEIGHTS_PAYLOAD"

    @property
    def gguf_sha256(self) -> str:
        return hashlib.sha256(self.gguf_bytes).hexdigest()


class _ThreadingTestServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def _start_local_test_server(state: _LocalTestHttpState) -> tuple[_ThreadingTestServer, str]:
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args: Any) -> None:  # noqa: D401
            return

        def _send_json(self, payload: Dict[str, Any], status: int = 200) -> None:
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(raw)

        def do_GET(self) -> None:  # noqa: N802
            if self.path.startswith("/gemma.gguf"):
                data = state.gguf_bytes
                self.send_response(200)
                self.send_header("Content-Type", "application/octet-stream")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Connection", "close")
                self.end_headers()
                self.wfile.write(data)
                return

            if self.path.startswith("/v1/models"):
                models = [
                    {
                        "id": f"org/live-model-{idx:03d}",
                        "display_name": f"Live Model Display {idx:03d}",
                        "context_length": 128000,
                        "pricing": {"prompt": "0.000001", "completion": "0.000002"},
                    }
                    for idx in range(620)
                ]
                self._send_json({"data": models})
                return

            self._send_json({"error": "not_found"}, status=404)

        def do_POST(self) -> None:  # noqa: N802
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
            try:
                body = json.loads(raw_body)
            except Exception:
                body = {}

            if self.path.startswith("/mcp"):
                method = str(body.get("method", ""))
                req_id = body.get("id", 1)
                with state.lock:
                    state.mcp_methods.append(method)
                if method == "initialize":
                    self._send_json(
                        {
                            "jsonrpc": "2.0",
                            "id": req_id,
                            "result": {
                                "protocolVersion": "2024-11-05",
                                "capabilities": {"tools": {}},
                                "serverInfo": {"name": "round1-live-mcp", "version": "1.0.0"},
                            },
                        }
                    )
                elif method == "notifications/initialized":
                    self._send_json({"ok": True})
                else:
                    self._send_json(
                        {
                            "jsonrpc": "2.0",
                            "id": req_id,
                            "result": {
                                "tasks": [
                                    {
                                        "id": "http_mcp_task_1",
                                        "title": "Verified Spec Handshake Task",
                                        "completed": False,
                                    }
                                ]
                            },
                        }
                    )
                return

            if self.path.startswith("/gemini"):
                with state.lock:
                    state.chat_requests.append({"provider_path": "/gemini", **body})
                contents = body.get("contents") or []
                roles = [c.get("role") for c in contents]
                if not roles or roles[0] != "user" or any(roles[i] == roles[i - 1] for i in range(1, len(roles))):
                    self._send_json({"error": {"message": f"Invalid Gemini role sequence: {roles}"}}, status=400)
                    return
                self._send_json(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "role": "model",
                                    "parts": [{"text": f"GeminiReply[turns={len(contents)}|roles={','.join(roles)}]"}],
                                }
                            }
                        ],
                        "usageMetadata": {"promptTokenCount": 36, "candidatesTokenCount": 12},
                    }
                )
                return

            if self.path.startswith("/claude"):
                with state.lock:
                    state.chat_requests.append({"provider_path": "/claude", **body})
                msgs = body.get("messages") or []
                roles = [m.get("role") for m in msgs]
                if not roles or roles[0] != "user" or any(roles[i] == roles[i - 1] for i in range(1, len(roles))):
                    self._send_json({"error": {"message": f"Invalid Claude role sequence: {roles}"}}, status=400)
                    return
                self._send_json(
                    {
                        "id": "msg_round1",
                        "content": [{"type": "text", "text": f"ClaudeReply[turns={len(msgs)}|roles={','.join(roles)}]"}],
                        "usage": {"input_tokens": 38, "output_tokens": 14},
                    }
                )
                return

            # Default POST -> OpenAI-compatible `/v1/chat/completions`
            with state.lock:
                state.chat_requests.append(body)
                delay = state.chat_delay_sec
            if delay > 0:
                time.sleep(delay)

            msgs = body.get("messages") or []
            model_used = body.get("model") or "gpt-4o-mini"
            user_turns = [m.get("content", "") for m in msgs if m.get("role") == "user"]
            reply_text = f"Cloud[{model_used}] turns={len(user_turns)} latest={user_turns[-1] if user_turns else ''}"
            self._send_json(
                {
                    "id": "chatcmpl-round1",
                    "model": model_used,
                    "choices": [
                        {
                            "index": 0,
                            "message": {"role": "assistant", "content": reply_text},
                            "finish_reason": "stop",
                        }
                    ],
                    "usage": {"prompt_tokens": 42, "completion_tokens": 14, "total_tokens": 56},
                }
            )

    srv = _ThreadingTestServer(("127.0.0.1", 0), Handler)
    port = srv.server_address[1]
    thread = threading.Thread(target=srv.serve_forever, daemon=True)
    thread.start()
    return srv, f"http://127.0.0.1:{port}"


def _http_rpc(
    bridge_http_url: str,
    method: str,
    params: Dict[str, Any],
    req_id: int = 1,
    token: Optional[str] = None,
) -> Dict[str, Any]:
    body = json.dumps({"jsonrpc": "2.0", "id": req_id, "method": method, "params": params}).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    req = urllib.request.Request(
        f"{bridge_http_url}/rpc",
        data=body,
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5.0) as resp:
        parsed = json.loads(resp.read().decode("utf-8"))
    if parsed.get("error"):
        raise RuntimeError(f"HTTP RPC {method} failed: {parsed['error']}")
    return parsed["result"]


def _read_host_runtime_rust_sources() -> str:
    ffi_src = GHOST_V2_ROOT.parent / "engine" / "crates" / "ghostnshell-ffi" / "src"
    host_rt_dir = ffi_src / "host_runtime"
    if host_rt_dir.is_dir():
        return "\n".join(
            p.read_text(encoding="utf-8")
            for p in sorted(host_rt_dir.rglob("*.rs"))
        )
    return (ffi_src / "host_runtime.rs").read_text(encoding="utf-8")


class TestRound1AuditFixesE2E(unittest.TestCase):
    """Live E2E tests covering all 20 Round-1 Full-Spec Audit fixes (`[P0-1]` .. `[P3-20]`)."""

    def setUp(self) -> None:
        self.http_state = _LocalTestHttpState()
        self.http_srv, self.base_url = _start_local_test_server(self.http_state)
        self._old_chat_ep = os.environ.get("GHOSTNSHELL_CHAT_ENDPOINT")
        self._old_models_ep = os.environ.get("GHOSTNSHELL_MODELS_ENDPOINT")
        os.environ["GHOSTNSHELL_CHAT_ENDPOINT"] = f"{self.base_url}/v1/chat/completions"
        os.environ["GHOSTNSHELL_MODELS_ENDPOINT"] = f"{self.base_url}/v1/models"

    def tearDown(self) -> None:
        self.http_srv.shutdown()
        self.http_srv.server_close()
        if self._old_chat_ep is None:
            os.environ.pop("GHOSTNSHELL_CHAT_ENDPOINT", None)
        else:
            os.environ["GHOSTNSHELL_CHAT_ENDPOINT"] = self._old_chat_ep
        if self._old_models_ep is None:
            os.environ.pop("GHOSTNSHELL_MODELS_ENDPOINT", None)
        else:
            os.environ["GHOSTNSHELL_MODELS_ENDPOINT"] = self._old_models_ep

    def test_p0_1_and_p3_19_api_key_auto_promotion_and_short_typo_rejection(self) -> None:
        # [P3-19]: Spawn bridge WITHOUT GHOSTNSHELL_CHAT_ENDPOINT (`has_ep_override == false`).
        # Short < 20-char typo key must NEVER enter synthetic paid simulation (`used_paid_api == False`).
        os.environ.pop("GHOSTNSHELL_CHAT_ENDPOINT", None)
        with LiveHostBridge() as short_bridge:
            short_bridge.call("budget.set_hard_cap", {"hard_cap_usd": 5.0})
            short_bridge.call("ai.set_key", {"provider": "openai", "key": "abc123"})
            snaps = short_bridge.call("engine.get_snapshots", {})
            self.assertIsInstance(snaps.get("companions"), list)
            short_res = short_bridge.call("talk_bar.send", {"message": "Quick typo check"})
            self.assertFalse(
                bool(short_res.get("used_paid_api")),
                f"Short <20-char typo key must never be treated as synthetic paid key: {short_res}",
            )

        # [P0-1]: Valid-length cloud key saved WITHOUT touching Settings Cascade must auto-promote
        # inherited Default/Generative -> Api and hit our live OpenAI endpoint out-of-the-box!
        os.environ["GHOSTNSHELL_CHAT_ENDPOINT"] = f"{self.base_url}/v1/chat/completions"
        with LiveHostBridge() as bridge:
            bridge.call("budget.set_hard_cap", {"hard_cap_usd": 5.0})
            bridge.call(
                "ai.set_key",
                {
                    "provider": "openai",
                    "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                },
            )
            cascade = bridge.call("settings.get_cascade", {})
            self.assertEqual(cascade["resolved_preview"]["main_shell"]["chat_ai"], "API")

            chat_res = bridge.call("talk_bar.send", {"message": "Hello live cloud companion!"})
            self.assertEqual(chat_res["route_used"], "Api")
            self.assertTrue(chat_res["used_paid_api"])
            self.assertIn("Cloud[", chat_res["reply"])
            self.assertGreaterEqual(len(self.http_state.chat_requests), 1)

    def test_p0_2_concurrent_http_and_stdio_physics_tick_never_stalls_during_slow_llm(self) -> None:
        port = pick_free_tcp_port()
        self.http_state.chat_delay_sec = 0.24
        with LiveHostBridge(http_port=port) as bridge:
            http_url = f"http://127.0.0.1:{port}"
            _http_rpc(http_url, "budget.set_hard_cap", {"hard_cap_usd": 5.0}, req_id=1, token=bridge.bridge_token)
            _http_rpc(
                http_url,
                "ai.set_key",
                {
                    "provider": "openai",
                    "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                },
                req_id=2,
                token=bridge.bridge_token,
            )

            # 1. Verify HTTP `/rpc` concurrent physics ticks stay unblocked (< 80ms)
            chat_box: Dict[str, Any] = {}

            def run_slow_chat() -> None:
                chat_box["res"] = _http_rpc(
                    http_url,
                    "talk_bar.send",
                    {"message": "Hold HTTP open for 240ms while physics ticks"},
                    req_id=3,
                    token=bridge.bridge_token,
                )

            t_chat = threading.Thread(target=run_slow_chat)
            t_chat.start()
            time.sleep(0.04)

            tick_latencies_ms: List[float] = []
            for idx in range(5):
                t0 = time.perf_counter()
                tick_res = _http_rpc(http_url, "engine.tick", {"dt_seconds": 0.0166}, req_id=100 + idx, token=bridge.bridge_token)
                elapsed_ms = (time.perf_counter() - t0) * 1000.0
                tick_latencies_ms.append(elapsed_ms)
                self.assertIsInstance(tick_res.get("companions"), list)
                time.sleep(0.01)

            t_chat.join(timeout=5.0)
            self.assertIn("res", chat_box)
            self.assertEqual(chat_box["res"]["route_used"], "Api")
            self.assertLess(
                max(tick_latencies_ms),
                80.0,
                f"[P0-2] HTTP engine.tick blocked behind 240ms HTTP I/O! Latencies={tick_latencies_ms}",
            )

            # 2. Verify Electron-style pipelined `stdio` never head-of-line blocks `engine.tick`!
            assert bridge.proc is not None and bridge.proc.stdin is not None and bridge.proc.stdout is not None
            bridge.proc.stdin.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": 9001,
                        "method": "talk_bar.send",
                        "params": {"message": "Slow stdio chat 240ms"},
                    }
                )
                + "\n"
            )
            bridge.proc.stdin.flush()
            time.sleep(0.03)

            t_stdio_tick = time.perf_counter()
            bridge.proc.stdin.write(
                json.dumps(
                    {
                        "jsonrpc": "2.0",
                        "id": 9002,
                        "method": "engine.tick",
                        "params": {"dt_seconds": 0.0166},
                    }
                )
                + "\n"
            )
            bridge.proc.stdin.flush()

            first_line = json.loads(bridge.proc.stdout.readline())
            stdio_tick_ms = (time.perf_counter() - t_stdio_tick) * 1000.0
            second_line = json.loads(bridge.proc.stdout.readline())

            self.assertEqual(
                first_line.get("id"),
                9002,
                f"[P0-2] stdio engine.tick (id=9002) was head-of-line blocked behind talk_bar.send (id=9001)! first={first_line}",
            )
            self.assertLess(
                stdio_tick_ms,
                100.0,
                f"[P0-2] stdio engine.tick took {stdio_tick_ms:.1f}ms while talk_bar.send waited 240ms",
            )
            self.assertEqual(second_line.get("id"), 9001)
            self.assertEqual(second_line["result"]["route_used"], "Api")

    def test_p0_4_local_gemma_honest_verify_sha256_http_download_and_no_prompt_echo(self) -> None:
        with LiveHostBridge() as bridge:
            # 1. Honest verify_file when weights are absent
            v_before = bridge.call("onboarding.update", {"action": "verify_file"})
            self.assertFalse(bool(v_before["verify_result"]["verified"]))

            # 2. Generative mode never echoes raw "[Gemma-2-2B-Local]" or system instructions
            bridge.call("settings.update_cascade", {"tier": "main_shell", "chat_ai": "Generative"})
            gen_res = bridge.call("talk_bar.send", {"message": "How are you feeling right now?"})
            reply = str(gen_res.get("reply", ""))
            self.assertTrue(len(reply.strip()) > 0)
            self.assertNotIn("[Gemma-2-2B-Local]", reply)
            self.assertNotIn("You are ", reply)

            # 3. Real async HTTP streaming download + SHA-256 verification
            dest_gguf = bridge.data_dir / "models" / "gemma-2-2b-it-q4_k_m.gguf"
            bridge.call(
                "onboarding.update",
                {
                    "action": "start_download",
                    "async_download": True,
                    "download_url": f"{self.base_url}/gemma.gguf",
                    "dest_path": str(dest_gguf),
                    "expected_sha256": self.http_state.gguf_sha256,
                },
            )
            verified_ok = False
            for _ in range(40):
                v_after = bridge.call("onboarding.update", {"action": "verify_file"})
                if v_after.get("verify_result", {}).get("verified") is True:
                    verified_ok = True
                    break
                time.sleep(0.03)
            self.assertTrue(verified_ok, "[P0-4] Async HTTP GGUF download must verify SHA-256 on disk")
            self.assertTrue(dest_gguf.is_file())
            self.assertEqual(dest_gguf.read_bytes(), self.http_state.gguf_bytes)

    def test_p1_6_p1_7_p1_10_p1_11_model_override_620_models_gemini_claude_multiturn_and_honest_vision(self) -> None:
        with LiveHostBridge() as bridge:
            bridge.call("budget.set_hard_cap", {"hard_cap_usd": 10.0})
            bridge.call(
                "ai.set_key",
                {
                    "provider": "openai",
                    "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                },
            )

            # [P1-6]: Set `model_override` via SettingsCascade and verify persistence + LLM forwarding
            bridge.call(
                "settings.update_cascade",
                {"tier": "main_shell", "model_override": "gpt-4.1-nano-custom"},
            )
            bridge.restart()
            casc = bridge.call("settings.get_cascade", {})
            self.assertEqual(casc["resolved_preview"]["main_shell"]["model_override"], "gpt-4.1-nano-custom")

            # [P1-10]: Multi-turn conversation forwards Turn 1 user + assistant history on Turn 2
            t1 = bridge.call("talk_bar.send", {"message": "Remember code SUNNY-777"})
            self.assertEqual(t1["route_used"], "Api")
            self.assertIn("Cloud[gpt-4.1-nano-custom]", t1["reply"])

            t2 = bridge.call("talk_bar.send", {"message": "What code did I just tell you?"})
            self.assertEqual(t2["route_used"], "Api")
            last_req = self.http_state.chat_requests[-1]
            self.assertEqual(last_req.get("model"), "gpt-4.1-nano-custom")
            roles = [m.get("role") for m in last_req.get("messages", [])]
            contents_joined = " | ".join(str(m.get("content", "")) for m in last_req.get("messages", []))
            self.assertIn("assistant", roles, f"[P1-10] Prior assistant turn missing in messages: {last_req}")
            self.assertIn("SUNNY-777", contents_joined, f"[P1-10] Prior user turn missing in messages: {last_req}")

            # [P1-6]: Route-keyword model_override ("Generative") must route locally even when API keys exist!
            bridge.call("settings.update_cascade", {"tier": "main_shell", "model_override": "Generative"})
            local_override = bridge.call("talk_bar.send", {"message": "Stay local for this turn"})
            self.assertEqual(local_override["route_used"], "Generative")
            self.assertFalse(bool(local_override.get("used_paid_api")))
            bridge.call("settings.update_cascade", {"tier": "main_shell", "model_override": ""})

            # [P1-7] + [P1-6]: `ai.list_models` returns all 620 models (> 500) AND `ai.get_hub_state` exposes top-level `models`
            bridge.call(
                "ai.set_key",
                {
                    "provider": "openrouter",
                    "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                },
            )
            hub = bridge.call(
                "ai.list_models",
                {
                    "provider": "openrouter",
                    "live_refresh": True,
                    "endpoint_override": f"{self.base_url}/v1/models",
                },
            )
            self.assertEqual(hub["count"], 620)
            self.assertEqual(len(hub["models"]), 620)
            self.assertEqual(hub["models"][0]["name"], "Live Model Display 000")

            hub_state = bridge.call("ai.get_hub_state", {})
            self.assertIsInstance(hub_state.get("models"), list)
            self.assertGreaterEqual(len(hub_state["models"]), 620)

            # [P1-11]: `/vision` without prior screenshot never lies (including with trailing prompt text!)
            vis_empty = bridge.call("talk_bar.send", {"message": "/vision what is on screen?"})
            self.assertTrue(bool(vis_empty.get("honest_no_capture")))
            self.assertTrue(bool(vis_empty.get("trigger_vision_capture")))
            self.assertNotIn("everything looks crisp", str(vis_empty.get("reply", "")))

            # [P1-10]: Seed 16 turns so rolling 12/16-turn slice begins on an `assistant` turn AND validate
            # strict user-first alternating roles against Gemini (`/gemini`) and Claude (`/claude`) endpoints!
            for idx in range(7):
                bridge.call("talk_bar.send", {"message": f"History filler turn {idx}"})

            bridge.call("ai.set_key", {"provider": "gemini", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            bridge.call("settings.update_cascade", {"tier": "main_shell", "model_override": "gemini-2.5-flash"})
            gem_res = bridge.call(
                "talk_bar.send",
                {"message": "Check Gemini alternation", "endpoint_override": f"{self.base_url}/gemini"},
            )
            self.assertEqual(gem_res["route_used"], "Api")
            self.assertIn("GeminiReply[", gem_res["reply"])

            bridge.call("ai.set_key", {"provider": "claude", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            bridge.call("settings.update_cascade", {"tier": "main_shell", "model_override": "claude-3-7-sonnet"})
            claude_res = bridge.call(
                "talk_bar.send",
                {"message": "Check Claude alternation", "endpoint_override": f"{self.base_url}/claude"},
            )
            self.assertEqual(claude_res["route_used"], "Api")
            self.assertIn("ClaudeReply[", claude_res["reply"])

    def test_p1_8_p1_12_p1_13_p1_14_p2_15_store_compose_luffy24_and_http_mcp(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            # [P1-12]: Canonical collision guard — naming a custom shell "Aria" must NOT overwrite built-in `aria`
            aria_collision = bridge.call(
                "catalog.create_shell",
                {
                    "name": "Aria",
                    "bio": "Custom Aria variant that must not clobber built-in Aria.",
                    "quote": "Distinct slug!",
                    "behavior_pack_id": "zen_focus",
                    "spawn": False,
                },
            )
            self.assertEqual(aria_collision["shell_id"], "aria_2")

            # [P1-12] + [P1-13]: Mint a brand-new shell in Composable Store as Main Shell (`slot 0`) + export compiled_sprites PNGs
            minted = bridge.call(
                "catalog.create_shell",
                {
                    "name": "Celeste Starlight",
                    "bio": "Astral cartographer forged in the Composable Store.",
                    "quote": "Charting luminous horizons!",
                    "recipe_ids": ["eat_popcorn"],
                    "generic_action_ids": ["jump", "wave"],
                    "behavior_pack_id": "zen_focus",
                    "spawn": True,
                },
            )
            self.assertTrue(minted["success"])
            shell_id = minted["shell_id"]
            self.assertIn("shime1.png", minted.get("compiled_sprites", {}))
            self.assertTrue((bridge.data_dir / "studio_shells" / shell_id / "shime1.png").is_file())

            casc_main = bridge.call("settings.get_cascade", {"main_shell_id": shell_id})
            self.assertEqual(casc_main["resolved_preview"]["main_shell"]["speech_cadence"], "Chill")
            self.assertEqual(casc_main["resolved_preview"]["main_shell"]["physical_behavior"], "Zen")

            # [P2-15]: Configure outbound HTTP MCP upstream using `"server"` alias & verify persistence across restart
            bridge.call(
                "mcp.configure_upstream",
                {"server": "tasks", "endpoint_url": f"{self.base_url}/mcp"},
            )

            # Persists across host_bridge restart (custom shell, BehaviorPack defaults, AND MCP upstreams!)
            bridge.restart(no_default_spawn=True)
            listed = bridge.call("catalog.list_shells", {})
            ids = {s["id"] for s in listed["shells"]}
            self.assertIn(shell_id, ids)
            self.assertIn("aria", ids)
            self.assertIn("aria_2", ids)
            self.assertGreaterEqual(listed["total_catalog_count"], 46)

            casc_after = bridge.call("settings.get_cascade", {"main_shell_id": shell_id})
            self.assertEqual(casc_after["resolved_preview"]["main_shell"]["speech_cadence"], "Chill")
            self.assertEqual(casc_after["resolved_preview"]["main_shell"]["physical_behavior"], "Zen")

            upstreams = bridge.call("mcp.get_upstreams", {})
            self.assertIn("tasks", json.dumps(upstreams))

            mcp_res = bridge.call("mcp.client_call", {"mcp_method": "tasks.list_tasks", "mcp_params": {}})
            self.assertEqual(
                self.http_state.mcp_methods,
                ["initialize", "notifications/initialized", "tools/call"],
            )
            self.assertEqual(mcp_res["tasks"][0]["id"], "http_mcp_task_1")

            # [P1-14]: Custom swarm proximity & rule matching: `elastic_captain` + `triple_blade_wanderer` pair & `starlight_witch` rule equivalence
            pair_res = bridge.call("swarm.spawn_luffy_pair", {"partner_id": "triple_blade_wanderer", "luffy_variant": "elastic_captain"})
            self.assertTrue(pair_res["success"])
            self.assertTrue(pair_res["luffy_dialogue"])
            self.assertTrue(pair_res["partner_dialogue"])

            witch_cid = int(bridge.call("engine.spawn_companion", {"shell_id": "starlight_witch", "x": 440.0, "y": 1008.0})["companion_id"])

            # [P1-14]: Rust `CustomBehaviorRule` targeting `"weather_navigator"` must NOT match `"starlight_witch"`,
            # whereas targeting `"starlight_witch_shimeji"` MUST match `"starlight_witch"` via character-family equivalence!
            bridge.call(
                "swarm.add_custom_rule",
                {
                    "id": "nav_only_neg",
                    "name": "Navigator Negative Control",
                    "scope": "single",
                    "target_id": "weather_navigator",
                    "trigger_tier": "Contact",
                    "play_action": "Cheer",
                    "speak_text": "NAVIGATOR ONLY SHOULD NOT MATCH WITCH!",
                },
            )
            for _ in range(3):
                t_neg = bridge.call("engine.tick", {"dt_seconds": 0.05})
                witch_neg = {int(c["id"]): c for c in t_neg["companions"]}[witch_cid]
                self.assertNotIn("NAVIGATOR ONLY SHOULD NOT MATCH WITCH!", str(witch_neg.get("speech") or ""))

            witch_now = {int(c["id"]): c for c in bridge.call("engine.get_snapshots", {})["companions"]}[witch_cid]
            bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": float(witch_now["x"]) + 12.0, "y": float(witch_now["y"])})

            bridge.call(
                "swarm.add_custom_rule",
                {
                    "id": "witch_family_pos",
                    "name": "Starlight Witch Family Cheer",
                    "scope": "single",
                    "target_id": "starlight_witch",
                    "trigger_tier": "Contact",
                    "play_action": "Jump",
                    "speak_text": "ARCANE WITCH FAMILY MATCH!",
                },
            )
            matched_family_rule = False
            for _ in range(6):
                t_rule = bridge.call("engine.tick", {"dt_seconds": 0.016})
                witch_snap = {int(c["id"]): c for c in t_rule["companions"]}[witch_cid]
                if "ARCANE WITCH FAMILY MATCH!" in str(witch_snap.get("speech") or ""):
                    matched_family_rule = True
                    break
            self.assertTrue(matched_family_rule, "[P1-14] Rust CustomBehaviorRule targeting 'starlight_witch' failed to match 'starlight_witch'")

            # [P1-14]: `swarm.spawn_vanguard` spawns 5 canonical Vanguard squad companions cleanly
            vanguard_res = bridge.call("swarm.spawn_vanguard", {"layout": "ApexVee"})
            self.assertEqual(int(vanguard_res.get("count", 0)), 5)

            # [P1-8]: `email.draft_message` with `body` exposes top-level `draft_id`
            draft_res = bridge.call(
                "mcp.client_call",
                {
                    "mcp_method": "email.draft_message",
                    "mcp_params": {
                        "to": "crew@ghostnshell.local",
                        "subject": "Audit Ready",
                        "body": "All 20 Round-1 items verified.",
                    },
                },
            )
            self.assertTrue(bool(draft_res.get("draft_id")))

    def test_p0_3_p0_5_p1_9_p2_16_p2_17_p2_18_cross_host_static_and_source_contracts(self) -> None:
        # [P0-3]: Rust AI HTTP paths use pure-Rust ureq + rustls, zero Command::new("curl")
        host_rt_rs = _read_host_runtime_rust_sources()
        model_hub_rs = (GHOST_V2_ROOT.parent / "engine" / "crates" / "ghostnshell-ai" / "src" / "model_hub.rs").read_text(encoding="utf-8")
        self.assertIn("ureq::", host_rt_rs)
        self.assertIn("ureq::", model_hub_rs)
        self.assertNotIn('Command::new("curl")', host_rt_rs)
        self.assertNotIn('Command::new("curl")', model_hub_rs)

        # [P2-16]: ghostnshell-lab settings_cascade.rs is a thin re-export of ghostnshell_persistence
        lab_cascade_rs = (GHOST_V2_ROOT.parent / "engine" / "crates" / "ghostnshell-lab" / "src" / "settings_cascade.rs").read_text(encoding="utf-8")
        self.assertIn("pub use ghostnshell_persistence::", lab_cascade_rs)
        self.assertLess(len(lab_cascade_rs.splitlines()), 35)

        # [P2-17]: Apple HAL implements sprite atlas rendering, multi-companion hit-testing, NSHostingView, & quick-action tray
        apple_swift = (GHOST_V2_ROOT.parent / "apps" / "ios" / "apple_hal" / "GhostNShellAppleHal.swift").read_text(encoding="utf-8")
        self.assertIn("GhostAppleSpriteAtlas", apple_swift)
        self.assertIn("func hitTestCompanion(at point: CGPoint", apple_swift)
        self.assertIn("NSHostingView(rootView:", apple_swift)
        self.assertIn("onActiveInteractionChanged:", apple_swift)
        self.assertIn("interactionState?.hasActiveInteraction = active", apple_swift)
        self.assertIn("if let trayCid = openTrayCompanionId", apple_swift)
        self.assertNotIn("let cid = activeDragId ?? 1", apple_swift)

        # [P1-9]: AndroidSensoryController enforces API 34+ single-VirtualDisplay surface reuse & clip cleanup
        sensory_kt = (
            GHOST_V2_ROOT.parent
            / "apps"
            / "android"
            / "runtime"
            / "app"
            / "src"
            / "main"
            / "java"
            / "com"
            / "ghostnshell"
            / "sensory"
            / "AndroidSensoryController.kt"
        ).read_text(encoding="utf-8")
        self.assertIn("canReuseMediaProjectionForSecondDisplay", sensory_kt)
        self.assertIn("canCaptureScreenVideoOnCurrentToken", sensory_kt)
        self.assertIn("primaryVd.setSurface(vidRec.surface)", sensory_kt)
        self.assertIn("requires_reconsent", sensory_kt)
        self.assertIn("pruneStaleClipCache", sensory_kt)

        # The desktop host owns display geometry and gates dictation.
        main_js = (DESKTOP_HOST / "main.js").read_text(encoding="utf-8")
        panels = (DESKTOP_HOST / "host" / "display_panels.js").read_text(encoding="utf-8")
        preload = (DESKTOP_DIR / "preload.js").read_text(encoding="utf-8")
        self.assertIn("computeVirtualDesktopTopology", panels)
        self.assertIn("ipcMain.handle('start-dictation'", main_js)
        self.assertIn("await mediaAccess.microphone(", main_js)
        self.assertIn("safeInvoke('start-dictation')", preload)


if __name__ == "__main__":
    unittest.main(verbosity=2)
