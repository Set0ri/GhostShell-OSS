#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 4: Swarm Behaviors, 48/160/320/640px Foveated Awareness,
Female Draco & Harry Duels/Romance, Straw Hats, Contested Scuffles, Macros & Custom Rules.

Drives the real compiled Rust `host_bridge` simulation engine (zero mock classes).
"""

from __future__ import annotations

import time
import unittest

from live_harness import LiveHostBridge


class TestLiveSwarmBehaviorSimulation(unittest.TestCase):
    """Live swarm physics, foveated perception, subset interactions, and rule persistence."""

    def test_foveated_awareness_48_160_320_640px_tiers_and_item_exclusion(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            gy = 1000.0
            root_id = bridge.call("engine.spawn_companion", {"shell_id": "antigravity", "x": 200.0, "y": gy})["companion_id"]
            c_contact = bridge.call("engine.spawn_companion", {"shell_id": "aria", "x": 240.0, "y": gy})["companion_id"]  # 40px <= 48
            c_near_lo = bridge.call("engine.spawn_companion", {"shell_id": "kaori", "x": 310.0, "y": gy})["companion_id"]  # 110px <= 160
            c_near_hi = bridge.call("engine.spawn_companion", {"shell_id": "elemental_champion", "x": 350.0, "y": gy})["companion_id"]  # 150px <= 160
            c_social = bridge.call("engine.spawn_companion", {"shell_id": "loose_cannon", "x": 450.0, "y": gy})["companion_id"]  # 250px <= 320
            c_periph = bridge.call("engine.spawn_companion", {"shell_id": "chronobreak_scout", "x": 760.0, "y": gy})["companion_id"]  # 560px <= 640
            c_beyond = bridge.call("engine.spawn_companion", {"shell_id": "impact_brawler", "x": 920.0, "y": gy})["companion_id"]  # 720px > 640

            # Drop an item right at 220px (20px away) — items MUST NOT pollute companion foveated_neighbors!
            item_res = bridge.call("engine.spawn_item", {"item_type": "meat", "x": 220.0, "y": gy})
            self.assertGreaterEqual(int(item_res["item_id"]), 1)

            tick = bridge.call("engine.tick", {"dt_seconds": 0.001})
            root_snap = next(c for c in tick["companions"] if c["id"] == root_id)
            fov = root_snap["foveated_neighbors"]

            self.assertEqual([n["id"] for n in fov["contact"]], [c_contact])
            self.assertEqual([n["id"] for n in fov["near"]], [c_near_lo, c_near_hi], "Near tier must be sorted nearest-first")
            self.assertEqual([n["id"] for n in fov["social"]], [c_social])
            self.assertEqual([n["id"] for n in fov["peripheral"]], [c_periph])

            all_neighbor_ids = {n["id"] for tier_list in fov.values() for n in tier_list}
            self.assertNotIn(c_beyond, all_neighbor_ids, "Companion > 640px must be excluded")
            self.assertNotIn(item_res["item_id"], all_neighbor_ids - {root_id, c_contact, c_near_lo, c_near_hi, c_social, c_periph})

    def test_eight_shimeji_archetypes_present_in_live_catalog_and_sim(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            shells = bridge.call("catalog.list_shells", {})["shells"]
            archetypes = {str(s["default_archetype"]) for s in shells}
            expected_8 = {
                "COSMIC_FLOAT",
                "CHIBI_CELEBRATOR",
                "METHODICAL_NAVIGATOR",
                "TIMID_CURIOUS",
                "ALOOF_CONFIDENT",
                "DYNAMIC_RUSHER",
                "HYPERACTIVE",
                "STOIC_WANDERER",
            }
            self.assertEqual(archetypes, expected_8)

    def test_female_draco_and_harry_spells_and_all_eight_couple_stages(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            canonical_spells = (
                "expelliarmus",
                "stupefy",
                "firebolt_flight",
                "hedwig_post",
                "treacle_tart",
                "golden_snitch",
                "expecto_patronum",
            )
            for idx, spell in enumerate(canonical_spells):
                variant_arg, expected_shell = ("female", "serpent_duelist") if idx % 2 == 0 else ("heiress", "serpent_heiress")
                res = bridge.call("swarm.trigger_duel", {"action": spell, "draco_variant": variant_arg})
                self.assertTrue(res["success"])
                self.assertEqual(res["draco_variant"], expected_shell)
                self.assertTrue(res["duel"]["partner_action"])
                self.assertTrue(res["duel"]["partner_dialogue"])

            bad_spell = bridge.call_raw("swarm.trigger_duel", {"action": "avada_nonexistent"})
            self.assertEqual(bad_spell["error"]["code"], -32602)

            seen_stages = []
            for _ in range(8):
                st = bridge.call("swarm.advance_couple_stage", {"draco_variant": "female"})
                seen_stages.append(int(st["stage_index"]))
                self.assertTrue(str(st["stage_name"]).strip())
            self.assertEqual(len(set(seen_stages)), 8, f"Expected 8 distinct couple stages, got {seen_stages}")

    def test_luffy_pairs_straw_hat_formations_and_bump_spring_recoil(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            expected = {
                "triple_blade_wanderer": ("Zoro", "Captain"),
                "weather_navigator": ("Nami", "island"),
                "flame_chef": ("Sanji", "feast"),
            }
            captain = None
            for partner, (name, reply) in expected.items():
                pair = bridge.call("swarm.spawn_luffy_pair", {"partner_id": partner, "luffy_variant": "elastic_captain"})
                self.assertTrue(pair["success"])
                self.assertEqual(pair["partner_shell"], partner)
                self.assertIn(name, pair["luffy_dialogue"])
                self.assertIn(reply, pair["partner_dialogue"])
                captain = captain or pair["luffy_id"]
                self.assertEqual(pair["luffy_id"], captain)
                self.assertNotEqual(captain, pair["partner_id"])

            bad_partner = bridge.call_raw("swarm.spawn_luffy_pair", {"partner_id": "nonexistent_pirate"})
            self.assertEqual(bad_partner["error"]["code"], -32602)

            bump = bridge.call("swarm.trigger_bump", {"shell_a": "elastic_captain", "shell_b": "triple_blade_wanderer"})
            self.assertTrue(bump["bumped"])
            self.assertLess(float(bump["post_vx_a"]), 0.0)
            self.assertGreater(float(bump["post_vx_b"]), 0.0)

            for layout in ("Line", "Circle", "ApexVee"):
                crew = bridge.call("swarm.spawn_straw_hats", {"layout": layout})
                self.assertEqual(crew["count"], 10)
                crew_ids = {slot["companion_id"] for slot in crew["slots"]}
                self.assertEqual(
                    crew_ids,
                    {"luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook", "jinbe"},
                )

    def test_contested_foraging_scuffle_leaderboard_and_loser_recovery(self) -> None:
        with LiveHostBridge(width=1920, height=1080, no_default_spawn=True) as bridge:
            gy = 1016.0
            c1 = bridge.call("engine.spawn_companion", {"shell_id": "elastic_captain", "x": 495.0, "y": gy})["companion_id"]
            c2 = bridge.call("engine.spawn_companion", {"shell_id": "triple_blade_wanderer", "x": 505.0, "y": gy})["companion_id"]
            bridge.call("engine.spawn_item", {"item_type": "meat", "x": 500.0, "y": gy})

            for _ in range(90):
                bridge.call("engine.tick", {"dt_seconds": 1.0 / 30.0})

            sw = bridge.call("swarm.get_state", {})
            board = sw["scuffle_leaderboard"]
            total_wins = sum(int(v.get("wins", 0)) for v in board.values())
            total_losses = sum(int(v.get("losses", 0)) for v in board.values())
            self.assertGreaterEqual(total_wins, 1, f"Expected contested item winner in {board}")
            self.assertGreaterEqual(total_losses, 1, f"Expected contested item loser in {board}")

            # Tick past stun/recovery window -> both companions remain valid & finite
            for _ in range(60):
                tick = bridge.call("engine.tick", {"dt_seconds": 1.0 / 30.0})
            ids_alive = {c["id"] for c in tick["companions"]}
            self.assertIn(c1, ids_alive)
            self.assertIn(c2, ids_alive)

    def test_redos_safe_macros_scoped_names_personality_and_custom_rules_persist(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as bridge:
            m1 = bridge.call(
                "swarm.substitute_macro",
                {"template": "{{char}} waves at {{user}} beside {{target}}!", "char": "Draco", "user": "Alex", "target": "Harry"},
            )
            self.assertEqual(m1["rendered"], "Draco waves at Alex beside Harry!")

            # Adversarial pathological template completes in < 50ms (O(N) non-backtracking)
            huge_tpl = ("{{" * 4000) + "{{char}}" + ("}}" * 4000)
            t0 = time.perf_counter()
            m_huge = bridge.call("swarm.substitute_macro", {"template": huge_tpl, "char": "Aria"})
            self.assertLess((time.perf_counter() - t0) * 1000.0, 50.0)
            self.assertIn("Aria", m_huge["rendered"])

            # Scoped (ai_id, human_user_id) names + personality prompt + custom rules across single/subset/all
            bridge.call("swarm.set_character_name", {"ai_id": "serpent_heiress", "human_user_id": "alex", "nickname": "Lady Emerald"})
            bridge.call("swarm.set_character_name", {"ai_id": "serpent_heiress", "human_user_id": "scarlet_p", "nickname": "Rival Heiress"})
            bridge.call(
                "swarm.set_personality",
                {"shell_id": "serpent_heiress", "personality_prompt": "Aristocratic astral strategist.", "quote": "Silver precision."},
            )
            for scope_cfg in (
                {"id": "r_single", "name": "Single Wave", "scope": "single", "target_id": "aria", "trigger_tier": "Near", "play_action": "wave", "speak_text": "Hi!"},
                {"id": "r_subset", "name": "Duo Spark", "scope": "subset", "subset_ids": ["scarlet_duelist", "serpent_heiress"], "trigger_tier": "Contact", "play_action": "duel", "speak_text": "En garde!"},
                {"id": "r_all", "name": "Global Greet", "scope": "all", "trigger_tier": "Social", "play_action": "idle", "speak_text": "Hello neighbor!"},
            ):
                bridge.call("swarm.add_custom_rule", scope_cfg)

            # Restart host_bridge and verify 100% disk persistence
            bridge.restart(no_default_spawn=True)
            n_alex = bridge.call("swarm.get_character_name", {"ai_id": "serpent_heiress", "human_user_id": "alex"})
            n_harry = bridge.call("swarm.get_character_name", {"ai_id": "serpent_heiress", "human_user_id": "scarlet_p"})
            self.assertEqual(n_alex["nickname"], "Lady Emerald")
            self.assertEqual(n_harry["nickname"], "Rival Heiress")
            self.assertEqual(n_alex["personality_prompt"], "Aristocratic astral strategist.")
            self.assertEqual(n_alex["quote"], "Silver precision.")

            sw_after = bridge.call("swarm.get_state", {})
            rule_ids = {r["id"] for r in sw_after["custom_rules"]}
            self.assertTrue({"r_single", "r_subset", "r_all"}.issubset(rule_ids))


if __name__ == "__main__":
    unittest.main()
