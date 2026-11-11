"""
Deterministic 8-Block `PromptIR` Compiler & Model Dialect Lowering (`prompts/compiler.py`).

Compiles any `ActionSpec` + `CharacterPackSpec` into a canonical `PromptIR` and lowers it
cleanly for `gemini`, `flux`, `openai`, or `comfy` with zero keyword spam and all 5 Council
invariants (`C12 = phase 11/12`, chroma-safe opaque cel FX, dynamic safe margins, `M1..M12`
reference separation, and strict glyph bans).
"""

from __future__ import annotations

from typing import Sequence, Tuple

from ..domain.enums import LoopMode, ModelDialect, ShellOverlayMode
from ..domain.ir import BeatSpec, GridAndMarginContract, PromptIR, ReferenceManifestEntry
from ..domain.specs import ActionSpec, CharacterPackSpec
from .beat_library import get_prompt_template


def _substitute_vars(text: str, pack: CharacterPackSpec, form_id: str) -> str:
    form = pack.forms[form_id]
    th = pack.theme_hooks
    asym = ", ".join(form.asymmetry_cues or th.asymmetry_cues) or "consistent hair parting"
    apps = ", ".join(form.secondary_appendages or th.secondary_appendages) or "hair tips and outfit hem"
    mapping = {
        "{CHARACTER_IDENTITY}": th.character_identity,
        "{HEAD_RATIO}": f"{form.head_to_body_ratio:.1f}",
        "{OUTLINE_HEX}": pack.style_lock.outline_hex,
        "{ASYMMETRY_CUES}": asym,
        "{SECONDARY_APPENDAGES}": apps,
        "{SHELL_HOLO_ACCENT}": th.shell_holo_accent,
        "{AURA_PALETTE}": th.aura_palette,
        "{THEMATIC_PROP}": th.thematic_prop,
        "{TARGET_FORM}": th.target_form,
    }
    out = text
    for k, v in mapping.items():
        out = out.replace(k, v)
    return out


def build_prompt_ir_for_action(
    pack: CharacterPackSpec,
    action: ActionSpec,
    references: Sequence[ReferenceManifestEntry] = (),
) -> PromptIR:
    tmpl = get_prompt_template(action.prompt_catalog_id)
    form = pack.forms[action.form_id]
    th = pack.theme_hooks

    raw_beats = action.custom_beats if action.custom_beats else tmpl.beats_12
    beats = tuple(
        BeatSpec(
            cell_index_1based=i + 1,
            description=_substitute_vars(b, pack, action.form_id),
        )
        for i, b in enumerate(raw_beats[: action.grid.expected_frames])
    )

    n_wide = len(form.secondary_appendages or th.secondary_appendages)
    dyn_gutter = max(action.grid.min_gutter_pct, min(0.20, 0.14 + 0.02 * n_wide))

    grid_contract = GridAndMarginContract(
        preset=action.grid.preset,
        cols=action.grid.cols,
        rows=action.grid.rows,
        expected_frames=action.grid.expected_frames,
        aspect_ratio=action.grid.aspect,
        target_width_px=action.grid.target_width_px,
        target_height_px=action.grid.target_height_px,
        background_hex="#00FF00",
        min_gutter_pct=round(dyn_gutter, 3),
    )

    locks = list(tmpl.special_locks) + list(action.special_locks)
    if tmpl.shell_fx_clause:
        if pack.shell_overlay_mode == ShellOverlayMode.SHELL:
            locks.append("SHELL CEL FX: " + _substitute_vars(tmpl.shell_fx_clause, pack, action.form_id))
        else:
            locks.append("BODY-ONLY PANTOMIME MODE: omit floating holographic panels/sparks; keep expressive hand acting.")

    view_override = None
    if action.slot_b_view == "turnaround_quad":
        view_override = "360-degree clockwise yaw orbit (C1=0 deg Front -> C4=90 deg Right -> C7=180 deg Back -> C10=270 deg Left -> C12=330 deg Front-Left)"
    elif action.slot_b_view == "front":
        view_override = "0-degree Front orthographic facing viewer"
    elif action.slot_b_view == "back":
        view_override = "180-degree Back orthographic"

    return PromptIR(
        prompt_id=f"{tmpl.catalog_id}:{action.action_name}",
        action_name=action.action_name,
        family=action.family,
        is_bootstrap_reference_free=tmpl.is_bootstrap_reference_free,
        character_identity=th.character_identity,
        head_to_body_ratio=form.head_to_body_ratio,
        outline_hex=pack.style_lock.outline_hex,
        canonical_facing=pack.canonical_facing,
        view_override=view_override,
        asymmetry_cues=tuple(form.asymmetry_cues or th.asymmetry_cues),
        secondary_appendages=tuple(form.secondary_appendages or th.secondary_appendages),
        shell_overlay_mode=pack.shell_overlay_mode,
        shell_holo_accent=th.shell_holo_accent,
        aura_palette=th.aura_palette,
        thematic_prop=th.thematic_prop,
        target_form=th.target_form,
        grid_contract=grid_contract,
        references=tuple(references),
        beats=beats,
        loop_mode=action.loop_mode,
        special_locks=tuple(_substitute_vars(s, pack, action.form_id) for s in locks),
        negative_bans=pack.style_lock.negative,
    )


