#!/usr/bin/env python3
"""
Milestone M2 Adversarial Evaluation Suite (Challenger 2)
Tests:
1. Malformed and adversarial JSON-RPC payloads to studio.* methods and host_bridge.
2. Security guardrails: LoopbackEndpointGuard, Host header, Bearer token, Origin isolation.
3. Path traversal attacks against /api/bridge-assets/ and /rig-assets/.
4. UI Compliance: Zero Borders, Zero Raw Emojis, and Synchronized Dual-Track Player.
5. FIPS 180-4 SHA-256 parity verification between JS workbench and Node crypto.
"""

from __future__ import annotations

import json
import os
import re
import socket
import subprocess
import sys
import time
import unittest
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

V2_ROOT = Path(__file__).resolve().parent.parent
OSS_REPO_ROOT = V2_ROOT.parent
RIG_DIR = V2_ROOT.parent / "apps" / "desktop" / "shell_ui_rig"
PUBLIC_DIR = RIG_DIR / "public"


def get_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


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


class TestServerJsProxyAndAssetTraversal(unittest.TestCase):
    """Tests server.js proxying and adversarial path traversal attacks."""

    server_proc: Optional[subprocess.Popen] = None
    server_port: int = 0

    @classmethod
    def setUpClass(cls) -> None:
        cls.server_port = get_free_port()
        env = dict(os.environ)
        env["SHELL_RIG_PORT"] = str(cls.server_port)
        env["SHELL_RIG_HOST"] = "127.0.0.1"

        server_js = RIG_DIR / "server.js"
        cls.server_proc = subprocess.Popen(
            ["node", str(server_js)],
            env=env,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
        )

        start = time.time()
        ready = False
        while time.time() - start < 6.0:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{cls.server_port}/api/health", timeout=0.5) as r:
                    if r.status == 200:
                        ready = True
                        break
            except Exception:
                time.sleep(0.1)

        if not ready:
            if cls.server_proc:
                cls.server_proc.kill()
            raise RuntimeError(f"server.js failed to start on port {cls.server_port}")

    @classmethod
    def tearDownClass(cls) -> None:
        if cls.server_proc:
            try:
                cls.server_proc.kill()
                cls.server_proc.wait(timeout=2.0)
            except Exception:
                pass

    def test_workbench_status_endpoint(self) -> None:
        """Checks /api/workbench/status returns expected milestone structure."""
        url = f"http://127.0.0.1:{self.server_port}/api/workbench/status"
        with urllib.request.urlopen(url, timeout=3.0) as resp:
            self.assertEqual(resp.status, 200)
            data = json.loads(resp.read().decode("utf-8"))
            self.assertTrue(data.get("ok"))
            self.assertIn(data["data"]["milestone"], ("M2", "M6"))
            self.assertIn("m2_anim_studio", data["data"]["available_panels"])

    def test_server_rpc_proxy_execution(self) -> None:
        """Checks /api/rpc proxies studio.* RPCs cleanly (falling back if bridge is unlinked)."""
        url = f"http://127.0.0.1:{self.server_port}/api/rpc"
        payload = json.dumps({
            "jsonrpc": "2.0",
            "id": 101,
            "method": "studio.build_prompt",
            "params": {"turnaround": False, "action": "run", "style": "cyber_ta"}
        }).encode("utf-8")

        req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            self.assertEqual(resp.status, 200)
            res = json.loads(resp.read().decode("utf-8"))
            self.assertIn("result", res)
            self.assertIn("[4x4_GREEN_GRID_LOCK]", res["result"]["prompt"])

    def test_bridge_assets_path_traversal_rejection(self) -> None:
        """Adversarial stress-test: /api/bridge-assets/ must reject all path traversal attempts."""
        traversal_attempts = [
            "/api/bridge-assets/characters/ghostshell/../../package.json",
            "/api/bridge-assets/characters/ghostshell/%2e%2e/%2e%2e/package.json",
            "/api/bridge-assets/characters/ghostshell/%2e%2e%2f%2e%2e%2fpackage.json",
            "/api/bridge-assets/characters/ghostshell/..%2f..%2fpackage.json",
            "/api/bridge-assets/characters/ghostshell/%252e%252e/%252e%252e/package.json",
            "/api/bridge-assets/characters/ghostshell/..\\..\\package.json",
            "/api/bridge-assets/characters/ghostshell/%00/test.png",
            "/api/bridge-assets/packs/local_imported/ghostshell/../../../../windows/system32/drivers/etc/hosts",
            "/api/bridge-assets/unknown_mount/secret.txt",
        ]

        for path in traversal_attempts:
            url = f"http://127.0.0.1:{self.server_port}{path}"
            req = urllib.request.Request(url, method="GET")
            try:
                with urllib.request.urlopen(req, timeout=2.0) as resp:
                    # If it succeeded (200), verify it did not return package.json or system hosts file
                    body = resp.read().decode("utf-8", errors="ignore")
                    self.assertNotIn('"name": "ghostshell"', body)
                    self.assertNotIn("localhost", body)
            except urllib.error.HTTPError as e:
                # 404 Not Found or 403 Forbidden is the expected secure rejection
                self.assertIn(e.code, [400, 403, 404], f"Unexpected HTTP status {e.code} for traversal: {path}")

    def test_rig_assets_path_traversal_rejection(self) -> None:
        """Verifies /rig-assets/ mount returns 403 FORBIDDEN_PATH on traversal."""
        traversal_url = f"http://127.0.0.1:{self.server_port}/rig-assets/legacy/../../server.js"
        req = urllib.request.Request(traversal_url, method="GET")
        try:
            with urllib.request.urlopen(req, timeout=2.0) as resp:
                self.fail(f"Expected 403 but got {resp.status}")
        except urllib.error.HTTPError as e:
            self.assertIn(e.code, [403, 404])


