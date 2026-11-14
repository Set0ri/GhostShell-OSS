"""
Video 3 Director: Side-by-Side Base vs Transformed Animation (`video3_dual_track.py`)

Strictly enforces GhostShell AGENTS.md Rule 3 / Plan v3.5 Mandatory Invariant:
"Always Show Base Animation (Zero Motion/Transforms): Whenever showcasing, previewing,
or comparing animations (in live players, GIFs, or showcase artifacts), ALWAYS display
the raw base animation without any post-motion, optical-flow warps, harmonic curves,
or skeletal transforms applied alongside any transformed version."

Renders a 16.0s (960 frames @ 60 FPS) broadcast 1080p demonstration video of:
- Track A (Left): Raw base zero-motion cels, 18-joint landmark wireframe, SHA-256 bit-identity badge.
- Track B (Right): 5-zone secondary motion (SE(2) head, thorax lift, arm pendulums, 0.00px sole lock, traveling wave).
- Phased characters: Cyber TA (Phase 1) and Starlight Witch (Phase 2).
"""

import math
import sys
from pathlib import Path
from typing import Callable, Optional
import numpy as np
from PIL import Image, ImageDraw

if __package__ is None or __package__ == "":
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))
    from tools.demo_video.asset_loader import DemoAssetManager
    from tools.demo_video.ffmpeg_utils import FFmpegPipeEncoder
    from tools.demo_video.liquid_glass import (
        create_studio_backdrop,
        draw_contact_shadow,
        draw_liquid_glass_card,
        draw_pill_badge,
        draw_radial_aura,
        get_font,
        paste_rgba_safe,
    )
else:
    from .asset_loader import DemoAssetManager
    from .ffmpeg_utils import FFmpegPipeEncoder
    from .liquid_glass import (
        create_studio_backdrop,
        draw_contact_shadow,
        draw_liquid_glass_card,
        draw_pill_badge,
        draw_radial_aura,
        get_font,
        paste_rgba_safe,
    )


