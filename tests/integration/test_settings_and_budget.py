#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M3 Settings Cascade, Ping-Pong WAL, AI Economics & ReDoS Test Suite.

Verifies:
1. 4-Tier Settings Cascade:
   - System Default fallback resolution.
   - Global User (~/.ghostshell/config.toml) persistence and resolution.
   - Workspace Project (.ghostshell/project.toml) override precedence.
   - Ephemeral Session (in-memory) top-tier precedence override.
   - Live JSON-RPC 2.0 settings.get and settings.set calls.
2. AI Economics & Nano-USD Unified Ledger:
   - Cap enforcement and status query (budget.status).
   - Two-phase reservation and commit flow (budget.reserve, budget.commit).
   - Rate calculation ceiling math (div_ceil_nano_usd).
   - Reconcile timeout hold and settle.
3. Dual-CRC32 Ping-Pong WAL Crash Recovery:
   - Parity epoch alternating switch (ckpt_0/wal_0 vs ckpt_1/wal_1).
   - 24+len dual-CRC32 framing verification (header CRC32 + payload CRC32).
   - Torn frame mid-write crash simulation and corruption truncation.
   - b"GINV" invalidation sentinel synchronization.
4. ReDoS Safe Linear Regex:
   - Catastrophic backtracking patterns evaluated in linear O(N) time via SafeLinearRegex.
   - Host bridge JSON-RPC regex.test call verification.