class TestUiComplianceAdversarial(unittest.TestCase):
    """Checks UI files for Zero Borders, Zero Raw Emojis, and Synchronized Dual-Track player."""

    def test_workbench_css_zero_borders_policy(self) -> None:
        """Every CSS border declaration in rig_workbench.css must be 'border: none !important;'."""
        css_path = PUBLIC_DIR / "css" / "rig_workbench.css"
        self.assertTrue(css_path.exists())
        content = css_path.read_text(encoding="utf-8")

        # Use canonical BORDER_CSS_REGEX from verify_hygiene.py
        border_pattern = re.compile(
            r"\bborder(?:-(?:top|bottom|left|right|width|style|color))?\s*:\s*(?!\s*(?:none\b|0\b))[^;]+",
            re.IGNORECASE,
        )
        violations = []
        for idx, line in enumerate(content.splitlines(), 1):
            clean_line = re.sub(r"/\*.*?\*/", "", line)
            m = border_pattern.search(clean_line)
            if m:
                violations.append(f"Line {idx}: {m.group(0).strip()}")

        self.assertEqual(
            violations,
            [],
            f"Zero Borders Policy violated in rig_workbench.css: {violations}",
        )

    def test_zero_raw_unicode_emoji_policy(self) -> None:
        r"""Bans raw Unicode emojis (/[\u{1F300}-\u{1FAFF}]/u) in all Workbench HTML, CSS, and JS files."""
        emoji_pattern = re.compile(r"[\U0001F300-\U0001FAFF\u2600-\u27BF]", re.UNICODE)
        target_files = [
            PUBLIC_DIR / "index.html",
            PUBLIC_DIR / "workbench_m2.js",
            PUBLIC_DIR / "css" / "rig_workbench.css",
        ]
        for f in target_files:
            if not f.exists():
                continue
            text = f.read_text(encoding="utf-8", errors="replace")
            matches = emoji_pattern.findall(text)
            self.assertEqual(
                matches,
                [],
                f"Raw Unicode emoji detected in {f.name}: {matches}. Only icons.js SVG icons are permitted.",
            )

    def test_dual_track_side_by_side_player_synchronization(self) -> None:
        """Verifies workbench_m2.js implements synchronized Track A and Track B player per AGENTS.md Rule 2."""
        js_path = PUBLIC_DIR / "workbench_m2.js"
        self.assertTrue(js_path.exists())
        content = js_path.read_text(encoding="utf-8")

        # Invariant 1: Track A Raw Base Zero-Motion with SHA-256 Bit-Identical badge
        self.assertIn("TRACK A: RAW BASE ZERO-MOTION", content)
        self.assertIn("SHA-256 BIT IDENTICAL", content)
        self.assertIn("m2CanvasTrackA", content)

        # Invariant 2: Track B 5-Zone Secondary Motion with 0.00px Planted Sole Drift badge
        self.assertIn("TRACK B: 5-ZONE SECONDARY MOTION", content)
        self.assertIn("0.00px Planted Sole Drift", content)
        self.assertIn("m2CanvasTrackB", content)

        # Invariant 3: Single synchronized drawCanvases method rendering both in lockstep
        self.assertIn("drawCanvases()", content)
        self.assertIn("this.drawTrackA(ctxA, w, h);", content)
        self.assertIn("this.drawTrackB(ctxB, w, h);", content)


class TestSha256ImplementationParity(unittest.TestCase):
    """Verifies that computeSha256Hex in workbench_m2.js strictly matches Node crypto SHA-256."""

    def test_sha256_hash_parity_against_node_crypto(self) -> None:
        js_script = """
        import { computeSha256Hex } from './workbench_m2.js';
        import crypto from 'crypto';

        const testVectors = [
            "",
            "a",
            "abc",
            "message digest",
            "abcdefghijklmnopqrstuvwxyz",
            "ghostshell_v2_baseline_cel_frame_0_w256_h256_floor236",
            "[4x4_GREEN_GRID_LOCK] cols=4, rows=4, bg=#00FF00, floor_y=236",
            JSON.stringify({ joints: 18, planted: true, confidence: 0.98 })
        ];

        let pass = true;
        for (const vec of testVectors) {
            const pureJs = computeSha256Hex(vec);
            const nodeCrypto = crypto.createHash('sha256').update(vec).digest('hex');
            if (pureJs !== nodeCrypto) {
                console.error(`MISMATCH on '${vec}': js=${pureJs} node=${nodeCrypto}`);
                pass = false;
            }
        }
        if (!pass) process.exit(1);
        console.log("SHA256_PARITY_PASSED: 100%");
        """
        eval_proc = subprocess.run(
            ["node", "--input-type=module", "-e", js_script],
            cwd=str(PUBLIC_DIR),
            capture_output=True,
            text=True,
        )
        self.assertEqual(eval_proc.returncode, 0, f"Node output: {eval_proc.stdout} {eval_proc.stderr}")
        self.assertIn("SHA256_PARITY_PASSED: 100%", eval_proc.stdout)


if __name__ == "__main__":
    unittest.main(verbosity=2)
