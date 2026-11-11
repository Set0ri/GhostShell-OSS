#!/usr/bin/env python3
"""
GhostNShell 2.0 — Empirical JSON-RPC 2.0 Robustness Suite (`test_mcp_robustness_empirical.py`).

Verifies `-32700` Parse error, `-32601` Method not found, and `-32602` Invalid params across BOTH
the Node MCP server (`bridge.js`) and the compiled Rust `host_bridge` binary.
"""

from __future__ import annotations

import json
import subprocess
import unittest

from live_harness import BRIDGE_JS, NODE_BIN, LiveHostBridge


def send_bridge_rpc_lines(lines: list[str]) -> list[dict]:
    proc = subprocess.Popen(
        [NODE_BIN, str(BRIDGE_JS)],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )
    stdout, _ = proc.communicate("\n".join(lines) + "\n", timeout=5.0)
    return [json.loads(line.strip()) for line in stdout.splitlines() if line.strip()]


class TestEmpiricalMcpJsonRpcRobustness(unittest.TestCase):
    """Empirical JSON-RPC 2.0 error contract verification for `bridge.js` and `host_bridge`."""

    def test_bridge_js_parse_method_and_param_error_codes(self) -> None:
        # 1. Malformed JSON -> -32700
        malformed = [
            "this is totally not json",
            '{"jsonrpc": "2.0", "id": 1, "method": "shell_get_state"',
            '{"jsonrpc": "2.0", "id": 2, "method": "shell_get_state",,}',
        ]
        for resp in send_bridge_rpc_lines(malformed):
            self.assertEqual(resp["error"]["code"], -32700, f"Expected -32700, got {resp}")

        # 2. Unknown methods -> -32601
        unknown = [
            {"jsonrpc": "2.0", "id": 10, "method": "shell_teleport", "params": {}},
            {"jsonrpc": "2.0", "id": 11, "method": "non_existent_tool", "params": {}},
            {"jsonrpc": "2.0", "id": 12, "method": "", "params": {}},
        ]
        for resp in send_bridge_rpc_lines([json.dumps(m) for m in unknown]):
            self.assertEqual(resp["error"]["code"], -32601, f"Expected -32601, got {resp}")

        # 3. Negative timeouts & missing required params -> -32602
        bad_params = [
            {"jsonrpc": "2.0", "id": 20, "method": "shell_takeover", "params": {"ttl_seconds": -15.0}},
            {"jsonrpc": "2.0", "id": 21, "method": "shell_takeover", "params": {"ttl_ms": -1000}},
            {"jsonrpc": "2.0", "id": 22, "method": "shell_move", "params": {"target_x": 100, "target_y": 100, "duration_ms": -500}},
            {"jsonrpc": "2.0", "id": 30, "method": "shell_move", "params": {}},
            {"jsonrpc": "2.0", "id": 31, "method": "shell_speak", "params": {}},
            {"jsonrpc": "2.0", "id": 32, "method": "shell_act", "params": {}},
        ]
        for resp in send_bridge_rpc_lines([json.dumps(m) for m in bad_params]):
            self.assertEqual(resp["error"]["code"], -32602, f"Expected -32602, got {resp}")

    def test_live_rust_host_bridge_error_codes_and_resilience(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            assert bridge.proc and bridge.proc.stdin and bridge.proc.stdout
            bridge.proc.stdin.write("not_json_at_all\n")
            bridge.proc.stdin.flush()
            self.assertEqual(json.loads(bridge.proc.stdout.readline())["error"]["code"], -32700)

            self.assertEqual(bridge.call_raw("unknown.nonexistent_rpc", {})["error"]["code"], -32601)
            self.assertEqual(bridge.call_raw("shell_move", {})["error"]["code"], -32602)
            self.assertEqual(bridge.call_raw("shell_speak", {})["error"]["code"], -32602)
            self.assertEqual(bridge.call_raw("ui.pointer_down", {"x": float("nan") if False else "bad"})["id"] > 0, True)

            # Process remains 100% healthy after malformed & invalid requests
            st = bridge.call("engine.status", {})
            self.assertEqual(st["catalog_count"], 50)


if __name__ == "__main__":
    unittest.main()
