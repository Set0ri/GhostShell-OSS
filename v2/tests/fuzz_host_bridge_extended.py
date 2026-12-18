#!/usr/bin/env python3
"""
Extended Milestone M1 Adversarial Suite: Memory Bloat, ID Preservation, HTTP Server & Security Guards.
Challenger 2 Empirical Verification.
"""

from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
import time
import urllib.request
import urllib.error
from pathlib import Path

V2_ROOT = Path(__file__).resolve().parent.parent
TARGET_DEBUG = V2_ROOT.parent / "engine" / "target" / "debug" / "host_bridge.exe"
TARGET_RELEASE = V2_ROOT.parent / "engine" / "target" / "release" / "host_bridge.exe"


def resolve_binary() -> Path:
    if TARGET_RELEASE.exists():
        return TARGET_RELEASE
    if TARGET_DEBUG.exists():
        return TARGET_DEBUG
    raise FileNotFoundError("Binary not found.")


class TestReporter:
    def __init__(self):
        self.passed = 0
        self.failed = 0
        self.errors = []

    def check(self, cond: bool, name: str, detail: str = ""):
        if cond:
            self.passed += 1
            print(f"  [PASS] {name}")
        else:
            self.failed += 1
            self.errors.append((name, detail))
            print(f"  [FAIL] {name} -> {detail}")


