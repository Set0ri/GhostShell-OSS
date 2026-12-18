#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 3: Onboarding Setup, AI Model Hub & Two-Phase Atomic Hard Budget.

Exercises the real compiled Rust `host_bridge` binary inside isolated temporary directories.
"""

from __future__ import annotations

import hashlib
import unittest
from pathlib import Path

from live_harness import LiveHostBridge


class TestLiveOnboardingAiHubAndBudget(unittest.TestCase):
    """Live integration tests for Gemma Q4_K_M onboarding, 4-provider AI Hub, and Hard USD Spend Cap."""

    def test_onboarding_unchecked_default_disk_boundaries_and_skip(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            state = bridge.call("onboarding.get_state", {})
            self.assertFalse(state["download_gemma_checked"], "Gemma download MUST be unchecked by default")
            self.assertEqual(state["quantization"], "Q4_K_M")
            self.assertGreater(int(state["available_bytes"]), 0, "Real OS disk probe must return > 0 bytes")
            req_bytes = int(state["required_bytes"])
            self.assertGreater(req_bytes, 1_400_000_000)

            low_disk = bridge.call("onboarding.get_state", {"available_disk_bytes": req_bytes - 1})
            self.assertFalse(low_disk["has_sufficient_space"])
            self.assertFalse(low_disk["download_gemma_checked"])

            exact_disk = bridge.call("onboarding.get_state", {"available_disk_bytes": req_bytes})
            self.assertTrue(exact_disk["has_sufficient_space"])

            skipped = bridge.call("onboarding.update", {"action": "skip"})
            self.assertTrue(skipped["onboarding_completed"])

            bridge.restart(no_default_spawn=True)
            after_restart = bridge.call("onboarding.get_state", {})
            self.assertTrue(after_restart["onboarding_completed"], "Onboarding completion must persist across restart")

    def test_gemma_streaming_download_sha256_verification_cancel_and_remove(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            sample_weights = b"GGUF_GEMMA_2_2B_IT_Q4_K_M_STREAM_TEST_" * 256
            expected_sha = hashlib.sha256(sample_weights).hexdigest()
            src_path = bridge.data_dir / "source_gemma.gguf"
            src_path.write_bytes(sample_weights)

            # 1. Mismatched SHA-256 must NOT mark Ready
            bad_dl = bridge.call(
                "onboarding.update",
                {
                    "action": "start_download",
                    "source_file": str(src_path),
                    "expected_sha256": "0" * 64,
                },
            )
            self.assertNotEqual(str(bad_dl["gemma_status"]), "Ready")

            # 2. Valid streaming copy + SHA-256 verification succeeds -> Ready
            good_dl = bridge.call(
                "onboarding.update",
                {
                    "action": "start_download",
                    "source_file": str(src_path),
                    "expected_sha256": expected_sha,
                },
            )
            self.assertEqual(str(good_dl["gemma_status"]), "Ready")
            self.assertTrue(good_dl["weights_path"])
            self.assertTrue(Path(str(good_dl["weights_path"])).is_file())

            # 3. Cancel & remove clean up local weights and reset checkbox
            bridge.call("onboarding.update", {"action": "cancel_download"})
            removed = bridge.call("onboarding.update", {"action": "remove"})
            self.assertFalse(removed["state"]["download_gemma_checked"])
            self.assertEqual(removed["gemma_status"], "NotInstalled")

    def test_ai_hub_four_providers_key_masking_model_picker_and_persistence(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            keys = {
                "gemini": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                "claude": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                "openrouter": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
                "chatgpt": "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
            }
            for provider, secret in keys.items():
                res = bridge.call("ai.set_key", {"provider": provider, "key": secret})
                self.assertTrue(res["success"])
                masked = str(res["masked_key"])
                self.assertNotEqual(masked, secret, f"{provider} key must be masked")
                self.assertNotIn("LiveTest", masked)
                self.assertGreaterEqual(len(res["models"]), 1, f"{provider} must return discovered/fallback models")

                chosen_model = res["models"][0]["id"] if isinstance(res["models"][0], dict) else str(res["models"][0])
                sel = bridge.call("ai.select_model", {"provider": provider, "model": chosen_model})
                self.assertTrue(sel["success"])
                self.assertEqual(sel["model"], chosen_model)

            agy = bridge.call("ai.set_key", {"provider": "antigravity", "enabled": True, "autonomous_opt_in": True})
            self.assertTrue(agy["antigravity_enabled"])
            self.assertTrue(agy["autonomous_opt_in"])

            # Persist across process restart
            bridge.restart(no_default_spawn=True)
            hub = bridge.call("ai.get_hub_state", {})
            by_prov = {p["provider"]: p for p in hub["providers"]}
            self.assertEqual(set(by_prov.keys()), {"gemini", "claude", "openrouter", "chatgpt"})
            for prov, secret in keys.items():
                self.assertTrue(by_prov[prov]["has_key"], f"{prov} key missing after restart")
                self.assertNotEqual(by_prov[prov]["masked_key"], secret)
                self.assertTrue(by_prov[prov]["selected_model"])

            # Removing key with empty string clears provider credentials
            rm = bridge.call("ai.set_key", {"provider": "claude", "key": "   "})
            self.assertTrue(rm["removed"])
            hub_after = bridge.call("ai.get_hub_state", {})
            claude_state = next(p for p in hub_after["providers"] if p["provider"] == "claude")
            self.assertFalse(claude_state["has_key"])

            # Invalid provider rejected with -32602
            bad_prov = bridge.call_raw("ai.set_key", {"provider": "unknown_cloud_xyz", "key": "abc12345"})
            self.assertEqual(bad_prov["error"]["code"], -32602)

    def test_two_phase_atomic_hard_usd_cap_reservation_settlement_refund_and_fallback(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            # Reject negative cap with -32602
            neg_cap = bridge.call_raw("budget.set_hard_cap", {"hard_cap_usd": -0.01})
            self.assertEqual(neg_cap["error"]["code"], -32602)

            cap_res = bridge.call("budget.set_hard_cap", {"hard_cap_usd": 0.05})
            self.assertAlmostEqual(float(cap_res["hard_cap_usd"]), 0.05, places=6)

            # 1. Under cap: reserves C_max, settles actual measured token cost, never exceeds C_max
            q1 = bridge.call(
                "budget.execute_query",
                {
                    "provider": "gemini",
                    "model": "gemini-2.5-flash",
                    "prompt": "Explain spring physics concisely.",
                    "input_tokens": 400,
                    "output_tokens": 200,
                },
            )
            self.assertTrue(q1["used_paid_api"])
            self.assertGreater(float(q1["reserved_cmax_usd"]), 0.0)
            self.assertGreater(float(q1["measured_usd"]), 0.0)
            self.assertLessEqual(float(q1["measured_usd"]), float(q1["reserved_cmax_usd"]) + 1e-9)
            self.assertAlmostEqual(float(q1["current_spend_usd"]), float(q1["measured_usd"]), places=7)

            usage = bridge.call("budget.query_provider_usage", {"provider": "gemini"})
            self.assertEqual(usage["provider"], "gemini")
            self.assertAlmostEqual(float(usage["local_ledger_spend_usd"]), float(q1["current_spend_usd"]), places=6)

            # 2. Upstream HTTP failure with unaccepted key atomically refunds C_max escrow without charging user
            spend_before = float(q1["current_spend_usd"])
            bridge.call("ai.set_key", {"provider": "gemini", "key": "opaque-live-credential-fixture-9f8e7d6c5b4a3210"})
            q_http_err = bridge.call(
                "budget.execute_query",
                {"provider": "gemini", "model": "gemini-2.5-flash", "prompt": "Test upstream refund"},
            )
            self.assertFalse(q_http_err["used_paid_api"])
            self.assertAlmostEqual(float(q_http_err["current_spend_usd"]), spend_before, places=8)
            bridge.call("ai.set_key", {"provider": "gemini", "key": ""})

            # 3. Enforce hard cap = $0.00 -> automatic zero-cost local fallback with zero spend increase
            bridge.call("budget.set_hard_cap", {"hard_cap_usd": 0.0})
            q_fallback = bridge.call(
                "budget.execute_query",
                {
                    "provider": "gemini",
                    "model": "gemini-2.5-pro",
                    "prompt": "Attempt paid call above cap.",
                    "input_tokens": 50_000,
                    "output_tokens": 10_000,
                },
            )
            self.assertFalse(q_fallback["used_paid_api"], "Hard cap breach MUST fall back to zero-cost local tier")
            self.assertAlmostEqual(float(q_fallback["current_spend_usd"]), spend_before, places=8)
            self.assertGreaterEqual(int(q_fallback["fallback_invocations"]), 1)


if __name__ == "__main__":
    unittest.main()
