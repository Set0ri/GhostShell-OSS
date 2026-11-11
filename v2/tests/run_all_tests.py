#!/usr/bin/env python3
"""
GhostNShell 2.0 — Unified Live E2E Test Suite Runner (`run_all_tests.py`).

Executes EVERY `test_*.py` suite inside `GhostNShell 2.0/tests/` against the real compiled
Rust `host_bridge`, Node MCP plugin, Desktop ES modules, Android/Apple HAL contracts, and UI linter.
Uses in-memory log buffers (zero untracked `.log` files) and exits non-zero on any failure/error.
"""

from __future__ import annotations

import importlib
import io
import sys
import time
import unittest
from pathlib import Path

TESTS_DIR = Path(__file__).resolve().parent
if str(TESTS_DIR) not in sys.path:
    sys.path.insert(0, str(TESTS_DIR))

SUITE_REGISTRY = [
    ("Static UI Lint, Zero-Border & Zero-Emoji", "test_ui_lint"),
    ("50-Companion Catalog, Search, Sort & Store", "test_catalog"),
    ("Onboarding Setup, AI Model Hub & Hard Budget", "test_setup_budget"),
    ("Swarm Behaviors, 48/160/320/640px & Duels", "test_behavior_simulation"),
    ("UI Interaction FSM, <5px Grab & Cascade", "test_ui_interaction"),
    ("Telemetry Lab, Progressive Studio, GenUI & MCP", "test_lab_v2_hooks"),
    ("Antigravity 15-Tool MCP Bridge & Hooks (R8)", "test_agy_bridge"),
    ("Durable Binary WAL & Crash Recovery (R9)", "test_durable_recovery"),
    ("Pipelines, 24fps Dithering, APK & 1:1 Hosts", "test_pipelines_and_hosts"),
    ("Adversarial M3 Bit-Flip & Disk Boundary", "test_adversarial_m3_challenger"),
    ("Adversarial M6 Epsilon & 100-Req Stress", "test_m6_adversarial_bridge"),
    ("Empirical JSON-RPC 2.0 Error Contracts", "test_mcp_robustness_empirical"),
    ("Wave 4 Regex, 50-Shell Cascade, Vision & APK", "test_wave4_parity_e2e"),
    ("GhostShell v1 Full Feature Parity E2E", "test_v1_full_parity_e2e"),
    ("Round-1 Full-Spec Audit Fixes E2E", "test_round1_audit_fixes_e2e"),
]


def run_all_suites() -> int:
    print("=" * 84)
    print("         GHOSTNSHELL 2.0 - LIVE NON-MOCKED E2E TEST SUITE RUNNER")
    print("=" * 84)

    # Ensure every test_*.py file on disk is registered so no suite can ever be silently skipped
    registered_modules = {mod_name for _, mod_name in SUITE_REGISTRY}
    discovered_files = {p.stem for p in sorted(TESTS_DIR.glob("test_*.py"))}
    for extra in sorted(discovered_files - registered_modules):
        SUITE_REGISTRY.append((f"Discovered Suite ({extra})", extra))

    total_tests = 0
    total_failures = 0
    total_errors = 0
    start_time = time.perf_counter()
    results_table = []
    failure_reports: list[str] = []

    for label, mod_name in SUITE_REGISTRY:
        module = importlib.import_module(mod_name)
        suite = unittest.defaultTestLoader.loadTestsFromModule(module)
        count = suite.countTestCases()
        suite_start = time.perf_counter()

        buf = io.StringIO()
        runner = unittest.TextTestRunner(verbosity=2, stream=buf)
        result = runner.run(suite)
        suite_ms = (time.perf_counter() - suite_start) * 1000.0

        fails = len(result.failures)
        errs = len(result.errors)
        if count == 0:
            errs += 1
            failure_reports.append(f"[{mod_name}] Suite loaded 0 test cases!")
        status = "PASS" if (fails == 0 and errs == 0) else "FAIL"
        if status == "FAIL":
            failure_reports.append(f"--- FAILURE OUTPUT FOR {mod_name} ---\n{buf.getvalue()}")

        total_tests += count
        total_failures += fails
        total_errors += errs
        results_table.append((label, count, fails, errs, suite_ms, status))

    total_elapsed_s = time.perf_counter() - start_time

    print(f"{'Test Suite':<50} | {'Tests':<6} | {'Status':<6} | {'Time (ms)':<10}")
    print("-" * 84)
    for label, count, _fails, _errs, elapsed_ms, status in results_table:
        print(f"{label:<50} | {count:<6} | {status:<6} | {elapsed_ms:>8.2f} ms")
    print("=" * 84)
    print(f"Total Suites Run  : {len(results_table)}")
    print(f"Total Tests Run   : {total_tests}")
    print(f"Total Failures    : {total_failures}")
    print(f"Total Errors      : {total_errors}")
    print(f"Total Duration    : {total_elapsed_s:.3f} seconds")
    print(f"Overall Status    : {'ALL TESTS PASSED (100%)' if (total_failures == 0 and total_errors == 0) else 'TESTS FAILED'}")
    print("=" * 84)

    if failure_reports:
        sys.stderr.write("\n".join(failure_reports) + "\n")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(run_all_suites())