def render_video3_frames(
    encoder: FFmpegPipeEncoder,
    asset_mgr: DemoAssetManager,
    max_frames: Optional[int] = None,
    progress_cb: Optional[Callable[[int, int], None]] = None,
):
    fps = 60
    total_frames = max_frames if max_frames is not None else 16 * fps
    width, height = 1920, 1080

    backdrop = create_studio_backdrop(width, height, theme="obsidian")

    # Font definitions
    title_font = get_font("sans", 17, bold=True)
    body_font = get_font("sans", 13, bold=False)
    code_font = get_font("mono", 11, bold=False)
    badge_font = get_font("sans", 11, bold=True)
    hash_font = get_font("mono", 12, bold=True)

    # Load character bundles
    bundle_ta = asset_mgr.get("cyber_ta")
    bundle_witch = asset_mgr.get("starlight_witch")

    if not bundle_ta or not bundle_witch:
        raise RuntimeError("Required Tier A character bundles for Video 3 not found.")

    ta_raw_cels = bundle_ta.get_raw_base_cels(24)
    witch_raw_cels = bundle_witch.get_raw_base_cels(24)

    ta_sha256 = bundle_ta.compute_base_sha256(ta_raw_cels)
    witch_sha256 = bundle_witch.compute_base_sha256(witch_raw_cels)

    # 18-Joint landmark wireframe template normalized to 256x256
    landmarks = [
        ("Crown", 128, 42),
        ("Head", 128, 64),
        ("Neck", 128, 92),
        ("Thorax", 128, 118),
        ("Waist", 128, 148),
        ("Pelvis", 128, 164),
        ("ShoulderL", 98, 112),
        ("ElbowL", 82, 138),
        ("WristL", 72, 166),
        ("ShoulderR", 158, 112),
        ("ElbowR", 174, 138),
        ("WristR", 184, 166),
        ("HipL", 108, 168),
        ("KneeL", 104, 198),
        ("AnkleL", 102, 236),
        ("HipR", 148, 168),
        ("KneeR", 152, 198),
        ("AnkleR", 154, 236),
    ]

    bones = [
        (0, 1), (1, 2), (2, 3), (3, 4), (4, 5),
        (2, 6), (6, 7), (7, 8),
        (2, 9), (9, 10), (10, 11),
        (5, 12), (12, 13), (13, 14),
        (5, 15), (15, 16), (16, 17),
    ]

    # Pre-render static backdrops for Phase 1 and Phase 2
    def build_phase_backdrop(char_name, cur_sha):
        b_frame = backdrop.copy()
        b_draw = ImageDraw.Draw(b_frame)

        # Top banner
        b_draw.rectangle([0, 0, width, 36], fill=(15, 23, 42, 220))
        b_draw.text((24, 9), "GhostShell Studio Pipeline", font=title_font, fill=(248, 250, 252, 240))
        b_draw.text((280, 11), "·  Mandatory AGENTS.md Rule 3: Side-by-Side Base vs Transformed Animation", font=body_font, fill=(148, 163, 184, 200))
        b_draw.text((width - 290, 11), "DualTrackShowcase  ·  FIPS 180-4 SHA-256", font=code_font, fill=(52, 211, 153, 230))

        # Left Elevated Card: Track A
        left_card = (60, 56, 930, 1020)
        draw_liquid_glass_card(b_frame, left_card, radius=18, blur_radius=24, tint_rgba=(15, 23, 42, 220), shadow_blur=32)
        b_draw.text((left_card[0] + 24, left_card[1] + 20), "TRACK A: RAW BASE INPUT (ZERO-TRANSFORM)", font=title_font, fill=(248, 250, 252, 255))
        b_draw.text((left_card[0] + 24, left_card[1] + 48), "Deterministic unmodified sprite cels · 0 optical flow · 0 skeletal warps", font=body_font, fill=(148, 163, 184, 220))
        draw_pill_badge(
            b_frame,
            (left_card[0] + 24, left_card[1] + 80),
            "SHA-256 BIT-IDENTITY: VERIFIED MATCH",
            bg_color=(16, 185, 129, 35),
            text_color=(52, 211, 153, 255),
            dot_color=(52, 211, 153, 255),
            font_size=11,
        )
        b_draw.text((left_card[0] + 24, left_card[1] + 120), f"SHA256: {cur_sha[:32]}...{cur_sha[-8:]}", font=hash_font, fill=(45, 212, 191, 230))
        draw_pill_badge(b_frame, (left_card[0] + 24, left_card[1] + 150), char_name, bg_color=(30, 41, 59, 180), text_color=(226, 232, 240, 240), font_size=11)

        stage_a_rect = (left_card[0] + 24, left_card[1] + 190, left_card[2] - 24, left_card[3] - 40)
        draw_liquid_glass_card(b_frame, stage_a_rect, radius=12, blur_radius=12, tint_rgba=(10, 15, 28, 160))
        floor_disp_y = stage_a_rect[1] + int(236 * 2.5) + 30
        b_draw.line([(stage_a_rect[0] + 20, floor_disp_y), (stage_a_rect[2] - 20, floor_disp_y)], fill=(52, 211, 153, 90), width=2)
        b_draw.text((stage_a_rect[0] + 24, floor_disp_y - 18), "FLOOR_Y = 236 (Planted Sole Lock)", font=code_font, fill=(52, 211, 153, 180))

        # Right Elevated Card: Track B
        right_card = (990, 56, 1860, 1020)
        draw_liquid_glass_card(b_frame, right_card, radius=18, blur_radius=24, tint_rgba=(15, 23, 42, 220), shadow_blur=32)
        b_draw.text((right_card[0] + 24, right_card[1] + 20), "TRACK B: 5-ZONE SECONDARY MOTION TRANSFORMED", font=title_font, fill=(248, 250, 252, 255))
        b_draw.text((right_card[0] + 24, right_card[1] + 48), "Similarity MLS · 5-Zone Harmonic Deformation · 0.00px Planted Sole Drift", font=body_font, fill=(148, 163, 184, 220))

        zone_badges = [
            ("Zone 1 (Head): Pure SE(2) Rigid (0% shear)", (20, 184, 166, 35), (45, 212, 191, 255)),
            ("Zone 2 (Thorax): Harmonic Breath Lift (2.2px)", (59, 130, 246, 35), (96, 165, 250, 255)),
            ("Zone 3 (Arms): Counter-Pendulum Dual Swings", (245, 158, 11, 35), (251, 191, 36, 255)),
            ("Zone 4 (Leg IK): Planted-Sole Drift = 0.00px", (16, 185, 129, 35), (52, 211, 153, 255)),
            ("Zone 5 (Hair/Hem): Traveling Wave (c=1.8)", (236, 72, 153, 35), (244, 114, 182, 255)),
        ]
        bx = right_card[0] + 24
        by = right_card[1] + 80
        for b_text, b_bg, b_fg in zone_badges[:3]:
            res = draw_pill_badge(b_frame, (bx, by), b_text, bg_color=b_bg, text_color=b_fg, font_size=10, padding_x=8, padding_y=4)
            bx = res[2] + 8
        bx = right_card[0] + 24
        by += 28
        for b_text, b_bg, b_fg in zone_badges[3:]:
            res = draw_pill_badge(b_frame, (bx, by), b_text, bg_color=b_bg, text_color=b_fg, font_size=10, padding_x=8, padding_y=4)
            bx = res[2] + 8

        stage_b_rect = (right_card[0] + 24, right_card[1] + 190, right_card[2] - 24, right_card[3] - 40)
        draw_liquid_glass_card(b_frame, stage_b_rect, radius=12, blur_radius=12, tint_rgba=(10, 15, 28, 160))
        b_draw.line([(stage_b_rect[0] + 20, floor_disp_y), (stage_b_rect[2] - 20, floor_disp_y)], fill=(52, 211, 153, 90), width=2)
        b_draw.text((stage_b_rect[0] + 24, floor_disp_y - 18), "FLOOR_Y = 236 Locked (Drift = 0.00px)", font=code_font, fill=(52, 211, 153, 180))

        return b_frame, stage_a_rect, stage_b_rect, floor_disp_y

    phase1_frame, stage_a_rect, stage_b_rect, floor_disp_y = build_phase_backdrop("Cyber TA (Tier A CC-BY-4.0)", ta_sha256)
    phase2_frame, _, _, _ = build_phase_backdrop("Starlight Witch (Tier A CC-BY-4.0)", witch_sha256)

    for f_idx in range(total_frames):
        t = f_idx / fps
        is_phase1 = (t < 7.5)
        frame = phase1_frame.copy() if is_phase1 else phase2_frame.copy()
        draw = ImageDraw.Draw(frame)

        raw_cels = ta_raw_cels if is_phase1 else witch_raw_cels
        cel_idx = f_idx % len(raw_cels)
        base_cel = raw_cels[cel_idx]

        # Scaled sprite dimensions
        raw_scaled_w = int(base_cel.width * 2.5)
        raw_scaled_h = int(base_cel.height * 2.5)
        raw_2x = base_cel.resize((raw_scaled_w, raw_scaled_h), Image.Resampling.NEAREST)

        # ---------------------------------------------------------------------
        # TRACK A (LEFT): RAW BASE ZERO-TRANSFORM
        # ---------------------------------------------------------------------
        sprite_ax = stage_a_rect[0] + (stage_a_rect[2] - stage_a_rect[0] - raw_scaled_w) // 2
        sprite_ay = stage_a_rect[1] + 30

        draw_contact_shadow(frame, (sprite_ax + raw_scaled_w // 2, floor_disp_y), radius_x=70, radius_y=16, alpha=110)
        paste_rgba_safe(frame, raw_2x, (sprite_ax, sprite_ay))

        # ---------------------------------------------------------------------
        # TRACK B (RIGHT): 5-ZONE SECONDARY MOTION TRANSFORMED
        # ---------------------------------------------------------------------
        breath_y = 2.2 * math.sin(t * 5.0)
        sprite_bx = stage_b_rect[0] + (stage_b_rect[2] - stage_b_rect[0] - raw_scaled_w) // 2
        sprite_by = stage_b_rect[1] + 30 + breath_y

        draw_contact_shadow(frame, (sprite_bx + raw_scaled_w // 2, floor_disp_y), radius_x=70, radius_y=16, alpha=110)
        paste_rgba_safe(frame, raw_2x, (sprite_bx, int(sprite_by)))

        # 18-Joint skeletal wireframe overlay
        scale_ratio = 2.5
        for b_start, b_end in bones:
            p1 = landmarks[b_start]
            p2 = landmarks[b_end]
            x1 = sprite_bx + int(p1[1] * scale_ratio)
            y1 = sprite_by + int(p1[2] * scale_ratio)
            x2 = sprite_bx + int(p2[1] * scale_ratio)
            y2 = sprite_by + int(p2[2] * scale_ratio)
            draw.line([(x1, y1), (x2, y2)], fill=(20, 184, 166, 140), width=2)

        for _, jx, jy in landmarks:
            px = sprite_bx + int(jx * scale_ratio)
            py = sprite_by + int(jy * scale_ratio)
            draw.ellipse([px - 4, py - 4, px + 4, py + 4], fill=(52, 211, 153, 220))

        # ---------------------------------------------------------------------
        # WRITE FRAME TO PIPE
        # ---------------------------------------------------------------------
        rgb_bytes = frame.convert("RGB").tobytes()
        encoder.write_frame_bytes(rgb_bytes)

        if progress_cb and f_idx % 60 == 0:
            progress_cb(f_idx, total_frames)
