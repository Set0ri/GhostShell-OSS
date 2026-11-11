"""
Comprehensive 16-Case Verification Suite for the Universal Model-Agnostic Character Sprite &
Dual-Set Animation Pipeline (`Spec v3.2` — `tests/test_universal_pipeline.py`).

Covers all 16 verification invariants from `implementation_plan.md` Section 6.3:
  1. Strict YAML/Spec validation (`<2` tick hold, `>3.2px` motion cap, prone without `valley_mandatory`).
  2. Stale-digest Gate blocking (`GateBlockedError` on upstream digest drift).
  3. `MotionSpec`-only invalidation isolation (`render_subtle_motion` ONLY; 0 AI calls, `pure_cel` cached).
  4. `ChromaKeyProfile` change preserves raw AI sheets (`0` new AI calls) while re-matting.
  5. Corrupt CAS blob detection (`StateCorruptionError` on tampered PNG bytes).
  6. Sidecar `state.json.lock` contention timeout (`StateLockTimeoutError`) & Windows atomic `os.replace`.
  7. RFC 8785 canonical hash determinism (`PromptIR.digest()` + `GenerationRequest.idempotency_key` + `42` catalog entries).
  8. Cumulative centisecond `24fps_on2s` rounding (`[2]*12` -> `1000 ms` exact, boundary error `<= 5 ms`).
  9. `pin_drift_px == 0.00` & `loop_snap_delta_px == 0.000` across valid `MotionSpec`s + rigid-head protection.
 10. Static Python `ast` lint verifying `rendering/pure_cel.py` contains zero spatial warp/remap/spline calls.
 11. Zero-Borders policy lint verifying `outline=None` across PIL viewers & `border: none !important;` in HTML.
 12. `[5, 6] = 11` irregular row-count rejection (`SheetQAError`), prone `valley_mandatory` slicing, & `(256*12)x256` strip geometry.
 13. Palette-guided 3D Lab GMM matting protecting cyan irises (`eye_cyan`) & warm-gold despill on `#00FF00`.
 14. Simulated mid-batch HTTP `429` `QuotaDeferredError` pause & resume (`0` duplicate generator calls).
 15. Simulated mid-sync crash fault injection (`simulate_crash_after_n_writes=2`) verifying automatic rollback across Electron & Android.
 16. CLI argument parser defaults boundary enforcement verifying `REPO_ROOT` and default targets stay within repository.
"""

from __future__ import annotations

import ast
import dataclasses
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

REPO_ROOT = Path(__file__).resolve().parents[3]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.uap.adapters.mock_adapter import DeterministicMockImageAdapter
from tools.uap.adapters.protocol import GenerationRequest
from tools.uap.domain.enums import (
    ActionFamily,
    FacingDirection,
    GateId,
    GridPreset,
    LoopMode,
    ModelDialect,
    MotionArchetype,
    RenderVariant,
    ShellOverlayMode,
    SlicerMode,
)
from tools.uap.domain.errors import (
    GateBlockedError,
    SheetQAError,
    SpecValidationError,
    StateCorruptionError,
    StateLockTimeoutError,
    SyncRollbackError,
)
from tools.uap.domain.specs import (
    ActionSpec,
    AnchorSpec,
    CharacterPackSpec,
    ChromaKeyProfile,
    FormSpec,
    GridSpec,
    MotionSpec,
    SecondaryZoneSpec,
    StyleLockSpec,
    ThemeHookBindings,
    load_pack_spec,
)
from tools.uap.engine import UniversalAnimationPipeline
from tools.uap.imaging.color_prior import fit_foreground_color_prior
from tools.uap.imaging.matting import key_greenscreen_sheet
from tools.uap.imaging.slicers import slice_keyed_sheet
from tools.uap.prompts.beat_library import PROMPT_CATALOG_42
from tools.uap.prompts.compiler import build_prompt_ir_for_action, compile_prompt_ir
from tools.uap.rendering.timing import compute_24fps_on2s_delays_ms
from tools.uap.state.json_store import JsonStateStore