def compile_prompt_ir(ir: PromptIR, dialect: ModelDialect = ModelDialect.GEMINI) -> str:
    """Lowers `PromptIR` through the fixed 8-block grammar into a clean model-specific prompt string."""
    blocks: list[str] = []

    # 1. Reference Role Header
    if ir.is_bootstrap_reference_free or not ir.references:
        blocks.append(
            "[1. BOOTSTRAP MODE]\n"
            "Create the canonical Gate-1 Identity Master from scratch. Render ONLY a single full-body figure "
            f"centered on a pure flat {ir.grid_contract.background_hex} background."
        )
    else:
        ref_lines = [f"  - Slot {r.slot} {r.box_xywh}: {r.role_description}" for r in ir.references]
        blocks.append(
            "[1. INPUT-ONLY REFERENCE CONTROL BOARD]\n"
            "Attached is a 1024x1024 #FFFFFF Control Board used strictly for visual conditioning:\n"
            + "\n".join(ref_lines)
            + "\nNEVER copy the white reference board, slot layout, or gray mannequins (M1..M12) into the output."
        )

    # 2. Style & Proportion Lock
    facing_clause = (
        f"VIEW OVERRIDE: {ir.view_override}."
        if ir.view_override
        else f"FACING LOCK: Every single cell across ALL rows faces SCREEN-{ir.canonical_facing.value.upper()}."
    )
    blocks.append(
        "[2. STYLE & PROPORTION LOCK]\n"
        f"2D modern glossy anime cel-shaded sprite sheet of {ir.character_identity}. "
        f"EXACTLY {ir.head_to_body_ratio:.1f} heads tall in every cell, uniform {ir.outline_hex} closed ink outlines, "
        f"vibrant 2-tone cel shading, single top-left key light, zero background gradients. {facing_clause}"
    )

    # 3. Anatomy, Limb Depth & Asymmetry Cues
    asym = "; ".join(ir.asymmetry_cues) if ir.asymmetry_cues else "consistent hair parting"
    apps = ", ".join(ir.secondary_appendages) if ir.secondary_appendages else "hair tips"
    blocks.append(
        "[3. LIMB DEPTH & CHARACTER ASYMMETRY]\n"
        "Camera-near arm/leg = full base brightness drawn IN FRONT OF torso; camera-far arm/leg = -12% darker cel shade "
        "drawn BEHIND torso so left/right strides never swap. "
        f"Keep character-relative asymmetry locked ({asym}). Secondary follow-through ({apps}) lags body motion by 1-2 cells."
    )

    # 4. Grid, Pure #00FF00 & Dynamic Safe Margin Contract
    gc = ir.grid_contract
    gutter_pct_int = int(round(gc.min_gutter_pct * 100))
    safe_lo = round(gc.min_gutter_pct, 2)
    safe_hi = round(1.0 - gc.min_gutter_pct, 2)
    blocks.append(
        "[4. GRID, CHROMA & SAFE MARGIN CONTRACT]\n"
        f"Layout: {gc.cols} columns x {gc.rows} rows ({gc.expected_frames} equal cells, aspect {gc.aspect_ratio}, "
        f"target {gc.target_width_px}x{gc.target_height_px}) on a single flat pure {gc.background_hex} background. "
        f"Maintain >= {gutter_pct_int}% uninterrupted {gc.background_hex} margin on ALL FOUR SIDES of EVERY cell "
        f"(100% of hair, horns, hats, boots, props, and FX strictly inside cell-local [{safe_lo:.2f}, {safe_hi:.2f}]^2). "
        "CHROMA-SAFE CEL FX: NEVER render semi-transparent fog/steam/holograms over #00FF00 — render all floating FX as "
        f"100% OPAQUE cel-shaded shapes with crisp {ir.outline_hex} outlines (hue >=55 deg from green) or strictly over opaque torso. "
        "Draw ZERO grid lines, ZERO cell borders, ZERO drop shadows on #00FF00, and ZERO text/numbers/music-font glyphs."
    )

    # 5. Per-Cell Beat Table (C1..CN)
    beat_lines = [f"  - C{b.cell_index_1based}: {b.description}" for b in ir.beats]
    blocks.append("[5. ROW-MAJOR BEAT CHOREOGRAPHY (LEFT->RIGHT, TOP->BOTTOM)]\n" + "\n".join(beat_lines))

    # 6. Loop Closure Clause
    if ir.loop_mode == LoopMode.ONE_SHOT_TRANSITION:
        closure = "One-shot transition: final cell settles cleanly into neutral idle-ready stance with zero drift."
    else:
        closure = (
            f"LOOP TOPOLOGY ({ir.loop_mode.value}): C{len(ir.beats)} is strictly the PENULTIMATE tween pose "
            f"(phase = {len(ir.beats) - 1}/{len(ir.beats)}) flowing smoothly 1 step into C1 (phase = 0/{len(ir.beats)}). "
            f"NEVER duplicate C1 verbatim into C{len(ir.beats)}."
        )
    if ir.special_locks:
        closure += "\nSPECIAL LOCKS: " + " | ".join(ir.special_locks)
    blocks.append("[6. LOOP & KINEMATIC LOCKS]\n" + closure)

    # 7. Negative Artifact Block
    blocks.append(
        "[7. STRICT NEGATIVE BANS]\n"
        "AVOID: 1px separator lines, cell borders, frame numbers, text ('Yay!', 'Zzz', '!', '?'), musical font symbols, "
        "white/gray panels leaked from Control Board, Row-2/Row-3 facing flips, swapped near/far limbs, duplicated C12==C1 "
        "freeze frame, figures or FX touching cell seams, semi-transparent green-tinted mist/holograms over #00FF00, "
        "green spill on outlines, rubbery face distortion, disembodied fingers-only cells, extra 13th figure."
    )

    # 8. Dialect Output Footer
    if dialect == ModelDialect.FLUX:
        blocks.append("[8. OUTPUT] Crisp flat 2D anime cel sprite sheet on solid #00FF00, exact grid, zero borders.")
    elif dialect == ModelDialect.COMFY:
        blocks.append("[8. OUTPUT] (2d anime cel sprite sheet:1.2), (solid #00FF00 chroma background:1.2), borderless cells.")
    else:
        blocks.append(f"[8. OUTPUT CONTRACT] Return ONLY the single {gc.cols}x{gc.rows} #00FF00 sprite sheet image.")

    return "\n\n".join(blocks)
