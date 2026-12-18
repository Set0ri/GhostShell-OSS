#!/usr/bin/env python3
"""
Milestone M2 Adversarial Evaluation Suite (Challenger 2)
Tests:
1. Malformed and adversarial JSON-RPC payloads to studio.* methods and host_bridge.
2. Security guardrails: LoopbackEndpointGuard, Host header, Bearer token, Origin isolation.
"""

from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

V2_ROOT = Path(__file__).resolve().parent.parent


class TestHostBridgeStudioRpcStress(unittest.TestCase):
    """Stress tests native host_bridge JSON-RPC 2.0 endpoints with malformed payloads."""

    bridge_proc: Optional[subprocess.Popen] = None
    bridge_port: int = 0
    token: str = "test_challenger_m2_token_64_hex_deadbeefcafebabefeedface0123456789"

    @classmethod
    def setUpClass(cls) -> None:
        exe_name = "host_bridge.exe" if sys.platform == "win32" else "host_bridge"
        cand_paths = [
            V2_ROOT.parent / "engine" / "target" / "release" / exe_name,
            V2_ROOT.parent / "engine" / "target" / "debug" / exe_name,
        ]
        bin_path = next((p for p in cand_paths if p.exists()), None)
        if not bin_path:
            raise unittest.SkipTest(f"host_bridge binary not found in {cand_paths}")

        env = dict(os.environ)
        env["GHOSTSHELL_BRIDGE_TOKEN"] = cls.token

        cls.bridge_proc = subprocess.Popen(
            [str(bin_path), "--http-only", "0", "--ephemeral"],
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.PIPE,
            text=True,
            bufsize=1,
        )

        start = time.time()
        while time.time() - start < 6.0:
            line = cls.bridge_proc.stderr.readline()
            if not line:
                time.sleep(0.05)
                continue
            m = re.search(r"GHOSTSHELL_HTTP_BOUND=127\.0\.0\.1:(\d+)", line)
            if m:
                cls.bridge_port = int(m.group(1))
                break

        if cls.bridge_port == 0:
            if cls.bridge_proc:
                cls.bridge_proc.kill()
            raise RuntimeError("Failed to bind host_bridge HTTP port")

    @classmethod
    def tearDownClass(cls) -> None:
        if cls.bridge_proc:
            try:
                cls.bridge_proc.kill()
                cls.bridge_proc.wait(timeout=2.0)
            except Exception:
                pass

    def rpc_call(
        self,
        method: str,
        params: Any,
        token: Optional[str] = None,
        headers: Optional[Dict[str, str]] = None,
    ) -> Tuple[int, Dict[str, Any]]:
        auth_token = self.token if token is None else token
        payload = json.dumps({"jsonrpc": "2.0", "id": 42, "method": method, "params": params}).encode("utf-8")
        req_headers = {
            "Content-Type": "application/json",
            "Content-Length": str(len(payload)),
            "Host": f"127.0.0.1:{self.bridge_port}",
        }
        if auth_token:
            req_headers["Authorization"] = f"Bearer {auth_token}"
        if headers:
            req_headers.update(headers)

        req = urllib.request.Request(
            f"http://127.0.0.1:{self.bridge_port}/",
            data=payload,
            headers=req_headers,
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=5.0) as resp:
                status = resp.status
                body = json.loads(resp.read().decode("utf-8"))
                return status, body
        except urllib.error.HTTPError as e:
            body = {}
            try:
                body = json.loads(e.read().decode("utf-8"))
            except Exception:
                pass
            return e.code, body

    def test_studio_build_prompt_malformed_params(self) -> None:
        """Sends malformed params to studio.build_prompt to ensure clean responses without crashes."""
        fuzz_params = [
            {},
            {"turnaround": "not_a_bool"},
            {"turnaround": None, "action": None, "style": None},
            {"style": "X" * 10_000},
            {"action": "../../../injection"},
            {"frame_idx": 999999, "total_frames": 0},
            {"base_prompt": "\x00\x01\x02evil_prompt"},
        ]
        for p in fuzz_params:
            status, res = self.rpc_call("studio.build_prompt", p)
            self.assertEqual(status, 200)
            self.assertIn("result", res, f"Failed on param: {p}")
            self.assertIn("prompt", res["result"])
            self.assertIn("[4x4_GREEN_GRID_LOCK]", res["result"]["prompt"])

    def test_studio_map_pose_malformed_dimensions(self) -> None:
        """studio.map_pose must reject out-of-bounds dimensions with clean InvalidParams error (-32602)."""
        bad_dims = [
            {"width": 0, "height": 0},
            {"width": 5000, "height": 256},
            {"width": 256, "height": 10000},
        ]
        for p in bad_dims:
            status, res = self.rpc_call("studio.map_pose", p)
            self.assertEqual(status, 200)
            self.assertIn("error", res)
            self.assertEqual(res["error"]["code"], -32602)

    def test_studio_map_pose_corrupted_image_payloads(self) -> None:
        """studio.map_pose must reject corrupted hex, base64, and byte arrays without panic."""
        corrupted_payloads = [
            {"width": 64, "height": 64, "image_rgba": "odd_hex_string_3"},
            {"width": 64, "height": 64, "image_rgba": "ZZZZ" * 100},
            {"width": 64, "height": 64, "image_rgba": "%%%invalid_base64%%%"},
            {"width": 64, "height": 64, "image_rgba": [9999, -1, "bad"]},
            {"width": 64, "height": 64, "image_rgba": [0, 0, 0]}, # too short (expected 64*64*4)
        ]
        for p in corrupted_payloads:
            status, res = self.rpc_call("studio.map_pose", p)
            self.assertEqual(status, 200)
            self.assertIn("error", res, f"Expected error on corrupted payload: {p}")
            self.assertEqual(res["error"]["code"], -32602)

    def test_studio_preview_secondary_motion_malformed_cels(self) -> None:
        """studio.preview_secondary_motion must reject missing or malformed cels arrays."""
        bad_cels = [
            {},
            {"cels": []},
            {"cels": "not_an_array"},
            {"cels": [123, None, False]},
        ]
        for p in bad_cels:
            status, res = self.rpc_call("studio.preview_secondary_motion", p)
            self.assertEqual(status, 200)
            self.assertIn("error", res, f"Expected error on bad cels: {p}")
            self.assertEqual(res["error"]["code"], -32602)

    def test_host_bridge_security_auth_and_host_guard(self) -> None:
        """Verifies host_bridge HTTP security: token auth, non-loopback Host rejection, and Origin filter."""
        # Missing token
        status, _ = self.rpc_call("studio.build_prompt", {}, token="")
        self.assertEqual(status, 401)

        # Invalid token
        status, _ = self.rpc_call("studio.build_prompt", {}, token="invalid_token_xyz")
        self.assertEqual(status, 401)

        # Non-loopback Host header
        status, _ = self.rpc_call("studio.build_prompt", {}, headers={"Host": "evil-attacker.com"})
        self.assertEqual(status, 403)

        status, _ = self.rpc_call("studio.build_prompt", {}, headers={"Host": "192.168.1.50:8188"})
        self.assertEqual(status, 403)

        # Cross-origin browser Origin on POST
        status, _ = self.rpc_call("studio.build_prompt", {}, headers={"Origin": "http://evil-site.com"})
        self.assertEqual(status, 403)

        # Allowed loopback Origin on POST
        status, res = self.rpc_call("studio.build_prompt", {}, headers={"Origin": "http://127.0.0.1:4173"})
        self.assertEqual(status, 200)
        self.assertIn("result", res)


if __name__ == "__main__":
    unittest.main(verbosity=2)