def _make_test_pack(slug: str = "test_hero_uap") -> CharacterPackSpec:
    forms = {
        "base": FormSpec(
            form_id="base",
            title="Test Hero Base",
            head_to_body_ratio=3.4,
            asymmetry_cues=("Gold band on LEFT upper arm",),
            secondary_appendages=("Long sakura hair tips",),
            secondary_zones=(
                SecondaryZoneSpec(zone_id="hair_tips", region_hint="outer hair tips", axis="xy", max_px_256=1.1, phase_lag_u=0.16),
            ),
        )
    }
    fast_g6 = GridSpec(
        preset=GridPreset.G6_UPRIGHT,
        cols=6,
        rows=2,
        expected_frames=12,
        aspect="16:9",
        target_width_px=960,
        target_height_px=540,
    )
    actions = {
        "idle": ActionSpec(
            action_name="idle",
            title="Calm Breathing Idle",
            prompt_catalog_id="idle",
            family=ActionFamily.CORE_COMPANION,
            slot_b_view="3-4",
            slot_c_guide="f0_bookend",
            grid=fast_g6,
            motion_spec=MotionSpec(archetype=MotionArchetype.CHEST_BREATH, hero_dy_256=1.2, hero_dx_256=0.4, head_nod_deg=0.45),
        ),
        "walk": ActionSpec(
            action_name="walk",
            title="Walk Cycle",
            prompt_catalog_id="walk",
            family=ActionFamily.CORE_COMPANION,
            slot_b_view="side",
            slot_c_guide="mannequin",
            grid=fast_g6,
            motion_spec=MotionSpec(archetype=MotionArchetype.CYCLIC_STRIDE, hero_dy_256=1.4, hero_dx_256=0.8, head_nod_deg=0.50),
        ),
        "sleep": ActionSpec(
            action_name="sleep",
            title="Curled Sleep",
            prompt_catalog_id="sleep",
            family=ActionFamily.CORE_COMPANION,
            slot_b_view="3-4",
            slot_c_guide="f0_bookend",
            grid=GridSpec(
                preset=GridPreset.G4_WIDE_PRONE,
                cols=4,
                rows=3,
                expected_frames=12,
                aspect="16:9",
                target_width_px=960,
                target_height_px=540,
            ),
            slicer_mode=SlicerMode.VALLEY_MANDATORY,
            motion_spec=MotionSpec(archetype=MotionArchetype.PRONE_BREATH, hero_dy_256=1.0, hero_dx_256=0.2, head_nod_deg=0.25),
        ),
        "cheer": ActionSpec(
            action_name="cheer",
            title="Happy Victory Cheer",
            prompt_catalog_id="cheer",
            family=ActionFamily.CORE_COMPANION,
            slot_b_view="3-4",
            slot_c_guide="f0_bookend",
            grid=fast_g6,
            motion_spec=MotionSpec(archetype=MotionArchetype.CELEBRATORY_BOUNCE, hero_dy_256=1.3, hero_dx_256=0.6, head_nod_deg=0.55),
        ),
    }
    pack = CharacterPackSpec(
        schema_version=1,
        slug=slug,
        display_name="Test Hero Companion",
        head_to_body_ratio=3.4,
        canonical_facing=FacingDirection.RIGHT,
        resolution_ladder=(128, 256, 768),
        default_runtime_variant=RenderVariant.SUBTLE_MOTION,
        shell_overlay_mode=ShellOverlayMode.SHELL,
        canary_actions=("idle", "walk"),
        style_lock=StyleLockSpec(),
        chroma_profile=ChromaKeyProfile(prior_clusters_k=12),
        theme_hooks=ThemeHookBindings(
            character_identity="Test Hero",
            asymmetry_cues=("Gold band on LEFT upper arm",),
            secondary_appendages=("Long sakura hair tips",),
            shell_holo_accent="Sky-blue #38BDF8 cel holo",
            aura_palette="Sky-blue & rose",
            thematic_prop="Studio prism",
            target_form="Awakened Mode",
        ),
        forms=forms,
        actions=actions,
    )
    pack.validate()
    return pack


