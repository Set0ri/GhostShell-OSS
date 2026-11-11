#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M3 Adversarial Stress Suite (Model Targeting & Settings Cascade).

Adversarially tests:
1. Unspecified target vs explicit companion targeting (`talk_bar.send`).
   - Verifies Line 433 fix: unadorned `talk_bar.send` targets Companion #1 (main shell),
     inheriting `main_shell` cascade model override (`gpt-4.1-nano-custom`).
   - Verifies explicit target to Companion #2 routes to `other_shells` cascade tier.
2. Numeric companion ID canonicalization (int `1`/`2` vs str `"1"`/`"2"` vs `@mention`).
3. Request-level `model_override` and `model` parameters overriding cascade tiers across providers (OpenAI, Claude, Gemini).
4. Route keyword override (`"Generative"`) bypassing cloud API even when keys exist.
5. Live multi-turn speech sanitization: telemetry tags stripped before reply serialization.
"""

from __future__ import annotations

import http.server
import json
import os
import socketserver
import threading
import time
import unittest
from typing import Any, Dict, List

from live_harness import LiveHostBridge


class _M3TestHttpState:
    def __init__(self) -> None:
        self.lock = threading.Lock()
        self.chat_requests: List[Dict[str, Any]] = []
        self.next_reply_override: str | None = None


class _ThreadingTestServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def _start_test_server(state: _M3TestHttpState) -> tuple[_ThreadingTestServer, str]:
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, fmt: str, *args: Any) -> None:
            return

        def _send_json(self, payload: Dict[str, Any], status: int = 200) -> None:
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(raw)))
            self.send_header("Connection", "close")
            self.end_headers()
            self.wfile.write(raw)

        def do_POST(self) -> None:
            length = int(self.headers.get("Content-Length", "0") or "0")
            raw_body = self.rfile.read(length).decode("utf-8") if length > 0 else "{}"
            try:
                body = json.loads(raw_body)
            except Exception:
                body = {}

            with state.lock:
                state.chat_requests.append(body)
                reply_text = state.next_reply_override

            requested_model = str(body.get("model", "unknown-model"))
            if reply_text is None:
                reply_text = f"ModelResponse:{requested_model}: Success!"

            # Multi-provider payload dispatch
            if "anthropic-version" in self.headers or ("messages" in body and "system" in body):
                # Claude / Anthropic schema
                self._send_json(
                    {
                        "id": "msg_m3_test",
                        "type": "message",
                        "role": "assistant",
                        "content": [{"type": "text", "text": reply_text}],
                        "usage": {"input_tokens": 16, "output_tokens": 12},
                    }
                )
            elif "contents" in body or "systemInstruction" in body:
                # Gemini schema
                self._send_json(
                    {
                        "candidates": [
                            {
                                "content": {
                                    "role": "model",
                                    "parts": [{"text": reply_text}],
                                }
                            }
                        ],
                        "usageMetadata": {"promptTokenCount": 16, "candidatesTokenCount": 12},
                    }
                )
            else:
                # Standard OpenAI / OpenRouter schema
                self._send_json(
                    {
                        "id": "chatcmpl_m3_test",
                        "object": "chat.completion",
                        "created": int(time.time()),
                        "model": requested_model,
                        "choices": [
                            {
                                "index": 0,
                                "message": {"role": "assistant", "content": reply_text},
                                "finish_reason": "stop",
                            }
                        ],
                        "usage": {"prompt_tokens": 16, "completion_tokens": 12, "total_tokens": 28},
                    }
                )

    server = _ThreadingTestServer(("127.0.0.1", 0), Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    return server, f"http://127.0.0.1:{port}"


class TestM3ModelTargetingAndCascadeAdversarial(unittest.TestCase):
    """Empirical challenge suite for M3 model targeting, settings cascade, and speech sanitization."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.http_state = _M3TestHttpState()
        cls.http_server, cls.http_base_url = _start_test_server(cls.http_state)
        cls._old_chat_ep = os.environ.get("GHOSTNSHELL_CHAT_ENDPOINT")
        os.environ["GHOSTNSHELL_CHAT_ENDPOINT"] = f"{cls.http_base_url}/v1/chat/completions"

    @classmethod
    def tearDownClass(cls) -> None:
        try:
            cls.http_server.shutdown()
            cls.http_server.server_close()
        except Exception:
            pass
        if cls._old_chat_ep is None:
            os.environ.pop("GHOSTNSHELL_CHAT_ENDPOINT", None)
        else:
            os.environ["GHOSTNSHELL_CHAT_ENDPOINT"] = cls._old_chat_ep

    def setUp(self) -> None:
        with self.http_state.lock:
            self.http_state.chat_requests.clear()
            self.http_state.next_reply_override = None

    def test_unspecified_target_defaults_to_main_shell_line_433(self) -> None:
        """Verifies Line 433 fix: talk_bar.send without explicit target routes to main_shell."""
        with LiveHostBridge() as bridge:
            bridge.call("ai.set_key", {"provider": "openai", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})

            # Main shell override: gpt-4.1-nano-custom
            bridge.call(
                "settings.update_cascade",
                {"tier": "main_shell", "model_override": "gpt-4.1-nano-custom"},
            )
            # Other shells default override: gpt-4o-mini
            bridge.call(
                "settings.update_cascade",
                {"tier": "other_shells", "model_override": "gpt-4o-mini"},
            )

            # Unadorned talk_bar.send (no companion_id, no shell_id, no @mention)
            res = bridge.call("talk_bar.send", {"message": "Hello primary companion"})
            self.assertEqual(res["route_used"], "Api")
            self.assertEqual(res["companion_id"], 1, "Unspecified target must resolve to primary companion (1)")
            self.assertIn("gpt-4.1-nano-custom", res["reply"], "Must inherit main_shell model override!")

            with self.http_state.lock:
                self.assertGreaterEqual(len(self.http_state.chat_requests), 1)
                last_req = self.http_state.chat_requests[-1]
                self.assertEqual(last_req.get("model"), "gpt-4.1-nano-custom")

    def test_explicit_secondary_companion_routes_to_other_shells_tier(self) -> None:
        """Targeting Companion #2 routes to other_shells cascade tier instead of main_shell."""
        with LiveHostBridge() as bridge:
            bridge.call("ai.set_key", {"provider": "openai", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            bridge.call(
                "settings.update_cascade",
                {"tier": "main_shell", "model_override": "gpt-4.1-nano-custom"},
            )
            bridge.call(
                "settings.update_cascade",
                {"tier": "other_shells", "model_override": "gpt-4o-mini"},
            )

            # Explicit target companion_id = 2 (antigravity spawned by default)
            res_comp2 = bridge.call("talk_bar.send", {"companion_id": 2, "message": "Hello secondary companion"})
            self.assertEqual(res_comp2["route_used"], "Api")
            self.assertEqual(res_comp2["companion_id"], 2)
            self.assertIn("gpt-4o-mini", res_comp2["reply"])

            with self.http_state.lock:
                last_req = self.http_state.chat_requests[-1]
                self.assertEqual(last_req.get("model"), "gpt-4o-mini")

    def test_numeric_companion_id_types_string_and_integer_parity(self) -> None:
        """Both integer companion_id (1, 2) and string companion_id ('1', '2') resolve reliably."""
        with LiveHostBridge() as bridge:
            bridge.call("ai.set_key", {"provider": "openai", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})

            # Integer 1 vs String "1"
            r_int1 = bridge.call("talk_bar.send", {"companion_id": 1, "message": "Int 1 test"})
            self.assertEqual(r_int1["companion_id"], 1)

            r_str1 = bridge.call("talk_bar.send", {"companion_id": "1", "message": "Str 1 test"})
            self.assertEqual(r_str1["companion_id"], 1)

            # Integer 2 vs String "2"
            r_int2 = bridge.call("talk_bar.send", {"companion_id": 2, "message": "Int 2 test"})
            self.assertEqual(r_int2["companion_id"], 2)

            r_str2 = bridge.call("talk_bar.send", {"companion_id": "2", "message": "Str 2 test"})
            self.assertEqual(r_str2["companion_id"], 2)

    def test_request_level_model_override_preempts_cascade(self) -> None:
        """Request params `model_override` and `model` preempt cascade configuration for single turn."""
        with LiveHostBridge() as bridge:
            bridge.call("ai.set_key", {"provider": "openai", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            bridge.call(
                "settings.update_cascade",
                {"tier": "main_shell", "model_override": "gpt-4.1-nano-custom"},
            )

            # 1. request-level `model_override` (Claude)
            r_mo = bridge.call(
                "talk_bar.send",
                {"message": "Override turn", "model_override": "claude-3-opus-adhoc"},
            )
            self.assertIn("claude-3-opus-adhoc", r_mo["reply"])
            with self.http_state.lock:
                self.assertEqual(self.http_state.chat_requests[-1].get("model"), "claude-3-opus-adhoc")

            # 2. request-level `model` (OpenAI format)
            r_m = bridge.call(
                "talk_bar.send",
                {"message": "Model turn", "model": "gpt-4-turbo-adhoc"},
            )
            self.assertIn("gpt-4-turbo-adhoc", r_m["reply"])
            with self.http_state.lock:
                self.assertEqual(self.http_state.chat_requests[-1].get("model"), "gpt-4-turbo-adhoc")

            # 3. Route keyword model_override ("Generative") forces local route
            r_local = bridge.call(
                "talk_bar.send",
                {"message": "Local turn", "model_override": "Generative"},
            )
            self.assertEqual(r_local["route_used"], "Generative")
            self.assertFalse(bool(r_local.get("used_paid_api")))

    def test_live_speech_sanitization_in_host_bridge(self) -> None:
        """Verifies that speech sanitization strips OODA, screenshots, provider tags and thoughts live."""
        with LiveHostBridge() as bridge:
            bridge.call("ai.set_key", {"provider": "openai", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})

            with self.http_state.lock:
                self.http_state.next_reply_override = (
                    "[OODA Workspace Shift hash=abc12345] "
                    "<thought>User asked a question. Processing context.</thought> "
                    "I am ready to help you navigate! "
                    "[openai:gpt-4o]: Completed successfully."
                )

            res = bridge.call("talk_bar.send", {"message": "Do you see my screen?"})
            self.assertEqual(
                res["reply"],
                "I am ready to help you navigate! Completed successfully.",
                "Telemetry and thought blocks must be stripped from dialogue reply!",
            )

            # Test pure-telemetry response collapses to shell quote fallback phrase
            with self.http_state.lock:
                self.http_state.next_reply_override = (
                    "[OODA Workspace Shift hash=999] <think>internal monologue only</think>"
                )

            res_empty = bridge.call("talk_bar.send", {"message": "Another query"})
            # When sanitized to empty, talk_bar.send supplies shell character quote fallback
            self.assertTrue(len(res_empty["reply"]) > 0)
            self.assertNotIn("OODA", res_empty["reply"])
            self.assertNotIn("think", res_empty["reply"])


if __name__ == "__main__":
    unittest.main()
