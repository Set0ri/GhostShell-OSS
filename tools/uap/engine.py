"""
Universal Animation Pipeline Orchestrator (`engine.py` — `Spec v3.2`).

Coordinates the 4-Gate (`G1 -> G2 -> G3 -> G4`) workflow, fine-grained stage cache reuse
(`<3s` `render_only` hot-reload), `QuotaDeferredError` checkpointing, Zero-Borders Studio
Turnkey & Showcase Viewer generation, and journaled flat sync.
"""

from __future__ import annotations

import json
import os
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence, Tuple

from PIL import Image, ImageOps

from .adapters.protocol import GenerationRequest, ImageGeneratorAdapter
from .domain.enums import FacingDirection, GateId, RenderVariant
from .domain.errors import GateBlockedError, QuotaDeferredError, SpecValidationError
from .domain.ir import canonical_sha256
from .domain.specs import ActionSpec, CharacterPackSpec
from .imaging.color_prior import ForegroundColorPrior, extract_clean_master_rgba, fit_foreground_color_prior
from .imaging.matting import key_greenscreen_sheet
from .imaging.repair import auto_repair_sliced_cells, strip_separator_grid_lines
from .imaging.slicers import slice_keyed_sheet
from .prompts.compiler import build_prompt_ir_for_action, compile_prompt_ir
from .prompts.control_board import build_reference_control_board, build_turnaround_quad
from .qa.gates import evaluate_gate1_readiness, evaluate_gate3_sheet
from .qa.metrics import Gate1BaselineMetrics, compute_gate1_metrics, compute_sheet_qa_metrics
from .qa.viewer import render_action_contact_sheet, render_gate1_turnkey_studio_sheet, render_showcase_viewer_html
from .release.sync import SyncReceipt, sync_character_pack_flat
from .rendering.gif_encoder import encode_variant_deliverables
from .rendering.pure_cel import render_pure_cel_set
from .rendering.staging import StagedSequence768, stage_cells_to_canonical_768
from .rendering.subtle_motion import render_subtle_motion_set
from .rendering.timing import compute_24fps_on2s_delays_ms
from .state.json_store import ActionStageDigests, JsonStateStore, PackRunState, sha256_file


@dataclass(frozen=True)
class Stage1BaselineResult:
    turnkey_sheet_path: Path
    identity_sha256: str
    color_prior_sha256: str
    gate1_digest: str
    metrics: Gate1BaselineMetrics
    sample_control_boards: Dict[str, Path]