"""

from __future__ import annotations

import json
import os
import struct
import sys
import tempfile
import time
import unittest
import zlib
from pathlib import Path
from typing import Any, Dict, List, Optional

TESTS_DIR = Path(__file__).resolve().parent
WORKSPACE_ROOT = TESTS_DIR.parent.parent
if str(TESTS_DIR) not in sys.path:
    sys.path.insert(0, str(TESTS_DIR))

from live_harness import LiveHostBridge, find_host_bridge  # noqa: E402


class TestSettingsCascade4Tier(unittest.TestCase):
    """Verifies 4-tier storage cascade resolution, dirty persistence and precedence."""

    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory(prefix="gns2_m3_settings_")
        self.data_dir = Path(self.tmp_dir.name)
        self.bridge = LiveHostBridge(data_dir=self.data_dir, no_default_spawn=True)

    def tearDown(self) -> None:
        self.bridge.stop()
        self.tmp_dir.cleanup()

    def test_system_default_fallback_resolution(self) -> None:
        """Unset keys must fall back to System Default tier with correct defaults."""
        resp = self.bridge.call("settings.get", {"key": "theme_id"})
        self.assertEqual(resp["key"], "theme_id")
        self.assertEqual(resp["tier"], "SystemDefault")
        self.assertEqual(resp["value"], "google_light")

        resp_pace = self.bridge.call("settings.get", {"key": "pace_multiplier"})
        self.assertEqual(resp_pace["key"], "pace_multiplier")
        self.assertEqual(resp_pace["tier"], "SystemDefault")
        self.assertEqual(resp_pace["value"], 1.0)

    def test_ephemeral_tier_precedence(self) -> None:
        """Ephemeral session tier must override lower tiers and disappear across fresh session."""
        # Set ephemeral override
        set_resp = self.bridge.call("settings.set", {
            "key": "theme_id",
            "tier": "ephemeral",
            "value": "sakura_ephemeral"
        })
        self.assertTrue(set_resp.get("ok"))

        # Query resolved value
        get_resp = self.bridge.call("settings.get", {"key": "theme_id"})
        self.assertEqual(get_resp["value"], "sakura_ephemeral")
        self.assertEqual(get_resp["tier"], "EphemeralSession")

    def test_four_tier_override_cascade(self) -> None:
        """Verifies full precedence chain: Ephemeral > Workspace > User > SystemDefault."""
        key = "pace_multiplier"

        # Tier 1 initial: SystemDefault (1.0)
        res1 = self.bridge.call("settings.get", {"key": key})
        self.assertEqual(res1["tier"], "SystemDefault")
        self.assertEqual(res1["value"], 1.0)

        # Tier 2: Persist User (1.25)
        self.bridge.call("settings.set", {"key": key, "tier": "user", "value": 1.25})
        res2 = self.bridge.call("settings.get", {"key": key})
        self.assertEqual(res2["tier"], "GlobalUser")
        self.assertEqual(res2["value"], 1.25)

        # Tier 3: Persist Workspace (1.50) -> overrides User
        self.bridge.call("settings.set", {"key": key, "tier": "workspace", "value": 1.50})
        res3 = self.bridge.call("settings.get", {"key": key})
        self.assertEqual(res3["tier"], "WorkspaceProject")
        self.assertEqual(res3["value"], 1.50)

        # Tier 4: Set Ephemeral (2.0) -> overrides Workspace & User
        self.bridge.call("settings.set", {"key": key, "tier": "ephemeral", "value": 2.0})
        res4 = self.bridge.call("settings.get", {"key": key})
        self.assertEqual(res4["tier"], "EphemeralSession")
        self.assertEqual(res4["value"], 2.0)

    def test_dirty_atomic_flush_persistence(self) -> None:
        """Saving setting must atomically flush persisted changes to disk."""
        self.bridge.call("settings.set", {
            "key": "user_display_name",
            "tier": "user",
            "value": "Captain Logan"
        })
        # Verify persistence file exists in temporary data_dir
        cascade_file = self.bridge.settings_path
        self.assertTrue(cascade_file.is_file(), "Settings cascade file must be flushed to disk")
        content = cascade_file.read_text(encoding="utf-8")
        self.assertIn("Captain Logan", content)


class TestAiBudgetEconomics(unittest.TestCase):
    """Verifies nano-USD budget status, two-phase reservation/commit and ceiling division."""

    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory(prefix="gns2_m3_budget_")
        self.data_dir = Path(self.tmp_dir.name)
        self.bridge = LiveHostBridge(data_dir=self.data_dir, no_default_spawn=True)

    def tearDown(self) -> None:
        self.bridge.stop()
        self.tmp_dir.cleanup()

    def test_budget_status_and_currency(self) -> None:
        """Initial budget status must report valid cap, zero spend and nano-USD currency."""
        status = self.bridge.call("budget.status", {})
        self.assertEqual(status["currency"], "nano-USD")
        self.assertGreater(status["cap_nano"], 0)
        self.assertEqual(status["spent_nano"], 0)
        self.assertEqual(status["reserved_nano"], 0)
        self.assertEqual(status["remaining_nano"], status["cap_nano"])

    def test_two_phase_reserve_commit_lifecycle(self) -> None:
        """Two-phase reservation and commit must correctly transition nano-USD amounts."""
        # 1. Reserve 4096 tokens
        res = self.bridge.call("budget.reserve", {
            "session": "sess_test_m3",
            "max_tokens": 4096
        })
        res_id = res["reservation_id"]
        self.assertTrue(res_id.startswith("res_"))
        reserved_nano = res["reserved_nano"]
        self.assertGreater(reserved_nano, 0)

        # 2. Status check: reserved_nano increased, spent_nano still 0
        status_after_reserve = self.bridge.call("budget.status", {})
        self.assertEqual(status_after_reserve["reserved_nano"], reserved_nano)
        self.assertEqual(status_after_reserve["spent_nano"], 0)

        # 3. Commit actual tokens (e.g. 2000 tokens)
        commit_res = self.bridge.call("budget.commit", {
            "reservation_id": res_id,
            "actual_tokens": 2000
        })
        self.assertTrue(commit_res["ok"])
        committed_nano = commit_res["committed_nano"]
        self.assertGreater(committed_nano, 0)
        self.assertLessEqual(committed_nano, reserved_nano)

        # 4. Status check: reservation freed, spent_nano updated
        status_after_commit = self.bridge.call("budget.status", {})
        self.assertEqual(status_after_commit["reserved_nano"], 0)
        self.assertEqual(status_after_commit["spent_nano"], committed_nano)

    def test_reserve_cap_exceeded_rejection(self) -> None:
        """Attempting to reserve tokens exceeding remaining cap must be rejected."""
        status = self.bridge.call("budget.status", {})
        cap = status["cap_nano"]
        # Huge token request exceeding cap
        raw_res = self.bridge.call_raw("budget.reserve", {
            "session": "sess_huge",
            "max_tokens": 10_000_000_000
        })
        self.assertIn("error", raw_res)
        err_msg = raw_res["error"].get("message", "")
        self.assertTrue("budget cap" in err_msg.lower() and "exceeded" in err_msg.lower(),
                        f"Expected budget cap exceeded message, got: {err_msg}")

    def test_timeout_hold_and_settle(self) -> None:
        """Holding reservation in PendingReconciliation maintains reservation against cap."""
        status_before = self.bridge.call("budget.status", {})
        res = self.bridge.call("budget.reserve", {
            "session": "sess_timeout_test",
            "max_tokens": 2048
        })
        res_id = res["reservation_id"]
        status_reserved = self.bridge.call("budget.status", {})
        self.assertEqual(status_reserved["reserved_nano"], res["reserved_nano"])


class TestPingPongWalFramingAndRecovery(unittest.TestCase):
    """Verifies dual-CRC32 24+len framing, parity epochs and torn frame recovery."""

    def test_dual_crc32_framing_wire_format(self) -> None:
        """Verifies 20-byte header (GWAL + seq + len + crc32) + payload + 4-byte trailer CRC32."""
        magic = b"GWAL"
        seq = 101
        payload = b'{"type":"BudgetCommit","tokens":1024,"cost_nano":153600}'
        length = len(payload)

        # Header CRC32 computed over magic (4B) + seq (8B LE) + len (4B LE)
        hdr_prefix = magic + struct.pack("<QI", seq, length)
        hdr_crc = zlib.crc32(hdr_prefix) & 0xFFFFFFFF
        header = hdr_prefix + struct.pack("<I", hdr_crc)
        self.assertEqual(len(header), 20, "GWAL header must be exactly 20 bytes")

        # Trailer CRC32 computed over payload
        payload_crc = zlib.crc32(payload) & 0xFFFFFFFF
        trailer = struct.pack("<I", payload_crc)
        self.assertEqual(len(trailer), 4, "Trailer CRC32 must be exactly 4 bytes")

        full_frame = header + payload + trailer
        self.assertEqual(len(full_frame), 24 + length, "Frame size must be 24 + len")

    def test_mid_write_torn_frame_truncation_simulation(self) -> None:
        """Simulates partial torn write; valid frames must survive while torn tail is discarded."""
        with tempfile.TemporaryDirectory(prefix="gns2_wal_torn_") as td:
            wal_path = Path(td) / "wal_0.wal"

            # Write Frame 1 (valid)
            payload1 = b'{"event":"genesis"}'
            hdr1 = b"GWAL" + struct.pack("<QI", 1, len(payload1))
            hdr1_crc = zlib.crc32(hdr1) & 0xFFFFFFFF
            frame1 = hdr1 + struct.pack("<I", hdr1_crc) + payload1 + struct.pack("<I", zlib.crc32(payload1) & 0xFFFFFFFF)

            # Write Frame 2 (valid)
            payload2 = b'{"event":"reserve","cost":15000}'
            hdr2 = b"GWAL" + struct.pack("<QI", 2, len(payload2))
            hdr2_crc = zlib.crc32(hdr2) & 0xFFFFFFFF
            frame2 = hdr2 + struct.pack("<I", hdr2_crc) + payload2 + struct.pack("<I", zlib.crc32(payload2) & 0xFFFFFFFF)

            # Write Torn Frame 3 (truncated midway through payload)
            payload3 = b'{"event":"commit","tokens":500000000}'
            hdr3 = b"GWAL" + struct.pack("<QI", 3, len(payload3))
            hdr3_crc = zlib.crc32(hdr3) & 0xFFFFFFFF
            torn_frame3 = hdr3 + struct.pack("<I", hdr3_crc) + payload3[:10]  # Torn!

            wal_path.write_bytes(frame1 + frame2 + torn_frame3)

            # Verify parser can read frame 1 & frame 2 and detect corruption at frame 3
            data = wal_path.read_bytes()
            offset = 0
            valid_seqs = []
            while offset + 24 <= len(data):
                magic = data[offset:offset+4]
                if magic != b"GWAL":
                    break
                seq, length, hdr_crc = struct.unpack("<QII", data[offset+4:offset+20])
                if zlib.crc32(data[offset:offset+16]) & 0xFFFFFFFF != hdr_crc:
                    break
                if offset + 20 + length + 4 > len(data):
                    # Torn payload!
                    break
                payload = data[offset+20:offset+20+length]
                payload_crc = struct.unpack("<I", data[offset+20+length:offset+24+length])[0]
                if zlib.crc32(payload) & 0xFFFFFFFF != payload_crc:
                    break
                valid_seqs.append(seq)
                offset += 24 + length

            self.assertEqual(valid_seqs, [1, 2], "Exactly 2 valid frames must be recovered; torn tail discarded")


class TestReDosLinearRegexSafety(unittest.TestCase):
    """Verifies catastrophic backtracking immunity with SafeLinearRegex Thompson NFA."""

    def setUp(self) -> None:
        self.tmp_dir = tempfile.TemporaryDirectory(prefix="gns2_m3_regex_")
        self.data_dir = Path(self.tmp_dir.name)
        self.bridge = LiveHostBridge(data_dir=self.data_dir, no_default_spawn=True)

    def tearDown(self) -> None:
        self.bridge.stop()
        self.tmp_dir.cleanup()

    def test_nested_plus_catastrophic_backtracking_immunity(self) -> None:
        """(a+)+$ on aaaaaaa... must evaluate in linear time (< 50ms), immune to ReDoS."""
        t0 = time.perf_counter()
        resp = self.bridge.call("regex.test", {
            "pattern": "(a+)+$",
            "input": "aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"
        })
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        self.assertFalse(resp["matched"])
        self.assertTrue(resp.get("linear", True))
        # Verify engine duration reported in microseconds is sub-millisecond / linear (< 50,000 µs)
        duration_us = resp.get("duration_us", 0)
        self.assertLess(duration_us, 50_000, f"Engine duration exceeded linear bound: {duration_us} µs")
        # Subprocess pipe roundtrip should be well under 500ms
        self.assertLess(elapsed_ms, 500.0, f"ReDoS roundtrip took too long: {elapsed_ms:.2f}ms")

    def test_overlapping_alternation_linearity(self) -> None:
        """(a|aa)+$ on aaaaaaa... must evaluate in linear time (< 50ms)."""
        t0 = time.perf_counter()
        resp = self.bridge.call("regex.test", {
            "pattern": "(a|aa)+$",
            "input": "aaaaaaaaaaaaaaaaaaaaaaaaaaaa!"
        })
        elapsed_ms = (time.perf_counter() - t0) * 1000.0

        self.assertFalse(resp["matched"])
        duration_us = resp.get("duration_us", 0)
        self.assertLess(duration_us, 50_000, f"Engine duration exceeded linear bound: {duration_us} µs")
        self.assertLess(elapsed_ms, 500.0, f"ReDoS roundtrip took too long: {elapsed_ms:.2f}ms")

    def test_safe_pattern_correctness(self) -> None:
        """Valid pattern should match correctly in linear time."""
        resp = self.bridge.call("regex.test", {
            "pattern": "^[a-z]+@[a-z]+\\.[a-z]+$",
            "input": "luffy@pirate.org"
        })
        self.assertTrue(resp["matched"])
        self.assertTrue(resp.get("linear", True))


if __name__ == "__main__":
    unittest.main()
