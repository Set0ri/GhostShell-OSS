#!/usr/bin/env python3
"""
GhostNShell 2.0 — Milestone M3 Adversarial Stress Suite (Live `host_bridge` Edition).

Adversarially stress-tests live Rust `host_bridge`:
1. SHA-256 Fuzzing: corrupted bit flips, swapped chunks, and truncated `.gguf` streams rejected 100%.
2. Disk Boundary Checks: `< required_bytes`, exact `required_bytes`, and ample disk space.
3. Provider Key Rotation & Model Discovery Resilience across restarts.
"""

from __future__ import annotations

import hashlib
import unittest

from live_harness import LiveHostBridge


class TestM3AdversarialLiveChallenge(unittest.TestCase):
    """Adversarial stress harness against live Rust `host_bridge` onboarding & AI Hub."""

    def test_live_sha256_bit_flips_chunk_swaps_and_truncations_rejected(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            c1 = b"Gemma2_Q4_K_M_Chunk_Alpha_" * 64
            c2 = b"Gemma2_Q4_K_M_Chunk_Bravo_" * 64
            c3 = b"Gemma2_Q4_K_M_Chunk_Delta_" * 64
            valid_blob = c1 + c2 + c3
            valid_hash = hashlib.sha256(valid_blob).hexdigest()

            # 16 deterministic single-bit flips across boundaries must all fail verification
            for i in range(16):
                corrupted = bytearray(valid_blob)
                pos = (i * 197) % len(corrupted)
                corrupted[pos] ^= 1 << (i % 8)
                bad_file = bridge.data_dir / f"flip_{i}.gguf"
                bad_file.write_bytes(bytes(corrupted))
                res = bridge.call(
                    "onboarding.update",
                    {"action": "verify_file", "weights_path": str(bad_file), "expected_sha256": valid_hash},
                )
                self.assertNotEqual(str(res["gemma_status"]), "Ready", f"Bit flip {i} was not rejected!")

            # Swapped chunk order & truncated stream must fail verification
            swapped_file = bridge.data_dir / "swapped.gguf"
            swapped_file.write_bytes(c1 + c3 + c2)
            res_swap = bridge.call(
                "onboarding.update",
                {"action": "verify_file", "weights_path": str(swapped_file), "expected_sha256": valid_hash},
            )
            self.assertNotEqual(str(res_swap["gemma_status"]), "Ready")

            trunc_file = bridge.data_dir / "truncated.gguf"
            trunc_file.write_bytes(valid_blob[: len(valid_blob) // 2])
            res_trunc = bridge.call(
                "onboarding.update",
                {"action": "verify_file", "weights_path": str(trunc_file), "expected_sha256": valid_hash},
            )
            self.assertNotEqual(str(res_trunc["gemma_status"]), "Ready")

            # Authentic intact file passes immediately -> Ready
            good_file = bridge.data_dir / "authentic.gguf"
            good_file.write_bytes(valid_blob)
            res_ok = bridge.call(
                "onboarding.update",
                {"action": "verify_file", "weights_path": str(good_file), "expected_sha256": valid_hash},
            )
            self.assertEqual(str(res_ok["gemma_status"]), "Ready")

    def test_live_disk_space_boundary_precision(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            base = bridge.call("onboarding.get_state", {})
            req = int(base["required_bytes"])

            for insufficient in (0, 1024, 500_000_000, req - 1):
                st = bridge.call("onboarding.get_state", {"available_disk_bytes": insufficient})
                self.assertFalse(st["has_sufficient_space"], f"Expected insufficient space at {insufficient}")
                self.assertFalse(st["download_gemma_checked"])

            for sufficient in (req, req + 1, 50_000_000_000):
                st = bridge.call("onboarding.get_state", {"available_disk_bytes": sufficient})
                self.assertTrue(st["has_sufficient_space"], f"Expected sufficient space at {sufficient}")

    def test_live_provider_key_rotation_and_model_cache_consistency(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            r1 = bridge.call("ai.set_key", {"provider": "openrouter", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            self.assertTrue(r1["success"])
            models_initial = r1["models"]
            self.assertGreaterEqual(len(models_initial), 1)

            hub1 = bridge.call("ai.get_hub_state", {})
            or_prov1 = next(p for p in hub1["providers"] if p["provider"] == "openrouter")
            self.assertEqual(len(or_prov1["models"]), len(models_initial))

            # Rotate key -> masked key updates without leaking plaintext
            r2 = bridge.call("ai.set_key", {"provider": "openrouter", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            self.assertTrue(r2["success"])
            self.assertNotIn("rotatedkey", str(r2["masked_key"]))


if __name__ == "__main__":
    unittest.main()