class UniversalAnimationPipeline:
    """High-level strongly typed orchestrator for `Spec v3.2`."""

    def __init__(
        self,
        pack: CharacterPackSpec,
        workspace_dir: Path,
        adapter: ImageGeneratorAdapter,
    ) -> None:
        self.pack = pack
        self.workspace_dir = workspace_dir.resolve()
        self.adapter = adapter
        self.store = JsonStateStore(self.workspace_dir)
        self.store.initialize_if_missing(pack.slug, pack.digest())

    @property
    def gate1_dir(self) -> Path:
        return self.workspace_dir / "gate1"

    @property
    def actions_dir(self) -> Path:
        return self.workspace_dir / "actions"

    def compute_current_gate1_digest(self) -> str:
        st = self.store.load_state()
        return canonical_sha256(
            {
                "identity_sha256": st.identity_sha256,
                "color_prior_sha256": st.color_prior_sha256,
                "head_to_body_ratio": self.pack.head_to_body_ratio,
            }
        )

    def compute_current_gate2_digest(self) -> str:
        st = self.store.load_state()
        canary_digests = {
            c: {
                "pure_cel": st.actions.get(c, ActionStageDigests()).pure_cel_digest,
                "subtle_motion": st.actions.get(c, ActionStageDigests()).subtle_motion_digest,
                "qa_passed": st.actions.get(c, ActionStageDigests()).qa_passed,
            }
            for c in self.pack.canary_actions
        }
        return canonical_sha256(
            {
                "gate1_digest": self.compute_current_gate1_digest(),
                "chroma_profile": self.pack.chroma_profile,
                "canary_digests": canary_digests,
            }
        )

    def compute_current_gate4_digest(self) -> str:
        st = self.store.load_state()
        ready = {
            k: {
                "pure": v.pure_cel_digest,
                "subtle": v.subtle_motion_digest,
                "qa": v.qa_passed,
            }
            for k, v in sorted(st.actions.items())
            if v.qa_passed
        }
        return canonical_sha256({"gate1": self.compute_current_gate1_digest(), "ready_actions": ready})

    def run_stage1_baseline(self, *, form_id: str = "base") -> Stage1BaselineResult:
        """
        Stage 1 -> Gate 1 Baseline Synthesis & Turnkey Builder:
        1. Ingests existing Hero/Front/Side/Back masters (or synthesizes missing views via `adapter`).
        2. Extracts unfringed RGBA masters and normalizes `side` to canonical `SCREEN-RIGHT`.
        3. Fits per-form 3D Lab GMM `ForegroundColorPrior` (`K=48`).
        4. Validates Gate-1 quantitative metrics and renders the Zero-Borders Gate-1 Turnkey Sheet
           + pre-built `1024x1024` `#FFFFFF` Reference Control Boards for the canary actions.
        """
        form = self.pack.forms[form_id]
        f_dir = self.gate1_dir / form_id
        f_dir.mkdir(parents=True, exist_ok=True)

        view_specs = [
            ("hero_3q", form.hero_master_path, "hero_3q"),
            ("front", form.front_ref_path, "turnaround_front"),
            ("side", form.side_ref_path, "turnaround_side"),
            ("back", form.back_ref_path, "turnaround_back"),
        ]

        views_rgba: Dict[str, Image.Image] = {}
        view_shas: Dict[str, str] = {}

        for v_key, configured_path, prompt_key in view_specs:
            dst_rgba_path = f_dir / f"{v_key}_rgba.png"
            if configured_path:
                src_p = Path(configured_path)
                if not src_p.exists():
                    raise SpecValidationError(f"Configured {v_key} master path does not exist: {src_p}")
                with Image.open(src_p) as _im_src:
                    raw_im = _im_src.copy()
            else:
                # Generate via adapter using Part 0 bootstrap prompt (`P0.1..P0.4`)
                raw_out = f_dir / f"{v_key}_generated_raw.png"
                boot_act = ActionSpec(
                    action_name=prompt_key,
                    title=prompt_key,
                    prompt_catalog_id=prompt_key,
                )
                ir = build_prompt_ir_for_action(self.pack, boot_act, references=())
                compiled = compile_prompt_ir(ir, self.adapter.capabilities.dialect)
                self.adapter.generate(
                    GenerationRequest(
                        action_name=prompt_key,
                        compiled_prompt=compiled,
                        prompt_ir_digest=ir.digest(),
                        control_board_path=None,
                        control_board_sha256="",
                        aspect_ratio="1:1",
                        target_size_px=(1024, 1024),
                        output_path=raw_out,
                    )
                )
                with Image.open(raw_out) as _im_gen:
                    raw_im = _im_gen.copy()

            clean_rgba = extract_clean_master_rgba(raw_im)
            if v_key == "side" and form.side_ref_faces != self.pack.canonical_facing:
                clean_rgba = ImageOps.mirror(clean_rgba)

            tmp = dst_rgba_path.with_suffix(".png.tmp")
            clean_rgba.save(tmp, format="PNG")
            os.replace(str(tmp), str(dst_rgba_path))
            views_rgba[v_key] = clean_rgba
            view_shas[v_key] = self.store.register_blob(dst_rgba_path)

        # Fit Semantic 3D Lab Gaussian Mixture `ForegroundColorPrior`
        prior = fit_foreground_color_prior(
            list(views_rgba.values()),
            n_clusters=self.pack.chroma_profile.prior_clusters_k,
        )
        prior_path = f_dir / "color_prior_lab_gmm.json"
        prior.save_json(prior_path)
        prior_sha = prior.digest()

        metrics = compute_gate1_metrics(views_rgba, prior.semantic_labels)
        evaluate_gate1_readiness(metrics)

        identity_sha = canonical_sha256(view_shas)
        turnkey_path = f_dir / f"{self.pack.slug}_gate1_turnkey_sheet.png"
        render_gate1_turnkey_studio_sheet(
            display_name=self.pack.display_name,
            slug=self.pack.slug,
            identity_sha256=identity_sha,
            views_rgba=views_rgba,
            prior=prior,
            head_ratio=form.head_to_body_ratio,
            output_path=turnkey_path,
        )
        self.store.register_blob(turnkey_path)

        def _record_g1(st: PackRunState) -> None:
            st.identity_sha256 = identity_sha
            st.color_prior_sha256 = prior_sha

        self.store.mutate(
            _record_g1,
            event_type="stage1_baseline_built",
            event_payload={"form_id": form_id, "identity_sha256": identity_sha, "metrics": metrics.to_dict()},
        )

        # Pre-build sample Control Boards + compiled Spec v3.2 prompts for canary actions so Gate 1 review is 100% turnkey
        sample_boards: Dict[str, Path] = {}
        preview_dir = f_dir / "canary_control_boards"
        for c_name in self.pack.canary_actions:
            act = self.pack.actions[c_name]
            cb = self._prepare_action_control_board(act, views_rgba, view_shas, preview_dir / f"{c_name}_control_board.png")
            ir = build_prompt_ir_for_action(self.pack, act, references=cb.manifest_entries)
            prompt_txt = compile_prompt_ir(ir, self.adapter.capabilities.dialect)
            (preview_dir / f"{c_name}_compiled_prompt.txt").write_text(prompt_txt, encoding="utf-8")
            sample_boards[c_name] = cb.board_path

        return Stage1BaselineResult(
            turnkey_sheet_path=turnkey_path,
            identity_sha256=identity_sha,
            color_prior_sha256=prior_sha,
            gate1_digest=self.compute_current_gate1_digest(),
            metrics=metrics,
            sample_control_boards=sample_boards,
        )

    def approve_gate(self, gate: GateId, *, note: str = "") -> str:
        if gate == GateId.G1_BASELINE:
            digest = self.compute_current_gate1_digest()
        elif gate == GateId.G2_CANARY:
            st = self.store.load_state()
            missing = [c for c in self.pack.canary_actions if not st.actions.get(c, ActionStageDigests()).qa_passed]
            if missing:
                raise GateBlockedError(f"Cannot approve G2 before canary actions pass QA: {missing}")
            digest = self.compute_current_gate2_digest()
        elif gate == GateId.G4_RELEASE_SYNC:
            digest = self.compute_current_gate4_digest()
        else:
            digest = "auto"
        self.store.approve_gate(gate, expected_digest=digest, note=note)
        return digest

    def _load_form_masters_and_prior(self, form_id: str) -> Tuple[Dict[str, Image.Image], Dict[str, str], ForegroundColorPrior]:
        f_dir = self.gate1_dir / form_id
        prior_path = f_dir / "color_prior_lab_gmm.json"
        if not prior_path.exists():
            raise GateBlockedError(f"Stage 1 baseline has not been run for form '{form_id}' ({prior_path} missing).")
        views_rgba: Dict[str, Image.Image] = {}
        view_shas: Dict[str, str] = {}
        for v_key in ("hero_3q", "front", "side", "back"):
            p = f_dir / f"{v_key}_rgba.png"
            view_shas[v_key] = self.store.verify_blob(p)
            with Image.open(p) as _im_v:
                views_rgba[v_key] = _im_v.convert("RGBA")
        prior = ForegroundColorPrior.load_json(prior_path)
        return views_rgba, view_shas, prior

    def _prepare_action_control_board(
        self,
        action: ActionSpec,
        views_rgba: Dict[str, Image.Image],
        view_shas: Dict[str, str],
        out_path: Path,
    ):
        slot_a_im = views_rgba["hero_3q"]
        slot_a_sha = view_shas["hero_3q"]

        if action.slot_b_view == "side":
            slot_b_im = views_rgba["side"]
            slot_b_sha = view_shas["side"]
            slot_b_role = "Approved Canonical 90-deg Screen-Right Side Profile (P0.3)"
        elif action.slot_b_view == "front":
            slot_b_im = views_rgba["front"]
            slot_b_sha = view_shas["front"]
            slot_b_role = "Approved Strict 0-deg Front Orthographic View (P0.2)"
        elif action.slot_b_view == "back":
            slot_b_im = views_rgba["back"]
            slot_b_sha = view_shas["back"]
            slot_b_role = "Approved Strict 180-deg Rear Orthographic View (P0.4)"
        elif action.slot_b_view == "turnaround_quad":
            slot_b_im = build_turnaround_quad(views_rgba["front"], views_rgba["side"], views_rgba["back"])
            slot_b_sha = canonical_sha256([view_shas["front"], view_shas["side"], view_shas["back"]])
            slot_b_role = "2x2 Multi-View Turnaround Quad (TL: Front 0°, TR: Right 90°, BL: Back 180°, BR: Left 270°)"
        elif action.slot_b_view == "target_form" and action.target_form_id and action.target_form_id in self.pack.forms:
            tf_views, tf_shas, _ = self._load_form_masters_and_prior(action.target_form_id)
            slot_b_im = tf_views["hero_3q"]
            slot_b_sha = tf_shas["hero_3q"]
            slot_b_role = f"Approved Target Form Master ({action.target_form_id})"
        else:
            slot_b_im = views_rgba["hero_3q"]
            slot_b_sha = view_shas["hero_3q"]
            slot_b_role = "Approved 3/4 Orthographic Reference (P0.1)"

        return build_reference_control_board(
            slot_a_rgba=slot_a_im,
            slot_a_sha256=slot_a_sha,
            slot_b_rgba_or_rgb=slot_b_im,
            slot_b_role=slot_b_role,
            slot_b_sha256=slot_b_sha,
            action_name=action.action_name,
            slot_c_guide=action.slot_c_guide,
            cols=action.grid.cols,
            rows=action.grid.rows,
            output_path=out_path,
        )

    def run_actions(
        self,
        action_names: Optional[Sequence[str]] = None,
        *,
        render_only: bool = False,
    ) -> Dict[str, Any]:
        """
        Runs Stage 2 (canary) or Stage 3 (batch) actions with Gate enforcement and fine-grained
        stage cache reuse (`<3s` `render_only` hot-reload on `MotionSpec` tweaks).
        """
        self.store.require_gate(GateId.G1_BASELINE, current_digest=self.compute_current_gate1_digest())

        targets = list(action_names) if action_names else list(self.pack.canary_actions)
        non_canary = [a for a in targets if a not in self.pack.canary_actions]
        if non_canary:
            self.store.require_gate(GateId.G2_CANARY, current_digest=self.compute_current_gate2_digest())

        summary: Dict[str, Any] = {"completed": [], "deferred": [], "recomputed_stages": {}}

        for a_name in targets:
            if a_name not in self.pack.actions:
                raise SpecValidationError(f"Unknown action '{a_name}' in pack '{self.pack.slug}'.")
            act = self.pack.actions[a_name]
            form = self.pack.forms[act.form_id]
            views_rgba, view_shas, prior = self._load_form_masters_and_prior(act.form_id)

            a_dir = self.actions_dir / a_name
            a_dir.mkdir(parents=True, exist_ok=True)
            st = self.store.load_state()
            prev = st.actions.get(a_name, ActionStageDigests())
            stages_run: List[str] = []

            # 1. Control Board + PromptIR + Raw Sheet Acquisition
            cb = self._prepare_action_control_board(act, views_rgba, view_shas, a_dir / "control_board.png")
            ir = build_prompt_ir_for_action(self.pack, act, references=cb.manifest_entries)
            compiled_prompt = compile_prompt_ir(ir, self.adapter.capabilities.dialect)
            (a_dir / "compiled_prompt.txt").write_text(compiled_prompt, encoding="utf-8")
            prompt_digest = ir.digest()

            raw_sheet_path = a_dir / "raw_sheet.png"
            if act.existing_sheet_path and Path(act.existing_sheet_path).exists() and not raw_sheet_path.exists():
                shutil.copy2(act.existing_sheet_path, raw_sheet_path)

            if render_only:
                if not raw_sheet_path.exists():
                    raise GateBlockedError(f"render_only=True requires existing raw_sheet.png for '{a_name}'.")
                raw_sha = self.store.verify_blob(raw_sheet_path, prev.raw_sheet_sha256 or None)
            elif raw_sheet_path.exists() and prev.prompt_digest == prompt_digest and prev.raw_sheet_sha256:
                raw_sha = self.store.verify_blob(raw_sheet_path, prev.raw_sheet_sha256)
            else:
                try:
                    gen_res = self.adapter.generate(
                        GenerationRequest(
                            action_name=a_name,
                            compiled_prompt=compiled_prompt,
                            prompt_ir_digest=prompt_digest,
                            control_board_path=cb.board_path,
                            control_board_sha256=cb.board_sha256,
                            aspect_ratio=act.grid.aspect,
                            target_size_px=(act.grid.target_width_px, act.grid.target_height_px),
                            output_path=raw_sheet_path,
                        )
                    )
                    raw_sha = self.store.register_blob(gen_res.output_path)
                    stages_run.append("generate_raw_sheet")
                except QuotaDeferredError as q_err:
                    def _mark_def(s: PackRunState, name: str = a_name, key: str = q_err.idempotency_key) -> None:
                        rec = s.actions.get(name, ActionStageDigests())
                        rec.deferred_idempotency_key = key
                        rec.deferred_until_utc = f"+{q_err.retry_after_seconds:.1f}s"
                        s.actions[name] = rec

                    self.store.mutate(_mark_def, event_type="action_deferred", event_payload=q_err.to_dict())
                    summary["deferred"].append({"action": a_name, "idempotency_key": q_err.idempotency_key})
                    continue

            # 2. Matting + Slicing + Auto-Repair (cached unless raw_sha / ChromaKeyProfile / slicer changed!)
            matting_digest = canonical_sha256(
                {
                    "raw_sha": raw_sha,
                    "chroma_profile": self.pack.chroma_profile,
                    "prior": prior.digest(),
                    "slicer_mode": act.slicer_mode,
                    "grid": act.grid,
                }
            )
            cells_dir = a_dir / "cells_rgba"
            cells_meta_path = cells_dir / "meta.json"
            expected_n = act.grid.expected_frames

            if (
                prev.matting_digest == matting_digest
                and cells_meta_path.exists()
                and all((cells_dir / f"cell_{i:02d}.png").exists() for i in range(expected_n))
            ):
                loaded_cells: List[Image.Image] = []
                for i in range(expected_n):
                    with Image.open(cells_dir / f"cell_{i:02d}.png") as _c_im:
                        loaded_cells.append(_c_im.convert("RGBA"))
                cells_rgba = tuple(loaded_cells)
                c_meta = json.loads(cells_meta_path.read_text(encoding="utf-8"))
                green_spill_pct = float(c_meta["green_spill_pct"])
                seam_clip_px = int(c_meta["seam_clip_px"])
            else:
                with Image.open(raw_sheet_path) as _raw_sh:
                    raw_sheet_im = _raw_sh.copy()
                mat_res = key_greenscreen_sheet(raw_sheet_im, prior, self.pack.chroma_profile)
                stripped_sheet, _ = strip_separator_grid_lines(mat_res.rgba_sheet, act.grid.cols, act.grid.rows)
                sl_res = slice_keyed_sheet(
                    stripped_sheet,
                    cols=act.grid.cols,
                    rows=act.grid.rows,
                    expected_frames=expected_n,
                    mode=act.slicer_mode,
                )
                cells_rgba, _ = auto_repair_sliced_cells(sl_res.cells_rgba)
                cells_dir.mkdir(parents=True, exist_ok=True)
                for i, c_im in enumerate(cells_rgba):
                    c_im.save(cells_dir / f"cell_{i:02d}.png", format="PNG")
                green_spill_pct = mat_res.green_spill_pct
                seam_clip_px = sl_res.seam_clip_px
                cells_meta_path.write_text(
                    json.dumps({"green_spill_pct": green_spill_pct, "seam_clip_px": seam_clip_px}, indent=2),
                    encoding="utf-8",
                )
                stages_run.append("matting_and_slicing")

            # 3. Canonical 768x768 Staging (cached unless matting_digest or anchors changed!)
            staging_digest = canonical_sha256(
                {
                    "matting_digest": matting_digest,
                    "anchors": act.anchors,
                    "export_flip_x": act.export_flip_x,
                    "ground_locked_feet": act.motion_spec.ground_locked_feet,
                }
            )
            staged = stage_cells_to_canonical_768(
                cells_rgba,
                anchors=act.anchors,
                cols=act.grid.cols,
                export_flip_x=act.export_flip_x,
                ground_locked_feet=act.motion_spec.ground_locked_feet,
            )
            if prev.staging_digest != staging_digest:
                render_action_contact_sheet(staged.frames_768, a_dir / "contact_sheet_768.png", cols=min(6, expected_n))
                stages_run.append("staging_768")

            durations_ms = compute_24fps_on2s_delays_ms(act.holds_24fps)
            exports_dir = a_dir / "exports"

            # 4. Version A: `pure_cel` (`as_is`) — 100% cached when only `MotionSpec` changes!
            pure_cel_digest = canonical_sha256(
                {
                    "staging_digest": staging_digest,
                    "holds_24fps": act.holds_24fps,
                    "resolution_ladder": self.pack.resolution_ladder,
                }
            )
            pure_strip_path = exports_dir / f"{a_name}__pure_cel__strip_256.png"
            if prev.pure_cel_digest != pure_cel_digest or not pure_strip_path.exists():
                pure_frames = render_pure_cel_set(staged, self.pack.resolution_ladder)
                encode_variant_deliverables(
                    action_name=a_name,
                    variant=RenderVariant.PURE_CEL,
                    frames_by_res=pure_frames,
                    head_boxes_768=staged.head_boxes_768,
                    durations_ms=durations_ms,
                    output_dir=exports_dir,
                )
                stages_run.append("render_pure_cel")

            # 5. Version B: `subtle_motion` (`with_motion`) — hot-reloads in <3s on `MotionSpec` tweaks!
            subtle_motion_digest = canonical_sha256(
                {
                    "staging_digest": staging_digest,
                    "motion_spec": act.motion_spec,
                    "secondary_zones": form.secondary_zones,
                    "holds_24fps": act.holds_24fps,
                    "resolution_ladder": self.pack.resolution_ladder,
                }
            )
            subtle_strip_path = exports_dir / f"{a_name}__subtle_motion__strip_256.png"
            if prev.subtle_motion_digest != subtle_motion_digest or not subtle_strip_path.exists():
                sub_res = render_subtle_motion_set(
                    staged,
                    act.motion_spec,
                    secondary_zones=form.secondary_zones,
                    resolution_ladder=self.pack.resolution_ladder,
                )
                encode_variant_deliverables(
                    action_name=a_name,
                    variant=RenderVariant.SUBTLE_MOTION,
                    frames_by_res=sub_res.frames_by_res,
                    head_boxes_768=staged.head_boxes_768,
                    durations_ms=durations_ms,
                    output_dir=exports_dir,
                )
                pin_drift = sub_res.pin_drift_px
                loop_snap = sub_res.loop_snap_delta_px
                max_disp = sub_res.max_disp_256_px
                stages_run.append("render_subtle_motion")
            else:
                pin_drift = float(prev.qa_metrics.get("pin_drift_px", 0.0))
                loop_snap = float(prev.qa_metrics.get("loop_snap_delta_px", 0.0))
                max_disp = float(prev.qa_metrics.get("max_disp_256_px", 0.0))

            # 6. Gate-3 Quantitative Verification
            qa_metrics = compute_sheet_qa_metrics(
                staged_frames_768=staged.frames_768,
                green_spill_pct=green_spill_pct,
                seam_clip_px=seam_clip_px,
                pin_drift_px=pin_drift,
                loop_snap_delta_px=loop_snap,
                max_disp_256_px=max_disp,
            )
            evaluate_gate3_sheet(a_name, expected_n, qa_metrics)

            def _commit_action(
                s: PackRunState,
                name: str = a_name,
                pd: str = prompt_digest,
                rsha: str = raw_sha,
                rpath: str = str(raw_sheet_path),
                md: str = matting_digest,
                sd: str = staging_digest,
                pcd: str = pure_cel_digest,
                smd: str = subtle_motion_digest,
                qm: Dict[str, Any] = qa_metrics.to_dict(),
            ) -> None:
                s.actions[name] = ActionStageDigests(
                    prompt_digest=pd,
                    raw_sheet_sha256=rsha,
                    raw_sheet_path=rpath,
                    matting_digest=md,
                    staging_digest=sd,
                    pure_cel_digest=pcd,
                    subtle_motion_digest=smd,
                    qa_passed=True,
                    qa_metrics=qm,
                )

            self.store.mutate(_commit_action, event_type="action_completed", event_payload={"action": a_name, "stages": stages_run})
            summary["completed"].append(a_name)
            summary["recomputed_stages"][a_name] = stages_run

        self.build_showcase_viewer()
        return summary

    def build_showcase_viewer(self) -> Path:
        st = self.store.load_state()
        manifest: List[Dict[str, Any]] = []
        for a_name, rec in sorted(st.actions.items()):
            if not rec.qa_passed or a_name not in self.pack.actions:
                continue
            act = self.pack.actions[a_name]
            durs = compute_24fps_on2s_delays_ms(act.holds_24fps)
            manifest.append(
                {
                    "action_name": a_name,
                    "title": act.title,
                    "durations_ms": list(durs),
                    "strip_pure_cel": f"actions/{a_name}/exports/{a_name}__pure_cel__strip_256.png",
                    "strip_subtle_motion": f"actions/{a_name}/exports/{a_name}__subtle_motion__strip_256.png",
                    "qa": rec.qa_metrics,
                }
            )
        viewer_path = self.workspace_dir / "showcase_viewer.html"
        return render_showcase_viewer_html(
            display_name=self.pack.display_name,
            slug=self.pack.slug,
            actions_manifest=manifest,
            output_path=viewer_path,
        )

    def sync_release(
        self,
        *,
        desktop_root: Path,
        android_root: Path,
        simulate_crash_after_n_writes: Optional[int] = None,
    ) -> SyncReceipt:
        self.store.require_gate(GateId.G4_RELEASE_SYNC, current_digest=self.compute_current_gate4_digest())
        st = self.store.load_state()
        deliverables: Dict[str, Dict[str, Any]] = {}
        for a_name, rec in sorted(st.actions.items()):
            if not rec.qa_passed or a_name not in self.pack.actions:
                continue
            act = self.pack.actions[a_name]
            exp = self.actions_dir / a_name / "exports"
            deliverables[a_name] = {
                "durations_ms": list(compute_24fps_on2s_delays_ms(act.holds_24fps)),
                "variants": {
                    v.value: {
                        "strip_256": str(exp / f"{a_name}__{v.value}__strip_256.png"),
                        "transparent_256": str(exp / f"{a_name}__{v.value}__transparent_256.gif"),
                        "matted_256": str(exp / f"{a_name}__{v.value}__24fps_on2s_256.gif"),
                    }
                    for v in (RenderVariant.PURE_CEL, RenderVariant.SUBTLE_MOTION)
                },
            }
        receipt = sync_character_pack_flat(
            slug=self.pack.slug,
            display_name=self.pack.display_name,
            default_variant=self.pack.default_runtime_variant,
            action_deliverables=deliverables,
            desktop_root=desktop_root,
            android_root=android_root,
            releases_root=self.workspace_dir / "releases",
            simulate_crash_after_n_writes=simulate_crash_after_n_writes,
        )
        self.store.append_event(
            "release_synced",
            {"release_id": receipt.release_id, "files_synced": receipt.files_synced, "manifest_sha256": receipt.manifest_sha256},
        )
        return receipt