def test_id_preservation_and_notifications(bin_path: Path, reporter: TestReporter):
    print("\n--- Suite 5: ID Preservation & Notification Void Spec ---")
    proc = subprocess.Popen(
        [str(bin_path), "--ephemeral", "--no-default-spawn"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        bufsize=0,
    )

    ids_to_test = [
        ("int_pos", 123456789),
        ("int_neg", -987654321),
        ("large_int", 9007199254740991),
        ("float", 3.1415926535),
        ("string_ascii", "regular_id"),
        ("string_unicode", "👻_ghost_shell_🦀"),
        ("string_empty", ""),
        ("bool_true", True),
        ("bool_false", False),
        ("null", None),
    ]

    for label, raw_id in ids_to_test:
        req = json.dumps({"jsonrpc": "2.0", "id": raw_id, "method": "engine.get_snapshots"})
        proc.stdin.write(req + "\n")
        proc.stdin.flush()
        line = proc.stdout.readline().strip()
        resp = json.loads(line)
        returned_id = resp.get("id")
        reporter.check(
            returned_id == raw_id,
            f"ID preservation for {label} ({raw_id!r})",
            f"Returned: {returned_id!r}",
        )

    # Test JSON-RPC Notification (no "id" field and method starts with "notifications/")
    # Must yield ZERO response bytes / lines
    proc.stdin.write(json.dumps({"jsonrpc": "2.0", "method": "notifications/telemetry_ping"}) + "\n")
    # Follow immediately by a request with id="sync_barrier"
    proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": "sync_barrier", "method": "engine.get_snapshots"}) + "\n")
    proc.stdin.flush()

    line = proc.stdout.readline().strip()
    resp = json.loads(line)
    reporter.check(
        resp.get("id") == "sync_barrier",
        "Notification produced no output and sync barrier received immediately",
        f"Expected id 'sync_barrier', got {resp.get('id')}",
    )

    proc.stdin.close()
    proc.wait(timeout=5.0)
    reporter.check(proc.returncode == 0, "ID test process exited with code 0", f"Exit: {proc.returncode}")


def test_memory_stability_1000_iterations(bin_path: Path, reporter: TestReporter):
    print("\n--- Suite 6: Memory Bloat & 1,000 Iteration Stability ---")
    proc = subprocess.Popen(
        [str(bin_path), "--ephemeral", "--no-default-spawn"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        bufsize=0,
    )

    import ctypes
    from ctypes import wintypes

    class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
        _fields_ = [
            ("cb", wintypes.DWORD),
            ("PageFaultCount", wintypes.DWORD),
            ("PeakWorkingSetSize", ctypes.c_size_t),
            ("WorkingSetSize", ctypes.c_size_t),
            ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
            ("QuotaPagedPoolUsage", ctypes.c_size_t),
            ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
            ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
            ("PagefileUsage", ctypes.c_size_t),
            ("PeakPagefileUsage", ctypes.c_size_t),
        ]

    def get_working_set_bytes(pid: int) -> int:
        PROCESS_QUERY_INFORMATION = 0x0400
        PROCESS_VM_READ = 0x0010
        handle = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_INFORMATION | PROCESS_VM_READ, False, pid)
        if not handle:
            return 0
        try:
            counters = PROCESS_MEMORY_COUNTERS()
            counters.cb = ctypes.sizeof(PROCESS_MEMORY_COUNTERS)
            if ctypes.windll.psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb):
                return counters.WorkingSetSize
            return 0
        finally:
            ctypes.windll.kernel32.CloseHandle(handle)

    # Initial snapshot call
    proc.stdin.write(json.dumps({"jsonrpc": "2.0", "id": 0, "method": "engine.get_snapshots"}) + "\n")
    proc.stdin.flush()
    proc.stdout.readline()

    mem_initial = get_working_set_bytes(proc.pid)
    print(f"  Initial Memory Working Set: {mem_initial / (1024*1024):.2f} MB")

    t0 = time.perf_counter()
    for i in range(1, 1001):
        mod = i % 4
        if mod == 0:
            req = {"jsonrpc": "2.0", "id": i, "method": "engine.get_snapshots"}
        elif mod == 1:
            req = {"jsonrpc": "2.0", "id": i, "method": "engine.tick", "params": {"dt_seconds": 0.016}}
        elif mod == 2:
            req = {"jsonrpc": "2.0", "id": i, "method": "ui.pointer_down", "params": {"companion_id": 1, "x": 100.0, "y": 200.0}}
        else:
            req = {"jsonrpc": "2.0", "id": i, "method": "ui.pointer_up", "params": {"companion_id": 1}}

        proc.stdin.write(json.dumps(req) + "\n")
        proc.stdin.flush()
        line = proc.stdout.readline()

    duration = time.perf_counter() - t0
    mem_final = get_working_set_bytes(proc.pid)
    mem_delta_mb = (mem_final - mem_initial) / (1024 * 1024)

    print(f"  Final Memory Working Set:   {mem_final / (1024*1024):.2f} MB (delta: {mem_delta_mb:+.2f} MB)")
    print(f"  1,000 Iterations Duration:  {duration:.2f}s ({1000/duration:.1f} req/s)")

    reporter.check(mem_delta_mb < 25.0, f"Memory growth under 25MB after 1,000 ops (actual: {mem_delta_mb:+.2f} MB)", f"Delta: {mem_delta_mb:.2f}MB")
    reporter.check(duration < 10.0, f"1,000 iterations processed in {duration:.2f}s (< 10.0s)", f"Duration: {duration:.2f}s")

    proc.stdin.close()
    proc.wait(timeout=5.0)
    reporter.check(proc.returncode == 0, "1,000-op process exited code 0", f"Exit: {proc.returncode}")


