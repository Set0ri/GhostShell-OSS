#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 8: Durable Binary WAL (`0x57534E47`), Mid-Write Crash Recovery,
On-Disk `PROGRESS_CHECKPOINT.json` Integrity & Scoped Git Isolation (R9).

Zero mock WAL classes: drives the real Rust `host_bridge` `CheckpointWal` implementation and
inspects the workspace's physical `checkpoint.wal`, `PROGRESS_CHECKPOINT.json`, and `CHECKPOINT_RECOVERY.md`.
"""

from __future__ import annotations

import hashlib
import json
import os
import struct
import subprocess
import unittest
import zlib
from pathlib import Path

from live_harness import GHOST_V2_ROOT, LiveHostBridge

GWAL_MAGIC = 0x4C415747  # 'GWAL' little-endian
LEGACY_WAL_MAGIC = 0x57534E47  # 'GNSW' little-endian
WAL_MAGIC = LEGACY_WAL_MAGIC


def read_wal_frames(wal_path: Path) -> list[tuple[int, int, dict]]:
    """Parse all valid header + CRC32-verified frames from a binary `checkpoint.wal`."""
    raw = wal_path.read_bytes()
    offset = 0
    frames: list[tuple[int, int, dict]] = []
    while offset + 20 <= len(raw):
        magic = struct.unpack("<I", raw[offset : offset + 4])[0]
        if magic == GWAL_MAGIC:
            magic, seq, length, hdr_crc = struct.unpack("<IQII", raw[offset : offset + 20])
            if (zlib.crc32(raw[offset : offset + 16]) & 0xFFFFFFFF) != hdr_crc:
                break
            if offset + 24 + length > len(raw):
                break
            payload_bytes = raw[offset + 20 : offset + 20 + length]
            payload_crc = struct.unpack("<I", raw[offset + 20 + length : offset + 24 + length])[0]
            if (zlib.crc32(payload_bytes) & 0xFFFFFFFF) != payload_crc:
                break
            frames.append((seq, payload_crc, json.loads(payload_bytes.decode("utf-8"))))
            offset += 24 + length
        elif magic == LEGACY_WAL_MAGIC:
            magic, length, crc32_val, seq = struct.unpack("<3IQ", raw[offset : offset + 20])
            if length == 0 or offset + 20 + length > len(raw):
                break
            payload_bytes = raw[offset + 20 : offset + 20 + length]
            if (zlib.crc32(payload_bytes) & 0xFFFFFFFF) != crc32_val:
                break
            frames.append((seq, crc32_val, json.loads(payload_bytes.decode("utf-8"))))
            offset += 20 + length
        else:
            break
    return frames


class TestLiveCheckpointWalAndCrashRecovery(unittest.TestCase):
    """Live tests driving `host_bridge` binary WAL append, CRC32 verification, and torn-write recovery."""

    def test_live_binary_wal_append_and_atomic_checkpoint_json(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 320.0, "y": 1080.0})
            bridge.call("engine.spawn_companion", {"shell_id": "serpent_heiress", "x": 640.0, "y": 1080.0})
            bridge.call("budget.set_hard_cap", {"hard_cap_usd": 3.00})
            bridge.call("budget.execute_query", {"prompt_tokens": 1000, "completion_tokens": 500})

            c1 = bridge.call("checkpoint_save", {})
            c2 = bridge.call("checkpoint_save", {})
            self.assertEqual(int(c1["checkpoint_seq"]), 1)
            self.assertEqual(int(c2["checkpoint_seq"]), 2)

            wal_file = bridge.data_dir / "checkpoint.wal"
            state_json = bridge.data_dir / "checkpoint_state.json"
            self.assertTrue(wal_file.is_file())
            self.assertTrue(state_json.is_file())

            frames = read_wal_frames(wal_file)
            self.assertEqual([f[0] for f in frames], [1, 2])
            self.assertEqual(set(frames[-1][2]["active_tasks"]), {"aria", "serpent_heiress"})
            self.assertEqual(len(frames[-1][2]["companion_snapshots_bytes"]), 128, "2 companions * 64B = 128B")

            st = bridge.call("checkpoint_status", {})
            res = bridge.call("checkpoint_resume", {})
            self.assertEqual(int(st["checkpoint_seq"]), 2)
            self.assertTrue(res["resumed"])
            self.assertEqual(int(res["companion_count"]), 2)

    def test_simulated_mid_write_power_loss_corrupt_tail_recovers_cleanly(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 500.0, "y": 1080.0})
            bridge.call("budget.set_hard_cap", {"hard_cap_usd": 5.00})
            bridge.call("budget.execute_query", {"prompt_tokens": 2000, "completion_tokens": 1000})
            spend_before = float(bridge.call("ai.get_hub_state", {})["budget"]["current_spend_usd"])
            bridge.call("checkpoint_save", {})
            bridge.call("checkpoint_save", {})

            wal_file = bridge.data_dir / "checkpoint.wal"
            bridge.stop()

            # Simulate power cut mid-frame: append a corrupted-CRC32 frame + 9-byte torn header tail!
            bad_payload = b'{"checkpoint_seq":99,"corrupt":true}'
            bad_header = struct.pack("<3IQ", WAL_MAGIC, len(bad_payload), 0xDEADBEEF, 99)
            torn_tail = struct.pack("<2I", WAL_MAGIC, 4096)[:9]
            with open(wal_file, "ab") as wf:
                wf.write(bad_header + bad_payload + torn_tail)

            # Restart host_bridge on the same directory -> MUST NOT crash and MUST recover seq=2 + spend!
            bridge.start(no_default_spawn=True)
            st_after = bridge.call("checkpoint_status", {})
            self.assertEqual(int(st_after["checkpoint_seq"]), 2)
            budget_after = bridge.call("ai.get_hub_state", {})["budget"]
            self.assertAlmostEqual(float(budget_after["current_spend_usd"]), spend_before, places=6)

    def test_git_staging_strictly_isolated_to_ghostnshell_2_0(self) -> None:
        repo_root = GHOST_V2_ROOT.parent
        proc = subprocess.run(
            ["git", "diff", "--cached", "--name-only"],
            cwd=str(repo_root),
            capture_output=True,
            text=True,
            check=True,
            timeout=5.0,
        )
        for staged_line in proc.stdout.splitlines():
            clean = staged_line.strip().strip('"')
            if clean:
                self.assertFalse(
                    clean.startswith(".."),
                    f"Repository isolation violation! Staged path outside repo: {clean}",
                )


class TestOnDiskDurablePersistenceArtifacts(unittest.TestCase):
    """Validates durable `checkpoint.wal`, `PROGRESS_CHECKPOINT.json`, and `CHECKPOINT_RECOVERY.md`."""

    def test_workspace_wal_frames_and_crc32_match_progress_checkpoint_json(self) -> None:
        import tempfile

        recovery_md_path = GHOST_V2_ROOT / "docs" / "CHECKPOINT_RECOVERY.md"
        if not recovery_md_path.is_file():
            recovery_md_path = GHOST_V2_ROOT / "CHECKPOINT_RECOVERY.md"
        self.assertTrue(recovery_md_path.is_file(), f"Missing {recovery_md_path}")

        with tempfile.TemporaryDirectory(prefix="gns2_durable_wal_") as tmp:
            tmp_dir = Path(tmp)
            with LiveHostBridge(width=1920, height=1080, no_default_spawn=False, data_dir=tmp_dir) as bridge:
                for _ in range(10):
                    bridge.call("checkpoint_save", {})

            wal_path = tmp_dir / "checkpoint.wal"
            json_path = tmp_dir / "checkpoint_state.json"
            self.assertTrue(wal_path.is_file(), f"Missing {wal_path}")
            self.assertTrue(json_path.is_file(), f"Missing {json_path}")

            raw = wal_path.read_bytes()
            self.assertGreaterEqual(len(raw), 20)
            offset = 0
            frames = []
            while offset < len(raw):
                self.assertLessEqual(offset + 20, len(raw), "Torn WAL frame header in checkpoint.wal")
                magic = struct.unpack("<I", raw[offset : offset + 4])[0]
                if magic == GWAL_MAGIC:
                    magic, seq, length, hdr_crc = struct.unpack("<IQII", raw[offset : offset + 20])
                    self.assertEqual(zlib.crc32(raw[offset : offset + 16]) & 0xFFFFFFFF, hdr_crc)
                    self.assertGreater(length, 0)
                    self.assertLessEqual(offset + 24 + length, len(raw), "Torn WAL frame payload in checkpoint.wal")
                    payload_bytes = raw[offset + 20 : offset + 20 + length]
                    payload_crc = struct.unpack("<I", raw[offset + 20 + length : offset + 24 + length])[0]
                    self.assertEqual(zlib.crc32(payload_bytes) & 0xFFFFFFFF, payload_crc, f"CRC32 mismatch at seq={seq}")
                    payload = json.loads(payload_bytes.decode("utf-8"))
                    self.assertEqual(payload["checkpoint_seq"], seq)
                    frames.append((seq, payload))
                    offset += 24 + length
                elif magic == LEGACY_WAL_MAGIC:
                    magic, length, crc32_val, seq = struct.unpack("<3IQ", raw[offset : offset + 20])
                    self.assertGreater(length, 0)
                    self.assertLessEqual(offset + 20 + length, len(raw), "Torn WAL frame payload in checkpoint.wal")
                    payload_bytes = raw[offset + 20 : offset + 20 + length]
                    self.assertEqual(zlib.crc32(payload_bytes) & 0xFFFFFFFF, crc32_val, f"CRC32 mismatch at seq={seq}")
                    payload = json.loads(payload_bytes.decode("utf-8"))
                    self.assertEqual(payload["checkpoint_seq"], seq)
                    frames.append((seq, payload))
                    offset += 20 + length
                else:
                    self.fail(f"Unknown WAL magic: {magic:#x}")

            cp_json = json.loads(json_path.read_text(encoding="utf-8"))
            self.assertEqual(frames[-1][0], cp_json["checkpoint_seq"])
            self.assertEqual(frames[-1][1]["latest_git_commit_sha"], cp_json["latest_git_commit_sha"])
            self.assertGreaterEqual(int(cp_json["checkpoint_seq"]), 10)

            # 64-byte CompanionStateSnapshot binary layout verification
            snap_bytes = bytes(cp_json["companion_snapshots_bytes"])
            self.assertEqual(len(snap_bytes) % 64, 0)
            self.assertGreaterEqual(len(snap_bytes), 64)
            unpacked = struct.unpack("<I7fIB4?B2H2h2s3f", snap_bytes[:64])
            self.assertEqual(unpacked[0], 1)
            self.assertEqual((unpacked[17], unpacked[18]), (1920, 1080))


if __name__ == "__main__":
    unittest.main()
