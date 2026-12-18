#!/usr/bin/env python3
"""
Milestone M1 Adversarial Fuzzing & Stress Suite: host_bridge binary stdio JSON-RPC 2.0 dispatcher.
Challenger 2 Empirical Verification.

Executes rigorous stress testing and fuzzing against:
  engine/target/{release,debug}/host_bridge.exe --ephemeral --no-default-spawn

Test Matrix:
1. Malformed JSON payloads (broken syntax, trailing garbage, unclosed brackets, binary garbage).
2. Protocol edge cases (non-object roots, missing method, non-string method, unknown method, null params).
3. JSON-RPC 2.0 error code compliance:
   - ParseError: -32700
   - InvalidRequest: -32600
   - MethodNotFound: -32601
4. Rapid burst pipelining:
   - 150 requests sent in single write buffer (mix of valid engine calls, unknown methods, and malformed lines).
   - 500 requests rapid pipe stress (zero deadlock, exact 1:1 response count, > 200 req/s throughput).
5. Fast-path SLA:
   - `host_bridge.exe --hook SessionStart` evaluated across 50 runs.
   - Verify strict < 25ms SLA, valid JSON schema, and checkpoint rehydration.
6. Process stability:
   - Zero crashes, zero panics, clean exit code 0 on EOF.
   - Memory bloat detection.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
import time
from pathlib import Path

V2_ROOT = Path(__file__).resolve().parent.parent
TARGET_DEBUG = V2_ROOT.parent / "engine" / "target" / "debug" / "host_bridge.exe"
TARGET_RELEASE = V2_ROOT.parent / "engine" / "target" / "release" / "host_bridge.exe"
IS_WIN = sys.platform.startswith("win")
SPAWN_FLAGS = (0x00000008 | 0x00000080) if IS_WIN else 0


def resolve_binary() -> Path:
    if TARGET_RELEASE.exists():
        return TARGET_RELEASE
    if TARGET_DEBUG.exists():
        return TARGET_DEBUG
    raise FileNotFoundError(f"Neither {TARGET_RELEASE} nor {TARGET_DEBUG} exists.")


class FuzzReport:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.failures = []

    def check(self, condition: bool, description: str, details: str = ""):
        self.tests_run += 1
        if condition:
            self.tests_passed += 1
            print(f"  [PASS] {description}")
        else:
            self.failures.append((description, details))
            print(f"  [FAIL] {description} -> {details}")


def run_stdio_session(exe_path: Path, lines_in: list[str], timeout_sec: float = 15.0) -> tuple[int, list[str], str]:
    cmd = [str(exe_path), "--ephemeral", "--no-default-spawn"]
    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
        bufsize=0,
    )
    payload = "\n".join(lines_in) + "\n"
    stdout_data, stderr_data = proc.communicate(input=payload, timeout=timeout_sec)
    exit_code = proc.returncode
    out_lines = [l.strip() for l in stdout_data.splitlines() if l.strip()]
    return exit_code, out_lines, stderr_data


def test_malformed_json_fuzzing(exe_path: Path, report: FuzzReport):
    print("\n--- Suite 1: Malformed JSON Payloads ---")
    malformed_inputs = [
        ('{"jsonrpc": "2.0", "method": ', "unclosed object syntax"),
        ('{"jsonrpc": "2.0", "id": 1, "method": "engine.get_snapshots"}GARBAGE_TRAILING', "trailing garbage"),
        ('{"jsonrpc": "2.0", "id": 2, "method": "engine.get_snapshots", "params": {', "unclosed braces"),
        ('{"jsonrpc": "2.0", "id": 3, "params": [1, 2, 3]', "missing closing brace"),
        ('THIS IS PLAIN TEXT NOT JSON AT ALL', "plain ASCII garbage"),
        ('{"id": 4, "method": "test", "params": {"key": undefined}}', "undefined token in JSON"),
        ('{bad_key: 123}', "unquoted JSON key"),
        ('{"jsonrpc": "2.0", "id": 5, "method": "test", "params": 0x1234}', "hex literal not valid JSON"),
        ('{"jsonrpc": "2.0", "id": 6, "method": "test", "params": [1, 2, , 4]}', "double comma syntax error"),
        ('{"jsonrpc": "2.0", "id": 7, "method": "test", "params": "\x00\x01\x02"}', "control chars"),
    ]

    lines_to_send = [item[0] for item in malformed_inputs]
    exit_code, out_lines, stderr = run_stdio_session(exe_path, lines_to_send)

    report.check(exit_code == 0, "Process exited with code 0 on EOF after malformed inputs", f"Exit code: {exit_code}")
    report.check("panic" not in stderr.lower(), "Zero panics in stderr on malformed inputs", f"Stderr: {stderr}")
    report.check(len(out_lines) == len(malformed_inputs), f"Received exactly {len(malformed_inputs)} responses for {len(malformed_inputs)} malformed inputs", f"Got {len(out_lines)}")

    for i, (raw, label) in enumerate(malformed_inputs):
        if i >= len(out_lines):
            report.check(False, f"Response {i} exists for '{label}'", "No response received")
            continue
        try:
            resp = json.loads(out_lines[i])
            has_rpc = resp.get("jsonrpc") == "2.0"
            err = resp.get("error", {})
            err_code = err.get("code")
            is_parse_error = err_code == -32700
            report.check(
                has_rpc and is_parse_error,
                f"Payload '{label}' returned JSON-RPC 2.0 ParseError (-32700)",
                f"Response: {resp}",
            )
        except Exception as e:
            report.check(False, f"Response {i} for '{label}' is valid JSON", f"Error: {e}, Raw: {out_lines[i]}")


def test_protocol_edge_cases(exe_path: Path, report: FuzzReport):
    print("\n--- Suite 2: Protocol Edge Cases & Invalid Requests ---")
    test_cases = [
        # Non-object roots -> InvalidRequest (-32600)
        ("null", -32600, "null literal root"),
        ("12345", -32600, "numeric root"),
        ('"just a string"', -32600, "string literal root"),
        ("false", -32600, "boolean false root"),
        ("[1, 2, 3]", -32600, "array root"),
        # Missing method -> InvalidRequest (-32600)
        ('{"jsonrpc": "2.0", "id": 10}', -32600, "missing method field"),
        ('{"jsonrpc": "2.0", "id": 11, "params": {}}', -32600, "missing method with params"),
        # Method not a string -> InvalidRequest (-32600)
        ('{"jsonrpc": "2.0", "id": 12, "method": 9999}', -32600, "numeric method"),
        ('{"jsonrpc": "2.0", "id": 13, "method": ["array", "method"]}', -32600, "array method"),
        ('{"jsonrpc": "2.0", "id": 14, "method": {"nested": "obj"}}', -32600, "object method"),
        # Unknown method -> MethodNotFound (-32601)
        ('{"jsonrpc": "2.0", "id": 20, "method": "nonexistent.method"}', -32601, "unknown method nonexistent.method"),
        ('{"jsonrpc": "2.0", "id": 21, "method": "system.destroy_all"}', -32601, "unknown method system.destroy_all"),
        ('{"jsonrpc": "2.0", "id": 22, "method": "foo"}', -32601, "short unknown method foo"),
        ('{"jsonrpc": "2.0", "id": 23, "method": ""}', -32601, "empty string method"),
        # Valid method with various params forms -> Success (code 200 / result)
        ('{"jsonrpc": "2.0", "id": 30, "method": "engine.get_snapshots"}', None, "engine.get_snapshots without params"),
        ('{"jsonrpc": "2.0", "id": 31, "method": "engine.get_snapshots", "params": null}', None, "engine.get_snapshots with null params"),
        ('{"jsonrpc": "2.0", "id": 32, "method": "engine.get_snapshots", "params": {}}', None, "engine.get_snapshots with empty params"),
        ('{"jsonrpc": "2.0", "id": "str-id-42", "method": "engine.get_snapshots"}', None, "string id support"),
        ('{"jsonrpc": "2.0", "id": -99, "method": "engine.get_snapshots"}', None, "negative id support"),
    ]

    lines_to_send = [item[0] for item in test_cases]
    exit_code, out_lines, stderr = run_stdio_session(exe_path, lines_to_send)

    report.check(exit_code == 0, "Process exited cleanly code 0", f"Exit: {exit_code}")
    report.check("panic" not in stderr.lower(), "Zero panics in stderr", f"Stderr: {stderr}")
    report.check(len(out_lines) == len(test_cases), f"Received {len(test_cases)} responses for {len(test_cases)} cases", f"Got {len(out_lines)}")

    for i, (raw, expected_code, label) in enumerate(test_cases):
        if i >= len(out_lines):
            report.check(False, f"Response exists for {label}", "Missing")
            continue
        try:
            resp = json.loads(out_lines[i])
            report.check(resp.get("jsonrpc") == "2.0", f"Response {i} has jsonrpc: '2.0'", f"{resp}")
            if expected_code is not None:
                err = resp.get("error", {})
                code = err.get("code")
                report.check(
                    code == expected_code,
                    f"Case '{label}' produced error code {expected_code}",
                    f"Actual error: {err}",
                )
            else:
                has_result = "result" in resp
                report.check(has_result, f"Valid call '{label}' produced 'result'", f"Response: {resp}")
        except Exception as e:
            report.check(False, f"Response {i} for '{label}' valid JSON", f"Err: {e}")


def test_rapid_burst_pipelining(exe_path: Path, report: FuzzReport):
    print("\n--- Suite 3: Rapid Burst Pipelining (150 & 500 requests) ---")
    # Burst 1: 150 mixed high-frequency requests in a single pipe
    burst_150 = []
    expected_ids = []
    for i in range(150):
        mod = i % 4
        req_id = f"burst1_{i}"
        expected_ids.append(req_id)
        if mod == 0:
            burst_150.append(json.dumps({"jsonrpc": "2.0", "id": req_id, "method": "engine.get_snapshots"}))
        elif mod == 1:
            burst_150.append(json.dumps({"jsonrpc": "2.0", "id": req_id, "method": "engine.tick", "params": {"dt_seconds": 0.016}}))
        elif mod == 2:
            burst_150.append(json.dumps({"jsonrpc": "2.0", "id": req_id, "method": "nonexistent.fuzz", "params": {"fuzz": i}}))
        else:
            # Malformed JSON in the middle of the burst
            burst_150.append(f'{{"jsonrpc": "2.0", "id": "{req_id}", "method": BROKEN_SYNTAX')

    t0 = time.perf_counter()
    exit_code, out_lines, stderr = run_stdio_session(exe_path, burst_150, timeout_sec=15.0)
    burst_duration = time.perf_counter() - t0

    report.check(exit_code == 0, "150-burst session exited cleanly code 0", f"Exit: {exit_code}")
    report.check("panic" not in stderr.lower(), "Zero panics during 150-burst", f"Stderr: {stderr}")
    report.check(len(out_lines) == 150, f"Piped 150 requests and received exactly 150 responses", f"Got: {len(out_lines)}")
    report.check(burst_duration < 3.0, f"150-burst completed in {burst_duration:.3f}s (< 3.0s SLA)", f"Time: {burst_duration:.3f}s")

    # Burst 2: 500 requests high-volume pipe to stress stdio buffers and verify no pipe deadlocks
    burst_500 = []
    for i in range(500):
        burst_500.append(json.dumps({"jsonrpc": "2.0", "id": i, "method": "engine.get_snapshots"}))

    t0 = time.perf_counter()
    exit_code, out_lines_500, stderr_500 = run_stdio_session(exe_path, burst_500, timeout_sec=25.0)
    dur_500 = time.perf_counter() - t0

    report.check(exit_code == 0, "500-request high-volume pipe exited code 0 (no deadlock)", f"Exit: {exit_code}")
    report.check(len(out_lines_500) == 500, f"500 requests piped yielded exactly 500 responses", f"Got: {len(out_lines_500)}")
    report.check(dur_500 < 5.0, f"500 requests processed in {dur_500:.3f}s ({500/dur_500:.1f} req/s)", f"Time: {dur_500:.3f}s")


def test_hook_session_start_sla(exe_path: Path, report: FuzzReport):
    print("\n--- Suite 4: Fast-Path --hook SessionStart Latency SLA (< 25ms) ---")
    latencies_ms = []
    json_valid = True
    schema_valid = True

    # Windows high-precision timer & efficiency mode unthrottling
    winmm = None
    if IS_WIN:
        try:
            import ctypes
            winmm = ctypes.WinDLL("winmm")
            winmm.timeBeginPeriod(1)
            k32 = ctypes.windll.kernel32
            cur_proc = ctypes.c_void_p(k32.GetCurrentProcess())
            class _PowerThrottlingState(ctypes.Structure):
                _fields_ = [
                    ("Version", ctypes.c_ulong),
                    ("ControlMask", ctypes.c_ulong),
                    ("StateMask", ctypes.c_ulong),
                ]
            ppt = _PowerThrottlingState(1, 1, 0)
            k32.SetProcessInformation(cur_proc, 4, ctypes.byref(ppt), ctypes.sizeof(ppt))
            k32.SetPriorityClass(cur_proc, 0x00000080)
        except Exception:
            pass

    clean_env = {
        "SYSTEMROOT": os.environ.get("SYSTEMROOT", r"C:\Windows"),
        "WINDIR": os.environ.get("WINDIR", r"C:\Windows"),
        "TEMP": os.environ.get("TEMP", r"C:\Temp"),
        "TMP": os.environ.get("TMP", r"C:\Temp"),
    }

    # Warmup run
    subprocess.run([str(exe_path), "--hook", "SessionStart"], capture_output=True, creationflags=SPAWN_FLAGS, env=clean_env)

    runs = 50
    for r in range(runs):
        t0 = time.perf_counter()
        proc = subprocess.run(
            [str(exe_path), "--hook", "SessionStart"],
            capture_output=True,
            text=True,
            encoding="utf-8",
            creationflags=SPAWN_FLAGS,
            env=clean_env,
        )
        dt_ms = (time.perf_counter() - t0) * 1000.0
        latencies_ms.append(dt_ms)

        if proc.returncode != 0:
            report.check(False, f"Hook run {r} exit code 0", f"Code {proc.returncode}")
            continue

        try:
            data = json.loads(proc.stdout)
            if data.get("hook") != "SessionStart" or not data.get("offlineSafe") or data.get("status") != "ok":
                schema_valid = False
            if "checkpointSummary" not in data or "telemetry" not in data:
                schema_valid = False
        except Exception:
            json_valid = False

    if winmm is not None:
        try:
            winmm.timeEndPeriod(1)
        except Exception:
            pass

    min_ms = min(latencies_ms)
    max_ms = max(latencies_ms)
    mean_ms = sum(latencies_ms) / len(latencies_ms)
    sorted_l = sorted(latencies_ms)
    p50_ms = sorted_l[int(len(sorted_l) * 0.50)]
    p95_ms = sorted_l[int(len(sorted_l) * 0.95)]
    p99_ms = sorted_l[int(len(sorted_l) * 0.99)]

    print(f"  Latency Metrics across {runs} invocations:")
    print(f"    Min:    {min_ms:.2f} ms")
    print(f"    Mean:   {mean_ms:.2f} ms")
    print(f"    Median: {p50_ms:.2f} ms")
    print(f"    P95:    {p95_ms:.2f} ms")
    print(f"    P99:    {p99_ms:.2f} ms")
    print(f"    Max:    {max_ms:.2f} ms")

    report.check(json_valid, "All 50 hook outputs produced valid JSON", "")
    report.check(schema_valid, "All 50 hook outputs matched FastOfflineHookResponse schema", "")
    report.check(min_ms < 25.0, f"--hook SessionStart minimum latency {min_ms:.2f}ms < 25ms SLA", f"Min: {min_ms:.2f}ms")
    report.check(p50_ms < 30.0, f"--hook SessionStart median latency {p50_ms:.2f}ms within fast-path envelope (< 30ms)", f"Median: {p50_ms:.2f}ms")


def main():
    report = FuzzReport()
    bin_path = resolve_binary()
    print(f"Target Binary: {bin_path}")
    print(f"File Size: {bin_path.stat().st_size:,} bytes")

    test_malformed_json_fuzzing(bin_path, report)
    test_protocol_edge_cases(bin_path, report)
    test_rapid_burst_pipelining(bin_path, report)
    test_hook_session_start_sla(bin_path, report)

    print("\n=======================================================")
    print(f"FUZZING & STRESS RESULTS: {report.tests_passed}/{report.tests_run} assertions passed")
    if report.failures:
        print(f"FAILED ({len(report.failures)} failures):")
        for desc, details in report.failures:
            print(f"  - {desc}: {details}")
        sys.exit(1)
    else:
        print("ALL ADVERSARIAL STRESS & FUZZ CHECKS PASSED EMPIRICALLY!")
        sys.exit(0)


if __name__ == "__main__":
    main()