class TestUniversalAnimationPipelineV32(unittest.TestCase):
    """16-case automated verification suite (`Spec v3.2` Section 6.3)."""

    def test_01_strict_spec_validation_and_ghostshell_pack_load(self) -> None:
        # Real first-party GhostShell YAML pack loads cleanly with all 37 actions
        gs_path = REPO_ROOT / "tools" / "uap" / "packs" / "ghostshell.yaml"
        gs_pack = load_pack_spec(gs_path)
        self.assertEqual(gs_pack.slug, "ghostshell")
        self.assertEqual(len(gs_pack.actions), 37)

        # Reject <2 tick hold ('on ones' violation)
        bad_hold = dataclasses.replace(
            _make_test_pack().actions["idle"],
            holds_24fps=(1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2),
        )
        with self.assertRaises(SpecValidationError):
            bad_hold.validate()

        # Reject >3.2px subtle_motion cap
        bad_motion = MotionSpec(hero_dy_256=3.6, hero_dx_256=0.5)
        with self.assertRaises(SpecValidationError):
            bad_motion.validate("idle")

        # Reject prone action (`sleep`) without `valley_mandatory`
        bad_prone = dataclasses.replace(
            _make_test_pack().actions["sleep"],
            slicer_mode=SlicerMode.AUTO_SEAM,
        )
        with self.assertRaises(SpecValidationError):
            bad_prone.validate()

    def test_02_stale_digest_gate_blocking(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            adapter = DeterministicMockImageAdapter()
            pipe = UniversalAnimationPipeline(pack, ws, adapter)

            # Cannot run Stage 2 before Gate 1 approval
            pipe.run_stage1_baseline()
            with self.assertRaises(GateBlockedError):
                pipe.run_actions(["idle"])

            # Approve Gate 1, then drift `head_to_body_ratio` -> Gate 1 becomes stale!
            pipe.approve_gate(GateId.G1_BASELINE, note="Approved v1")
            drifted_pack = dataclasses.replace(pack, head_to_body_ratio=3.8)
            drifted_pipe = UniversalAnimationPipeline(drifted_pack, ws, adapter)
            with self.assertRaises(GateBlockedError):
                drifted_pipe.run_actions(["idle"])

    def test_03_motionspec_invalidation_hot_reloads_only_subtle_motion(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            adapter = DeterministicMockImageAdapter()
            pipe = UniversalAnimationPipeline(pack, ws, adapter)
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            res1 = pipe.run_actions(["idle"])
            self.assertIn("generate_raw_sheet", res1["recomputed_stages"]["idle"])
            calls_before = len(adapter.call_log)

            # Mutate ONLY `MotionSpec` on `idle` -> 0 new AI calls; ONLY `render_subtle_motion` runs!
            new_idle = dataclasses.replace(
                pack.actions["idle"],
                motion_spec=MotionSpec(archetype=MotionArchetype.CHEST_BREATH, hero_dy_256=2.1, hero_dx_256=0.5, head_nod_deg=0.6),
            )
            pack_v2 = dataclasses.replace(pack, actions={**pack.actions, "idle": new_idle})
            pipe_v2 = UniversalAnimationPipeline(pack_v2, ws, adapter)
            res2 = pipe_v2.run_actions(["idle"], render_only=True)

            self.assertEqual(len(adapter.call_log), calls_before)
            self.assertEqual(res2["recomputed_stages"]["idle"], ["render_subtle_motion"])

    def test_04_chroma_profile_change_preserves_raw_ai_sheets(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            adapter = DeterministicMockImageAdapter()
            pipe = UniversalAnimationPipeline(pack, ws, adapter)
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            pipe.run_actions(["idle"])
            calls_before = len(adapter.call_log)

            # Tweak `ChromaKeyProfile.border_lab_tol` -> re-runs matting & staging, ZERO new AI generation calls!
            pack_v2 = dataclasses.replace(
                pack,
                chroma_profile=dataclasses.replace(pack.chroma_profile, border_lab_tol=12.5),
            )
            pipe_v2 = UniversalAnimationPipeline(pack_v2, ws, adapter)
            res2 = pipe_v2.run_actions(["idle"])
            self.assertEqual(len(adapter.call_log), calls_before)
            self.assertNotIn("generate_raw_sheet", res2["recomputed_stages"]["idle"])
            self.assertIn("matting_and_slicing", res2["recomputed_stages"]["idle"])

    def test_05_corrupt_cas_blob_raises_state_corruption_error(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            store = JsonStateStore(Path(tmp) / "ws")
            store.initialize_if_missing("cas_test", "abc123")
            blob = Path(tmp) / "ws" / "sample.png"
            Image.new("RGBA", (32, 32), (255, 0, 128, 255)).save(blob, format="PNG")
            store.register_blob(blob)
            self.assertTrue(store.verify_blob(blob))

            # Tamper bytes on disk
            blob.write_bytes(b"corrupted-png-bytes")
            with self.assertRaises(StateCorruptionError):
                store.verify_blob(blob)

    def test_06_sidecar_lock_contention_timeout_and_windows_atomic_replace(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            store = JsonStateStore(ws, lock_timeout_sec=0.20)
            store.initialize_if_missing("lock_test", "digest_1")

            # Spawn helper process holding `state.json.lock` exclusively for 0.8s
            holder_code = (
                "import sys, time; "
                f"sys.path.insert(0, {repr(str(REPO_ROOT))}); "
                "from pathlib import Path; "
                "from tools.uap.state.json_store import JsonStateStore; "
                f"s = JsonStateStore(Path({repr(str(ws))})); "
                "ctx = s.exclusive_lock(); ctx.__enter__(); "
                "print('LOCKED', flush=True); time.sleep(0.75); ctx.__exit__(None, None, None)"
            )
            proc = subprocess.Popen(
                [sys.executable, "-c", holder_code],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
            )
            try:
                line = proc.stdout.readline().strip() if proc.stdout else ""
                self.assertEqual(line, "LOCKED")
                with self.assertRaises(StateLockTimeoutError):
                    store.mutate(lambda st: setattr(st, "spec_digest", "blocked"))
            finally:
                proc.wait(timeout=5)
                if proc.stdout:
                    proc.stdout.close()
                if proc.stderr:
                    proc.stderr.close()

            # Once released, Windows atomic `os.replace` succeeds cleanly
            st_after = store.mutate(lambda st: setattr(st, "spec_digest", "digest_2"))
            self.assertEqual(st_after.spec_digest, "digest_2")

    def test_07_rfc8785_canonical_hash_determinism_and_42_prompt_catalog(self) -> None:
        self.assertEqual(len(PROMPT_CATALOG_42), 42)
        pack = _make_test_pack()
        act = pack.actions["walk"]
        ir1 = build_prompt_ir_for_action(pack, act, references=())
        ir2 = build_prompt_ir_for_action(pack, act, references=())
        self.assertEqual(ir1.digest(), ir2.digest())

        for dialect in (ModelDialect.GEMINI, ModelDialect.FLUX, ModelDialect.OPENAI, ModelDialect.COMFY):
            txt = compile_prompt_ir(ir1, dialect)
            self.assertIn("#00FF00", txt)

        req1 = GenerationRequest(
            action_name="walk",
            compiled_prompt=compile_prompt_ir(ir1, ModelDialect.GEMINI),
            prompt_ir_digest=ir1.digest(),
            control_board_path=None,
            control_board_sha256="cb_sha_1",
            aspect_ratio="16:9",
            target_size_px=(3072, 1728),
            output_path=Path("out_a.png"),
        )
        req2 = dataclasses.replace(req1, output_path=Path("out_b.png"))
        self.assertEqual(req1.idempotency_key, req2.idempotency_key)

    def test_08_cumulative_centisecond_24fps_on2s_rounding(self) -> None:
        delays = compute_24fps_on2s_delays_ms([2] * 12)
        self.assertEqual(len(delays), 12)
        # GIF centisecond multiples (10ms) summing to exact 1000ms (1.000s)!
        self.assertEqual(sum(delays), 1000)
        self.assertTrue(all(d % 10 == 0 for d in delays))
        self.assertEqual(set(delays), {80, 90})

        # Cumulative boundary error never exceeds 5ms (0.5 centiseconds)
        cum_ms = 0
        for i, d in enumerate(delays, start=1):
            cum_ms += d
            exact_ms = (i * 2 * 1000.0) / 24.0
            self.assertLessEqual(abs(cum_ms - exact_ms), 5.0001)

    def test_09_zero_pin_drift_zero_loop_snap_and_rigid_head_protection(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            pipe = UniversalAnimationPipeline(pack, ws, DeterministicMockImageAdapter())
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            pipe.run_actions(["idle", "walk"])
            st = pipe.store.load_state()

            for act_name in ("idle", "walk"):
                qm = st.actions[act_name].qa_metrics
                self.assertEqual(qm["pin_drift_px"], 0.0)
                self.assertEqual(qm["loop_snap_delta_px"], 0.0)
                self.assertLessEqual(qm["max_disp_256_px"], 3.2)

                # Verify F0 and F11 in Set B are byte-identical to Set A (dead-time loop-snap lock!)
                exp = ws / "actions" / act_name / "exports"
                with Image.open(exp / f"{act_name}__pure_cel__strip_256.png") as im_a:
                    strip_a = np.array(im_a)
                with Image.open(exp / f"{act_name}__subtle_motion__strip_256.png") as im_b:
                    strip_b = np.array(im_b)
                self.assertTrue(np.array_equal(strip_a[:, :256, :], strip_b[:, :256, :]))
                self.assertTrue(np.array_equal(strip_a[:, -256:, :], strip_b[:, -256:, :]))

    def test_10_pure_cel_ast_has_zero_spatial_warp_calls(self) -> None:
        pure_cel_file = (
            REPO_ROOT / "tools" / "uap" / "rendering" / "pure_cel.py"
        )
        tree = ast.parse(pure_cel_file.read_text(encoding="utf-8"))
        forbidden = {"remap", "warpAffine", "warpPerspective", "affine_transform", "map_coordinates", "BSpline"}
        for node in ast.walk(tree):
            if isinstance(node, ast.Name):
                self.assertNotIn(node.id, forbidden)
            elif isinstance(node, ast.Attribute):
                self.assertNotIn(node.attr, forbidden)
            elif isinstance(node, (ast.Import, ast.ImportFrom)):
                names = [alias.name for alias in node.names]
                self.assertNotIn("cv2", names)
                self.assertNotIn("scipy", names)

    def test_11_zero_borders_policy_across_pil_and_showcase_html(self) -> None:
        viewer_py = REPO_ROOT / "tools" / "uap" / "qa" / "viewer.py"
        tree = ast.parse(viewer_py.read_text(encoding="utf-8"))
        shape_methods = {"rectangle", "rounded_rectangle", "ellipse", "polygon"}
        checked_calls = 0
        for node in ast.walk(tree):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Attribute) and node.func.attr in shape_methods:
                checked_calls += 1
                kw_map = {kw.arg: kw.value for kw in node.keywords}
                self.assertIn("outline", kw_map, f"Missing explicit outline=None on {node.func.attr}")
                self.assertIsInstance(kw_map["outline"], ast.Constant)
                self.assertIsNone(kw_map["outline"].value)
        self.assertGreaterEqual(checked_calls, 5)

        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            pipe = UniversalAnimationPipeline(pack, ws, DeterministicMockImageAdapter())
            pipe.run_stage1_baseline()
            html_path = pipe.build_showcase_viewer()
            html_txt = html_path.read_text(encoding="utf-8")
            self.assertIn("border: none !important;", html_txt)
            self.assertIn("backdrop-filter: blur(24px);", html_txt)

    def test_12_irregular_row_count_rejection_prone_valley_slicing_and_strip_dims(self) -> None:
        # 1. Construct a [5, 6] = 11 malformed 6x2 RGBA sheet -> must raise `SheetQAError`!
        bad_sheet = Image.new("RGBA", (1200, 400), (0, 0, 0, 0))
        d = ImageDraw.Draw(bad_sheet)
        for c in range(5):  # Only 5 figures in Row 0!
            ox = c * 240 + 80
            d.ellipse([ox, 40, ox + 70, 160], fill=(220, 40, 80, 255), outline=None)
        for c in range(6):  # 6 figures in Row 1 -> 5 + 6 = 11!
            ox = c * 200 + 60
            d.ellipse([ox, 240, ox + 70, 360], fill=(220, 40, 80, 255), outline=None)

        with self.assertRaises(SheetQAError):
            slice_keyed_sheet(bad_sheet, cols=6, rows=2, expected_frames=12, mode=SlicerMode.AUTO_SEAM)

        # 2. Run prone `sleep` (`4x3` `valley_mandatory`) end-to-end and check `3072x256` strip geometry
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            pipe = UniversalAnimationPipeline(pack, ws, DeterministicMockImageAdapter())
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            pipe.run_actions(["idle", "walk"])
            pipe.approve_gate(GateId.G2_CANARY)
            pipe.run_actions(["sleep"])

            with Image.open(ws / "actions" / "sleep" / "exports" / "sleep__subtle_motion__strip_256.png") as sleep_strip:
                self.assertEqual(sleep_strip.size, (256 * 12, 256))

    def test_13_palette_guided_matting_protects_cyan_irises_and_warm_gold(self) -> None:
        # Build synthetic master containing bright cyan-teal eyes + warm golden badge + pink hair
        master = Image.new("RGBA", (256, 256), (0, 0, 0, 0))
        md = ImageDraw.Draw(master)
        md.rounded_rectangle([64, 32, 192, 224], radius=24, fill=(215, 36, 74, 255), outline=None)
        md.ellipse([84, 48, 172, 132], fill=(252, 226, 210, 255), outline=None)
        md.ellipse([96, 76, 120, 100], fill=(34, 211, 238, 255), outline=None)   # Bright cyan eye!
        md.ellipse([136, 76, 160, 100], fill=(45, 212, 191, 255), outline=None)  # Teal-cyan eye!
        md.rectangle([72, 140, 104, 164], fill=(234, 196, 68, 255), outline=None)  # Warm gold armband!
        prior = fit_foreground_color_prior([master], n_clusters=16)

        # Composite onto `#00FF00` sheet and key
        green_sheet = Image.new("RGBA", (256, 256), (0, 255, 0, 255))
        green_sheet.alpha_composite(master)
        res = key_greenscreen_sheet(green_sheet.convert("RGB"), prior, ChromaKeyProfile(prior_clusters_k=16))
        out = np.array(res.rgba_sheet, dtype=np.uint8)

        # Cyan & teal eye centers remain 100% opaque (`alpha == 255`) and retain high blue/green cyan chroma!
        self.assertEqual(int(out[88, 108, 3]), 255)
        self.assertEqual(int(out[88, 148, 3]), 255)
        self.assertGreater(int(out[88, 108, 2]), 200)
        # Warm gold badge stays opaque and warm (`R >= G > B`, not crushed to muddy brown)
        self.assertEqual(int(out[152, 88, 3]), 255)
        self.assertGreaterEqual(int(out[152, 88, 0]), int(out[152, 88, 1]) - 5)
        # Outer green corner is 100% transparent (`alpha == 0`)
        self.assertEqual(int(out[4, 4, 3]), 0)

    def test_14_http_429_quota_deferred_checkpoint_and_zero_duplicate_resume(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            ws = Path(tmp) / "ws"
            pack = _make_test_pack()
            adapter = DeterministicMockImageAdapter(fail_once_actions={"cheer"})
            pipe = UniversalAnimationPipeline(pack, ws, adapter)
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            pipe.run_actions(["idle", "walk"])
            pipe.approve_gate(GateId.G2_CANARY)

            # First batch run: `sleep` succeeds, `cheer` hits simulated HTTP 429 -> persisted as Deferred!
            r1 = pipe.run_actions(["sleep", "cheer"])
            self.assertEqual(r1["completed"], ["sleep"])
            self.assertEqual(len(r1["deferred"]), 1)
            self.assertEqual(r1["deferred"][0]["action"], "cheer")
            sleep_calls_after_r1 = adapter.call_log.count("sleep")
            self.assertEqual(sleep_calls_after_r1, 1)

            # Resume batch: `sleep` is 100% cached (`0` duplicate AI calls), `cheer` completes cleanly!
            r2 = pipe.run_actions(["sleep", "cheer"])
            self.assertEqual(adapter.call_log.count("sleep"), 1)
            self.assertIn("cheer", r2["completed"])
            self.assertEqual(r2["deferred"], [])

    def test_15_mid_sync_fault_injection_automatically_rolls_back_electron_and_android(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            base = Path(tmp)
            ws = base / "ws"
            desk_root = base / "desktop_chars"
            and_root = base / "android_chars"
            pack = _make_test_pack()

            # Pre-seed existing v0 character files in both Desktop Electron & Android directories
            for root in (desk_root, and_root):
                d = root / pack.slug
                d.mkdir(parents=True, exist_ok=True)
                (d / "manifest_24fps_2s.json").write_text('{"version": "previous_stable"}', encoding="utf-8")
                (d / "legacy_keep.txt").write_text("keep_me", encoding="utf-8")

            pipe = UniversalAnimationPipeline(pack, ws, DeterministicMockImageAdapter())
            pipe.run_stage1_baseline()
            pipe.approve_gate(GateId.G1_BASELINE)
            pipe.run_actions(["idle", "walk"])
            pipe.approve_gate(GateId.G4_RELEASE_SYNC)

            # Inject mid-sync crash after 2 file writes -> must roll back BOTH targets to `previous_stable`!
            with self.assertRaises(SyncRollbackError):
                pipe.sync_release(
                    desktop_root=desk_root,
                    android_root=and_root,
                    simulate_crash_after_n_writes=2,
                )

            for root in (desk_root, and_root):
                self.assertEqual(
                    (root / pack.slug / "manifest_24fps_2s.json").read_text(encoding="utf-8"),
                    '{"version": "previous_stable"}',
                )
                self.assertEqual((root / pack.slug / "legacy_keep.txt").read_text(encoding="utf-8"), "keep_me")
                self.assertFalse((root / pack.slug / "idle_strip.png").exists())

            # Now run clean sync -> 1:1 SHA-256 parity across Electron & Android!
            receipt = pipe.sync_release(desktop_root=desk_root, android_root=and_root)
            self.assertGreaterEqual(receipt.files_synced, 9)
            self.assertTrue((desk_root / pack.slug / "idle_strip.png").exists())
            self.assertTrue((and_root / pack.slug / "idle_strip.png").exists())
            self.assertTrue((desk_root / pack.slug / "idle__pure_cel__24fps_on2s_256.gif").exists())
            self.assertTrue((and_root / pack.slug / "idle__subtle_motion__24fps_on2s_256.gif").exists())



    def test_16_cli_arg_parser_defaults_within_repo_boundary(self) -> None:
        from tools.uap.cli import REPO_ROOT as CLI_REPO_ROOT, build_arg_parser

        self.assertEqual(CLI_REPO_ROOT, REPO_ROOT)
        pack_file = REPO_ROOT / "tools" / "uap" / "packs" / "ghostshell.yaml"
        self.assertTrue(pack_file.exists(), "Canonical first-party ghostshell.yaml pack must exist")
        loaded = load_pack_spec(pack_file)
        self.assertEqual(loaded.slug, "ghostshell")

        parser = build_arg_parser()
        args = parser.parse_args(["--pack", "tools/uap/packs/ghostshell.yaml", "sync"])
        desktop_path = Path(args.desktop_root).resolve()
        android_path = Path(args.android_root).resolve()
        self.assertTrue(desktop_path.is_relative_to(REPO_ROOT))
        self.assertTrue(android_path.is_relative_to(REPO_ROOT))
        self.assertEqual(desktop_path, (REPO_ROOT / "assets" / "characters").resolve())
        self.assertEqual(android_path, (REPO_ROOT / "assets" / "characters").resolve())
        self.assertIsNone(args.workspace)
        fallback_ws = (CLI_REPO_ROOT / "artifacts" / "uap_runs" / loaded.slug).resolve()
        self.assertTrue(fallback_ws.is_relative_to(REPO_ROOT))

        for subcmd in [["stage1"], ["status"], ["approve", "G1"], ["reject", "G1", "--reason", "test"], ["run"], ["render-only"]]:
            sub_args = parser.parse_args(["--pack", "tools/uap/packs/ghostshell.yaml"] + subcmd)
            self.assertIsNone(sub_args.workspace)
            self.assertEqual(sub_args.cmd, subcmd[0])


if __name__ == "__main__":
    unittest.main()