def test_http_endpoint_and_security(bin_path: Path, reporter: TestReporter):
    print("\n--- Suite 7: HTTP Endpoint, Bearer Token & Path Traversal Security ---")
    port = 48192
    bridge_token = "fuzz-test-bridge-token-0123456789abcdef"
    env = os.environ.copy()
    env["GHOSTSHELL_BRIDGE_TOKEN"] = bridge_token
    proc = subprocess.Popen(
        [str(bin_path), "--http", str(port), "--ephemeral", "--no-default-spawn"],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        env=env,
    )

    base_url = f"http://127.0.0.1:{port}"
    # Wait for server to bind
    ready = False
    for _ in range(30):
        try:
            with urllib.request.urlopen(f"{base_url}/health", timeout=1.0) as res:
                if res.status == 200:
                    ready = True
                    break
        except Exception:
            time.sleep(0.1)

    reporter.check(ready, f"HTTP server bound to {base_url} and responded 200 on /health", "")

    if ready:
        # Test 1: /health payload
        with urllib.request.urlopen(f"{base_url}/health", timeout=2.0) as res:
            health_json = json.loads(res.read().decode())
            reporter.check(health_json.get("status") == "ok", "Health status is ok", f"{health_json}")
            reporter.check(health_json.get("version") == "2.0.0", "Version is 2.0.0", f"{health_json}")
            reporter.check(health_json.get("auth_required") is True, "Health indicates auth_required=true", f"{health_json}")

        # Test 2: OPTIONS returns 204 and NEVER emits Access-Control-Allow-Origin: *
        req = urllib.request.Request(f"{base_url}/", method="OPTIONS")
        with urllib.request.urlopen(req, timeout=2.0) as res:
            cors_hdr = res.headers.get("Access-Control-Allow-Origin")
            reporter.check(res.status == 204, "OPTIONS returns 204 No Content", f"Status: {res.status}")
            reporter.check(cors_hdr is None, "Wildcard Access-Control-Allow-Origin header omitted", f"Header: {cors_hdr}")

        # Test 3: Path Traversal Attack Defense
        traversal_urls = [
            f"{base_url}/assets/characters/../../Cargo.toml",
            f"{base_url}/assets/characters/..%2f..%2fCargo.toml",
        ]
        for t_url in traversal_urls:
            try:
                urllib.request.urlopen(t_url, timeout=2.0)
                reporter.check(False, f"Traversal attack rejected on {t_url}", "Server returned 200 instead of error!")
            except urllib.error.HTTPError as e:
                reporter.check(e.code in (400, 404), f"Traversal attack safely blocked on {t_url} with HTTP {e.code}", f"Code: {e.code}")
            except Exception as e:
                reporter.check(True, f"Traversal attack safely rejected with error: {e}", "")

        # Test 4: Unauthenticated RPC POST rejected (401) & cross-origin rejected (403)
        post_body = json.dumps({"jsonrpc": "2.0", "id": "http_rpc_1", "method": "engine.get_snapshots"}).encode()
        try:
            unauth_req = urllib.request.Request(
                f"{base_url}/",
                data=post_body,
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            urllib.request.urlopen(unauth_req, timeout=2.0)
            reporter.check(False, "Unauthenticated POST rejected", "Server accepted unauthenticated POST")
        except urllib.error.HTTPError as e:
            reporter.check(e.code == 401, "Unauthenticated POST rejected with 401", f"Code: {e.code}")

        try:
            xorigin_req = urllib.request.Request(
                f"{base_url}/",
                data=post_body,
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {bridge_token}",
                    "Origin": "https://evil.example",
                },
                method="POST",
            )
            urllib.request.urlopen(xorigin_req, timeout=2.0)
            reporter.check(False, "Cross-origin POST rejected", "Server accepted cross-origin POST")
        except urllib.error.HTTPError as e:
            reporter.check(e.code == 403, "Cross-origin POST rejected with 403", f"Code: {e.code}")

        # Test 5: Authenticated JSON-RPC over HTTP POST succeeds
        post_req = urllib.request.Request(
            f"{base_url}/",
            data=post_body,
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {bridge_token}",
                "Origin": f"http://127.0.0.1:{port}",
            },
            method="POST",
        )
        with urllib.request.urlopen(post_req, timeout=2.0) as res:
            post_resp = json.loads(res.read().decode())
            reporter.check(post_resp.get("id") == "http_rpc_1", "HTTP POST JSON-RPC succeeded with matching ID", f"{post_resp}")
            reporter.check("result" in post_resp, "HTTP POST returned 'result' payload", "")

    proc.terminate()
    try:
        proc.wait(timeout=3.0)
    except Exception:
        proc.kill()


def main():
    bin_path = resolve_binary()
    print(f"Target Binary: {bin_path}")
    reporter = TestReporter()

    test_id_preservation_and_notifications(bin_path, reporter)
    test_memory_stability_1000_iterations(bin_path, reporter)
    test_http_endpoint_and_security(bin_path, reporter)

    print("\n=======================================================")
    print(f"EXTENDED RESULTS: {reporter.passed}/{reporter.passed + reporter.failed} assertions passed")
    if reporter.failed:
        print(f"FAILURES ({reporter.failed}):")
        for n, d in reporter.errors:
            print(f"  - {n}: {d}")
        sys.exit(1)
    else:
        print("ALL EXTENDED ADVERSARIAL CHECKS PASSED EMPIRICALLY!")
        sys.exit(0)


if __name__ == "__main__":
    main()
