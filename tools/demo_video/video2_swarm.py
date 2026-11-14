"""
Video 2 Director: Multi-Shell Swarm & Social Dynamics (`video2_swarm.py`)

Renders a 20.0s (1200 frames @ 60 FPS) broadcast 1080p demonstration video of:
1. Swarm Multi-Spawn on Obsidian Studio Stage.
2. 160px Uniform Spatial Hash Locomotion & Anti-Moonwalk Facing.
3. Treat Drops & Foraging Rush (Boba / Energy treats).
4. Social Dynamics & Pair Emotes (Heart kiss, hex kiss, wand duel).
5. 16-Shell "EVERY BODY" Synchronized Parade.
"""

import math
import sys
from pathlib import Path
from typing import Callable, Optional
import numpy as np
from PIL import Image, ImageDraw

if __package__ is None or __package__ == "":
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent))
    from tools.demo_video.asset_loader import DemoAssetManager, TIER_A_SLUGS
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
    from .asset_loader import DemoAssetManager, TIER_A_SLUGS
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


def render_video2_frames(
    encoder: FFmpegPipeEncoder,
    asset_mgr: DemoAssetManager,
    max_frames: Optional[int] = None,
    progress_cb: Optional[Callable[[int, int], None]] = None,
):
    fps = 60
    total_frames = max_frames if max_frames is not None else 20 * fps
    width, height = 1920, 1080

    backdrop = create_studio_backdrop(width, height, theme="obsidian")

    # Font definitions
    title_font = get_font("sans", 16, bold=True)
    body_font = get_font("sans", 13, bold=False)
    code_font = get_font("mono", 12, bold=False)
    banner_font = get_font("sans", 18, bold=True)

    # Pre-cache walk/idle frames for all 16 shells
    shell_cels = {}
    for slug in TIER_A_SLUGS:
        b = asset_mgr.get(slug)
        if b:
            w_frames = b.get_gif_frames("walk")
            if not w_frames:
                w_frames = b.get_gif_frames("idle")
            shell_cels[slug] = w_frames

    # Action cels for hero pair
    b_ta = asset_mgr.get("cyber_ta")
    b_witch = asset_mgr.get("starlight_witch")
    ta_boba = b_ta.get_gif_frames("espresso_boba_sip") if b_ta else []
    ta_kiss = b_ta.get_gif_frames("blown_kiss_heart") if b_ta else []
    witch_kiss = b_witch.get_gif_frames("blow_hex_kiss") if b_witch else []
    witch_eyes = b_witch.get_gif_frames("star_eyes") if b_witch else []

    # Initial positions for 4 foreground shells in Acts 1-4
    companions = [
        {"slug": "cyber_ta", "x": 420.0, "y": 740.0, "vx": 32.0, "facing": 1},
        {"slug": "starlight_witch", "x": 680.0, "y": 740.0, "vx": -28.0, "facing": 0},
        {"slug": "mentor_ta", "x": 1180.0, "y": 740.0, "vx": 24.0, "facing": 1},
        {"slug": "aria", "x": 1460.0, "y": 740.0, "vx": -20.0, "facing": 0},
    ]

    # Pre-render Act 1-4 backdrop (Grid + Telemetry card)
    act1_4_backdrop = backdrop.copy()
    b_draw = ImageDraw.Draw(act1_4_backdrop)
    b_draw.rectangle([0, 0, width, 36], fill=(15, 23, 42, 220))
    b_draw.text((24, 9), "GhostShell Swarm Engine", font=title_font, fill=(248, 250, 252, 240))
    b_draw.text((260, 11), "·  160px Uniform Spatial Hash Directory  ·  Foveated Social Dynamics", font=body_font, fill=(148, 163, 184, 200))
    b_draw.text((width - 240, 11), "120Hz Simulation  ·  Zero Moonwalk", font=code_font, fill=(45, 212, 191, 230))
    for gx in range(0, width, 160):
        b_draw.line([(gx, 36), (gx, height)], fill=(20, 184, 166, 12), width=1)
    hud_rect = (width - 440, 52, width - 24, 210)
    draw_liquid_glass_card(act1_4_backdrop, hud_rect, radius=12, blur_radius=16, tint_rgba=(15, 23, 42, 210))
    b_draw.text((hud_rect[0] + 16, hud_rect[1] + 14), "Spatial Grid Telemetry", font=title_font, fill=(248, 250, 252, 240))
    b_draw.text((hud_rect[0] + 16, hud_rect[1] + 42), "Directory: 32 cols x 24 rows (768 buckets)", font=code_font, fill=(148, 163, 184, 220))
    b_draw.text((hud_rect[0] + 16, hud_rect[1] + 66), "Bucket Storage: 32 KB [[u16; 64]; 256] in L1D", font=code_font, fill=(148, 163, 184, 220))
    b_draw.text((hud_rect[0] + 16, hud_rect[1] + 90), "Social Pair Tier: Near (48px - 160px band)", font=code_font, fill=(245, 158, 11, 230))
    b_draw.text((hud_rect[0] + 16, hud_rect[1] + 114), "Anti-Moonwalk: dx/dt facing sync verified", font=code_font, fill=(52, 211, 153, 230))

    # Pre-render Act 5 backdrop (Parade Banner)
    act5_backdrop = backdrop.copy()
    b5_draw = ImageDraw.Draw(act5_backdrop)
    b5_draw.rectangle([0, 0, width, 36], fill=(15, 23, 42, 220))
    b5_draw.text((24, 9), "GhostShell Swarm Engine", font=title_font, fill=(248, 250, 252, 240))
    b5_draw.text((260, 11), "·  160px Uniform Spatial Hash Directory  ·  Foveated Social Dynamics", font=body_font, fill=(148, 163, 184, 200))
    b5_draw.text((width - 240, 11), "120Hz Simulation  ·  Zero Moonwalk", font=code_font, fill=(45, 212, 191, 230))
    draw_liquid_glass_card(act5_backdrop, (360, 56, 1560, 120), radius=14, blur_radius=20, tint_rgba=(15, 23, 42, 220))
    b5_draw.text((580, 74), "GHOSTSHELL SWARM · 16 CORE CANONICAL SHELLS PARADE", font=banner_font, fill=(45, 212, 191, 255))

    for f_idx in range(total_frames):
        t = f_idx / fps
        frame = act1_4_backdrop.copy() if t < 16.5 else act5_backdrop.copy()
        draw = ImageDraw.Draw(frame)

        # ---------------------------------------------------------------------
        # ACT LOGIC
        # ---------------------------------------------------------------------
        if t < 16.5:
            # -----------------------------------------------------------------
            # ACTS 1–4: Multi-Spawn, Spatial Navigation, Treats & Pair Emotes
            # -----------------------------------------------------------------

            # Treat Drop in Act 3 (8.5s - 13.0s)
            show_treat = (8.5 <= t <= 13.0)
            treat_x, treat_y = 960.0, 890.0
            if show_treat:
                draw_radial_aura(frame, (int(treat_x), int(treat_y)), radius=50, color_rgba=(245, 158, 11, 70))
                draw_pill_badge(frame, (int(treat_x - 60), int(treat_y - 80)), "BOBA TREAT DROPPED", bg_color=(245, 158, 11, 45), text_color=(251, 191, 36, 255), font_size=10)
                # Boba cup icon
                draw.rounded_rectangle([treat_x - 14, treat_y - 24, treat_x + 14, treat_y + 12], radius=4, fill=(245, 158, 11, 230))

            # Update & render companions
            for idx, comp in enumerate(companions):
                slug = comp["slug"]
                cels = shell_cels.get(slug, [])

                # Specific action animation overrides
                active_cel = None
                if slug == "cyber_ta":
                    if 10.0 <= t < 13.0 and ta_boba:
                        active_cel = ta_boba[f_idx % len(ta_boba)]
                    elif 13.0 <= t < 16.5 and ta_kiss:
                        active_cel = ta_kiss[f_idx % len(ta_kiss)]
                elif slug == "starlight_witch":
                    if 10.0 <= t < 13.0 and witch_eyes:
                        active_cel = witch_eyes[f_idx % len(witch_eyes)]
                    elif 13.0 <= t < 16.5 and witch_kiss:
                        active_cel = witch_kiss[f_idx % len(witch_kiss)]

                if not active_cel and cels:
                    active_cel = cels[f_idx % len(cels)]

                # Kinematic movement
                if not (slug == "cyber_ta" and 10.0 <= t < 16.5) and not (slug == "starlight_witch" and 10.0 <= t < 16.5):
                    comp["x"] += comp["vx"] * (1.0 / fps)
                    # Turn around at bounds
                    if comp["x"] < 200.0:
                        comp["x"] = 200.0
                        comp["vx"] = abs(comp["vx"])
                        comp["facing"] = 1
                    elif comp["x"] > 1700.0:
                        comp["x"] = 1700.0
                        comp["vx"] = -abs(comp["vx"])
                        comp["facing"] = 0
                elif show_treat and slug in ("cyber_ta", "starlight_witch"):
                    # Dash toward treat
                    target_x = treat_x - 60.0 if slug == "cyber_ta" else treat_x + 60.0
                    comp["x"] += (target_x - comp["x"]) * 0.08
                    comp["facing"] = 1 if comp["x"] < target_x else 0

                cx, cy = int(comp["x"]), int(comp["y"])

                # Floor contact shadow
                draw_contact_shadow(frame, (cx + 80, 920), radius_x=44, radius_y=12)

                # Render sprite
                if active_cel:
                    sprite_2x = active_cel.resize((active_cel.width * 2, active_cel.height * 2), Image.Resampling.NEAREST)
                    if comp["facing"] == 0:
                        sprite_2x = sprite_2x.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                    paste_rgba_safe(frame, sprite_2x, (cx, cy))

                # Hover pill badge above head
                grid_cell_x = int(comp["x"] // 160)
                grid_cell_y = int(comp["y"] // 160)
                draw_pill_badge(
                    frame,
                    (cx + 20, cy - 26),
                    f"#{idx + 1} Cell [{grid_cell_x}:{grid_cell_y}]",
                    bg_color=(15, 23, 42, 190),
                    text_color=(203, 213, 225, 240),
                    font_size=10,
                )

            # Floating kiss hearts / stars in Act 4 (13.5s - 16.5s)
            if 13.0 <= t < 16.5:
                for h_i in range(4):
                    ht = ((t - 13.0) * 1.8 + h_i * 0.3) % 1.0
                    hx = int(960 + math.sin(ht * 8.0 + h_i) * 60)
                    hy = int(720 - ht * 140)
                    h_alpha = int(255 * (1.0 - ht))
                    draw.text((hx, hy), "+", font=banner_font, fill=(244, 114, 182, h_alpha))

        else:
            # -----------------------------------------------------------------
            # ACT 5: 16-Shell "EVERY BODY" Synchronized Parade (16.5s - 20.0s)
            # -----------------------------------------------------------------
            parade_t = t - 16.5
            # Parade walk across stage from left to right
            parade_offset = parade_t * 220.0
            shell_spacing = 110.0

            for p_idx, slug in enumerate(TIER_A_SLUGS):
                cels = shell_cels.get(slug, [])
                if not cels:
                    continue

                # Staggered 2-row formation
                row = p_idx % 2
                base_x = -160.0 + (p_idx * shell_spacing) + parade_offset
                base_y = 660.0 + (row * 65.0)

                active_cel = cels[f_idx % len(cels)]
                sprite_2x = active_cel.resize((active_cel.width * 2, active_cel.height * 2), Image.Resampling.NEAREST)

                # Floor contact shadow
                draw_contact_shadow(frame, (int(base_x + 80), int(base_y + 175)), radius_x=36, radius_y=10, alpha=90)

                # Draw sprite
                paste_rgba_safe(frame, sprite_2x, (int(base_x), int(base_y)))

        # ---------------------------------------------------------------------
        # WRITE FRAME TO PIPE
        # ---------------------------------------------------------------------
        rgb_bytes = frame.convert("RGB").tobytes()
        encoder.write_frame_bytes(rgb_bytes)

        if progress_cb and f_idx % 60 == 0:
            progress_cb(f_idx, total_frames)
