#!/usr/bin/env python3
"""
GhostNShell 2.0 — Live E2E Suite 2: 47-Companion Catalog, Search, 4-Way Sort & Composable Store.

Exercises the real compiled Rust `host_bridge` binary and `CatalogAssetResolver` (zero mock classes).
"""

from __future__ import annotations

import re
import unittest
from typing import Dict, List

from live_harness import GHOST_V2_ROOT, LiveHostBridge
from ghostnshell_pipeline import CANONICAL_47_SHELL_IDS, CatalogAssetResolver

ISO_DATE_RE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
HEX_COLOR_RE = re.compile(r"^#[0-9A-Fa-f]{6}$")


class TestLiveCatalogAndStore(unittest.TestCase):
    """Live integration tests for the 47-shell catalog, dual-dir assets, search/sort, and 4-tab Store."""

    @classmethod
    def setUpClass(cls) -> None:
        cls.bridge = LiveHostBridge(no_default_spawn=True)

    @classmethod
    def tearDownClass(cls) -> None:
        cls.bridge.close()

    def test_all_47_canonical_shells_metadata_and_female_draco_lore(self) -> None:
        res = self.bridge.call("catalog.list_shells", {"sort_field": "Name", "sort_order": "Ascending"})
        self.assertEqual(res["total_catalog_count"], 50)
        self.assertEqual(res["matched_count"], 50)
        shells: List[Dict[str, object]] = res["shells"]
        self.assertEqual(len(shells), 50)

        live_ids = sorted(str(s["id"]) for s in shells)
        self.assertEqual(tuple(live_ids), CANONICAL_47_SHELL_IDS)

        by_id = {str(s["id"]): s for s in shells}
        for must_have in (
            "antigravity",
            "cyber_ta",
            "starlight_witch",
            "cosmic_singularity",
            "custom_holo_core",
            "serpent_duelist",
            "serpent_heiress",
            "scarlet_duelist",
            "elastic_captain",
            "rubber_pirate",
            "sun_liberator",
            "plugsuit_pilot_zero",
            "moon_guardian",
            "vocal_cyber_idol",
            "automata_blade",
        ):
            self.assertIn(must_have, by_id)

        for sid, s in by_id.items():
            self.assertRegex(str(s["date"]), ISO_DATE_RE, f"Invalid date on {sid}")
            self.assertIsInstance(s["download_count"], int)
            self.assertGreaterEqual(int(s["download_count"]), 0)
            theme = s["theme"]
            self.assertIsInstance(theme, dict)
            self.assertTrue(str(theme["name"]).strip())
            self.assertRegex(str(theme["bg_color"]), HEX_COLOR_RE, f"Invalid bg_color on {sid}")
            self.assertRegex(str(theme["accent_color"]), HEX_COLOR_RE, f"Invalid accent_color on {sid}")
            self.assertTrue(str(s.get("personality_prompt", "")).strip(), f"Empty personality_prompt on {sid}")
            self.assertTrue(str(s.get("quote", "")).strip(), f"Empty quote on {sid}")

        for serpent_id in ("serpent_duelist", "serpent_heiress"):
            d = by_id[serpent_id]
            self.assertIn("Serpent", str(d["name"]))
            lore_blob = f"{d['name']} {d.get('bio', '')} {d.get('personality_prompt', '')}".lower()
            self.assertTrue("sorceress" in lore_blob or "heiress" in lore_blob)

    def test_dual_directory_asset_resolution_for_all_47_shells(self) -> None:
        resolver = CatalogAssetResolver()
        verify = resolver.verify_all_47_present()
        self.assertEqual(verify["total"], 50)
        self.assertEqual(verify["resolved_count"], 50)
        self.assertTrue(verify["all_present"], f"Missing shell assets: {verify['missing']}")

        resolved = resolver.resolve_all_47()
        self.assertEqual(len(resolved), 50)
        self.assertEqual(resolved["starlight_witch"].presentation_mode, "cel_24fps")
        self.assertEqual(resolved["cosmic_singularity"].presentation_mode, "vector_rig")
        self.assertEqual(resolved["custom_holo_core"].presentation_mode, "vector_rig")
        self.assertEqual(resolved["elastic_captain"].presentation_mode, "cel_24fps")
        self.assertEqual(resolved["sun_liberator"].presentation_mode, "cel_24fps")
        self.assertEqual(resolved["plugsuit_pilot_zero"].presentation_mode, "cel_24fps")

        for check_id in (
            "aria",
            "starlight_witch",
            "serpent_heiress",
            "elastic_captain",
            "sun_liberator",
            "plugsuit_pilot_zero",
            "cosmic_singularity",
        ):
            rpc_asset = self.bridge.call("catalog.resolve_asset", {"shell_id": check_id})
            self.assertTrue(rpc_asset["exists"], f"catalog.resolve_asset failed for {check_id}: {rpc_asset}")
            self.assertIn(f"/assets/characters/{check_id}/", str(rpc_asset["http_asset_url"]))

        missing_param = self.bridge.call_raw("catalog.resolve_asset", {})
        self.assertEqual(missing_param["error"]["code"], -32602)

    def test_four_way_sorting_ascending_and_descending(self) -> None:
        dl_desc = self.bridge.call("catalog.list_shells", {"sort_field": "DownloadCount", "sort_order": "Descending"})["shells"]
        dl_asc = self.bridge.call("catalog.list_shells", {"sort_field": "DownloadCount", "sort_order": "Ascending"})["shells"]
        counts_desc = [int(s["download_count"]) for s in dl_desc]
        counts_asc = [int(s["download_count"]) for s in dl_asc]
        self.assertEqual(counts_desc, sorted(counts_desc, reverse=True))
        self.assertEqual(counts_asc, sorted(counts_asc))

        dt_desc = self.bridge.call("catalog.list_shells", {"sort_field": "Date", "sort_order": "Descending"})["shells"]
        dt_asc = self.bridge.call("catalog.list_shells", {"sort_field": "Date", "sort_order": "Ascending"})["shells"]
        dates_desc = [str(s["date"]) for s in dt_desc]
        dates_asc = [str(s["date"]) for s in dt_asc]
        self.assertEqual(dates_desc, sorted(dates_desc, reverse=True))
        self.assertEqual(dates_asc, sorted(dates_asc))

        nm_asc = self.bridge.call("catalog.list_shells", {"sort_field": "Name", "sort_order": "Ascending"})["shells"]
        nm_desc = self.bridge.call("catalog.list_shells", {"sort_field": "Name", "sort_order": "Descending"})["shells"]
        names_asc = [str(s["name"]).lower() for s in nm_asc]
        names_desc = [str(s["name"]).lower() for s in nm_desc]
        self.assertEqual(names_asc, sorted(names_asc))
        self.assertEqual(names_desc, sorted(names_desc, reverse=True))

        th_asc = self.bridge.call("catalog.list_shells", {"sort_field": "Theme", "sort_order": "Ascending"})["shells"]
        themes_asc = [str(s["theme"]["name"]).lower() for s in th_asc]
        self.assertEqual(themes_asc, sorted(themes_asc))

    def test_search_queries_edge_cases_and_combined_sort(self) -> None:
        ag_res = self.bridge.call(
            "catalog.list_shells",
            {"query": "  ANTIGRAVITY  ", "sort_field": "Name", "sort_order": "Ascending"},
        )
        self.assertEqual(ag_res["total_catalog_count"], 50)
        matched_ids = {s["id"] for s in ag_res["shells"]}
        self.assertIn("antigravity", matched_ids)

        heiress_res = self.bridge.call("catalog.list_shells", {"query": "serpent"})
        heiress_ids = {s["id"] for s in heiress_res["shells"]}
        self.assertTrue({"serpent_duelist", "serpent_heiress"}.issubset(heiress_ids))

        empty_match = self.bridge.call("catalog.list_shells", {"query": "__nonexistent_quantum_shell_xyz__"})
        self.assertEqual(empty_match["matched_count"], 0)
        self.assertEqual(empty_match["shells"], [])
        self.assertEqual(empty_match["total_catalog_count"], 50)

        punct_match = self.bridge.call("catalog.list_shells", {"query": ".*+?^${}()|[]\\"})
        self.assertEqual(punct_match["matched_count"], 0)

    def test_composable_store_all_four_tabs_error_guards_and_restart_persistence(self) -> None:
        with LiveHostBridge(no_default_spawn=True) as isolated:
            store = isolated.call("catalog.get_store", {})
            self.assertGreaterEqual(len(store["generic_actions"]), 3)
            self.assertGreaterEqual(len(store["recipes"]), 3)
            self.assertGreaterEqual(len(store["behavior_packs"]), 2)
            self.assertGreaterEqual(len(store["character_cards"]), 2)

            action_ids = {a.get("action_id") or a.get("id") for a in store["generic_actions"]}
            self.assertIn("eat_popcorn", action_ids)
            popcorn_dir = GHOST_V2_ROOT.parent / "assets" / "recipes" / "eat_popcorn"
            self.assertTrue((popcorn_dir / "eat_popcorn.gif").is_file())
            self.assertTrue((popcorn_dir / "eat_popcorn_strip.png").is_file())

            r_act = isolated.call("catalog.apply_generic_action", {"shell_id": "aria", "action_id": "eat_popcorn"})
            self.assertTrue(r_act["success"])
            self.assertIn("eat_popcorn", r_act["shell"]["actions"])

            r_rec = isolated.call("catalog.apply_shell_recipe", {"shell_id": "aria", "recipe_id": "cinema_night_bundle"})
            self.assertTrue(r_rec["success"])
            self.assertIn("cinema_night_bundle", r_rec["shell"]["installed_recipes"])

            r_pack = isolated.call("catalog.apply_behavior_pack", {"shell_id": "aria", "pack_id": "zen_study_companion"})
            self.assertTrue(r_pack["success"])

            r_card = isolated.call("catalog.apply_character_card", {"shell_id": "starlight_witch", "card_id": "starlight_witch_bible"})
            self.assertTrue(r_card["success"])
            expected_quote = r_card["card"]["canonical_quote"]
            self.assertEqual(r_card["shell"]["quote"], expected_quote)

            # Error path validation (-32602 Invalid params)
            for method, bad_params in (
                ("catalog.apply_generic_action", {"shell_id": "aria", "action_id": "missing_action"}),
                ("catalog.apply_generic_action", {"shell_id": "missing_shell", "action_id": "eat_popcorn"}),
                ("catalog.apply_shell_recipe", {"shell_id": "aria", "recipe_id": "missing_recipe"}),
                ("catalog.apply_behavior_pack", {"shell_id": "aria", "pack_id": "missing_pack"}),
                ("catalog.apply_character_card", {"shell_id": "starlight_witch", "card_id": "missing_card"}),
            ):
                err_resp = isolated.call_raw(method, bad_params)
                self.assertEqual(err_resp["error"]["code"], -32602, f"Expected -32602 on {method}({bad_params})")

            # Restart host_bridge on the same data_dir and verify Store compositions persisted to disk
            isolated.restart(no_default_spawn=True)
            reloaded = isolated.call("catalog.list_shells", {"query": "aria"})["shells"]
            aria = next(s for s in reloaded if s["id"] == "aria")
            self.assertIn("cinema_night_bundle", aria["installed_recipes"])
            self.assertIn("eat_popcorn", aria["actions"])

            reloaded_witch = next(
                s for s in isolated.call("catalog.list_shells", {"query": "starlight_witch"})["shells"] if s["id"] == "starlight_witch"
            )
            self.assertEqual(reloaded_witch["quote"], expected_quote)


if __name__ == "__main__":
    unittest.main()
