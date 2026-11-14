"""
Video 1 Director: Single-Shell Core Lifecycle (`video1_lifecycle.py`)

Renders a 16.0s (960 frames @ 60 FPS) broadcast 1080p demonstration video of:
1. Awakening & Staging.
2. Window Title-Bar Sitting with harmonic physics.
3. Vertical Pill Tray with 'LIVE · SHARED WITH YOUR SHELL' privacy badge.
4. Inline Whisper Chat & Crown-Tracking Speech Cloud.
5. Snooze with Exponential Backoff and floating Zzz particles.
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


def render_video1_frames(
    encoder: FFmpegPipeEncoder,
    asset_mgr: DemoAssetManager,
    max_frames: Optional[int] = None,
    progress_cb: Optional[Callable[[int, int], None]] = None,
):
    fps = 60
    total_frames = max_frames if max_frames is not None else 16 * fps
    width, height = 1920, 1080

    bundle = asset_mgr.get("cyber_ta")
    if not bundle:
        raise RuntimeError("Asset bundle for 'cyber_ta' not found.")

    # Preload GIF frames
    idle_frames = bundle.get_gif_frames("idle")
    sleep_frames = bundle.get_gif_frames("sleep")
    climb_frames = bundle.get_gif_frames("climb")
    sit_frames = bundle.get_gif_frames("sit")
    cheer_frames = bundle.get_gif_frames("cheer")

    backdrop = create_studio_backdrop(width, height, theme="desktop")

    # Font definitions
    title_font = get_font("sans", 16, bold=True)
    body_font = get_font("sans", 13, bold=False)
    code_font = get_font("mono", 12, bold=False)
    clock_font = get_font("sans", 12, bold=True)

    # Pre-render top desktop status bar on base backdrop
    base_desktop = backdrop.copy()
    b_draw = ImageDraw.Draw(base_desktop)
    b_draw.rectangle([0, 0, width, 36], fill=(15, 23, 42, 220))
    b_draw.text((24, 9), "GhostShell OS", font=title_font, fill=(248, 250, 252, 240))
    b_draw.text((160, 11), "·  JNI SPSC 120Hz Engine  ·  Zero-Border Architecture", font=body_font, fill=(148, 163, 184, 200))
    b_draw.text((width - 180, 11), "60.00 FPS  ·  100%", font=clock_font, fill=(52, 211, 153, 230))

    # Pre-render window backdrop
    window_desktop = base_desktop.copy()
    w_draw = ImageDraw.Draw(window_desktop)
    win_rect = (620, 320, 1540, 860)
    draw_liquid_glass_card(
        window_desktop,
        win_rect,
        radius=18,
        blur_radius=24,
        tint_rgba=(15, 23, 42, 210),
        shadow_offset=(0, 16),
        shadow_blur=32,
        shadow_alpha=140,
    )
    w_draw.text((650, 338), "Companion Dashboard · Cyber Core", font=title_font, fill=(248, 250, 252, 230))
    draw_pill_badge(window_desktop, (1360, 335), "120Hz JNI SPSC", bg_color=(20, 184, 166, 35), text_color=(45, 212, 191, 255), font_size=11)

    draw_liquid_glass_card(window_desktop, (650, 390, 1060, 820), radius=12, blur_radius=12, tint_rgba=(30, 41, 59, 140))
    w_draw.text((670, 410), "Kinematics & Telemetry", font=title_font, fill=(226, 232, 240, 240))
    w_draw.text((670, 445), "Locomotion State: Walk (120Hz Semi-Implicit Euler)", font=code_font, fill=(148, 163, 184, 220))
    w_draw.text((670, 475), "Spatial Hash: Cell [4:1] (160px Uniform Directory)", font=code_font, fill=(148, 163, 184, 220))
    w_draw.text((670, 505), "DirectByteBuffer: 64B POD Cache-Line Aligned", font=code_font, fill=(148, 163, 184, 220))
    w_draw.text((670, 535), "Secondary Motion: Similarity MLS 5-Zone Locked", font=code_font, fill=(148, 163, 184, 220))

    draw_liquid_glass_card(window_desktop, (1080, 390, 1510, 820), radius=12, blur_radius=12, tint_rgba=(30, 41, 59, 140))
    w_draw.text((1100, 410), "Swarm & Safety Monitor", font=title_font, fill=(226, 232, 240, 240))
    w_draw.text((1100, 445), "Active Shell: Cyber TA (Tier A CC-BY-4.0)", font=code_font, fill=(45, 212, 191, 230))
    w_draw.text((1100, 475), "Privacy Guard: Local Loopback Endpoint Locked", font=code_font, fill=(148, 163, 184, 220))
    w_draw.text((1100, 505), "Budget Cap: Nano-USD Atomic Settlement", font=code_font, fill=(148, 163, 184, 220))
    w_draw.text((1100, 535), "Zero Borders: border: none !important (Enforced)", font=code_font, fill=(52, 211, 153, 230))


    for f_idx in range(total_frames):
        t = f_idx / fps

        # ---------------------------------------------------------------------
        # SCENE STATE LOGIC
        # ---------------------------------------------------------------------
        # Default shell state on floor
        shell_x = 480.0
        shell_y = 740.0
        cur_sprite = idle_frames[f_idx % len(idle_frames)] if idle_frames else None
        show_window = False
        show_tray = False
        show_chat = False
        show_speech = False
        show_snooze_zzz = False

        if t < 3.5:
            # 1. Awakening: sleeps, then rubs eyes and stands
            if t < 1.8:
                cur_sprite = sleep_frames[f_idx % len(sleep_frames)] if sleep_frames else cur_sprite
                shell_y = 780.0
            else:
                cur_sprite = idle_frames[f_idx % len(idle_frames)] if idle_frames else cur_sprite
                shell_y = 740.0
        elif t < 7.5:
            # 2. Window Title-Bar Sitting (3.5s - 7.5s)
            show_window = True
            # Transition from climbing to sitting on titlebar
            win_top = 320.0
            win_left = 640.0
            if t < 4.8:
                cur_sprite = climb_frames[f_idx % len(climb_frames)] if climb_frames else cur_sprite
                climb_prog = (t - 3.5) / 1.3
                shell_x = win_left - 30.0
                shell_y = 740.0 - climb_prog * 480.0
            else:
                cur_sprite = sit_frames[f_idx % len(sit_frames)] if sit_frames else cur_sprite
                shell_x = win_left + 140.0
                # Dangling harmonic spring physics
                dangle_offset = 2.0 * math.sin(t * 4.5)
                shell_y = win_top - 110.0 + dangle_offset
        elif t < 11.5:
            # 3. Vertical Pill Tray & Privacy Indicator (7.5s - 11.5s)
            show_window = True
            show_tray = True
            cur_sprite = sit_frames[f_idx % len(sit_frames)] if sit_frames else cur_sprite
            shell_x = 780.0
            shell_y = 320.0 - 110.0 + 1.5 * math.sin(t * 3.5)
        elif t < 14.5:
            # 4. Inline Whisper Chat & Speech Cloud (11.5s - 14.5s)
            show_window = True
            show_tray = True
            show_chat = True
            show_speech = True
            cur_sprite = cheer_frames[f_idx % len(cheer_frames)] if cheer_frames else cur_sprite
            shell_x = 780.0
            shell_y = 320.0 - 110.0
        else:
            # 5. Snooze & Exponential Backoff (14.5s - 16.0s)
            show_window = True
            show_snooze_zzz = True
            cur_sprite = sleep_frames[f_idx % len(sleep_frames)] if sleep_frames else cur_sprite
            shell_x = 780.0
            shell_y = 320.0 - 80.0

        # Select pre-rendered backdrop
        frame = window_desktop.copy() if show_window else base_desktop.copy()
        draw = ImageDraw.Draw(frame)

        if t < 3.5:
            # Radial bloom under waking companion
            aura_radius = int(60 + 20 * math.sin(t * 3.0))
            draw_radial_aura(frame, (int(shell_x + 80), int(shell_y + 110)), radius=aura_radius, color_rgba=(20, 184, 166, 45))
            draw_contact_shadow(frame, (int(shell_x + 80), 920), radius_x=48, radius_y=12)

        # ---------------------------------------------------------------------
        # DRAW CHARACTER SPRITE
        # ---------------------------------------------------------------------
        if cur_sprite:
            # Scale 2x for broadcast sharpness
            scaled_w = cur_sprite.width * 2
            scaled_h = cur_sprite.height * 2
            sprite_2x = cur_sprite.resize((scaled_w, scaled_h), Image.Resampling.NEAREST)
            paste_rgba_safe(frame, sprite_2x, (int(shell_x), int(shell_y)))

        # ---------------------------------------------------------------------
        # DRAW VERTICAL PILL TRAY & PRIVACY BADGE (L4/L6 Chrome)
        # ---------------------------------------------------------------------
        if show_tray:
            tray_x = int(shell_x + 180)
            tray_y = int(shell_y - 20)
            tray_rect = (tray_x, tray_y, tray_x + 220, tray_y + 240)
            draw_liquid_glass_card(
                frame,
                tray_rect,
                radius=16,
                blur_radius=24,
                tint_rgba=(15, 23, 42, 225),
                shadow_offset=(0, 10),
                shadow_blur=24,
            )

            # Prominent mint-green privacy badge
            draw_pill_badge(
                frame,
                (tray_x + 12, tray_y + 14),
                "LIVE · SHARED WITH YOUR SHELL",
                bg_color=(20, 184, 166, 35),
                text_color=(45, 212, 191, 255),
                dot_color=(52, 211, 153, 255),
                font_size=10,
            )

            # Action pills
            actions = ["[Vision]", "[Chat]", "[Snooze]", "[Settings]"]
            for a_idx, act in enumerate(actions):
                ay = tray_y + 50 + a_idx * 42
                is_active = (act == "[Chat]" and show_chat) or (act == "[Snooze]" and show_snooze_zzz)
                bg_col = (20, 184, 166, 120) if is_active else (30, 41, 59, 160)
                txt_col = (255, 255, 255, 255) if is_active else (226, 232, 240, 230)
                draw_pill_badge(frame, (tray_x + 16, ay), act, bg_color=bg_col, text_color=txt_col, font_size=12, padding_x=16, padding_y=6)

        # ---------------------------------------------------------------------
        # DRAW INLINE WHISPER CHAT & SPEECH CLOUD (L2 Chrome)
        # ---------------------------------------------------------------------
        if show_chat and show_speech:
            # Crown-tracking speech cloud with beak
            speech_x = int(shell_x - 340)
            speech_y = int(shell_y - 120)
            speech_rect = (speech_x, speech_y, speech_x + 360, speech_y + 90)
            draw_liquid_glass_card(
                frame,
                speech_rect,
                radius=14,
                blur_radius=20,
                tint_rgba=(15, 23, 42, 230),
                shadow_offset=(0, 8),
                shadow_blur=18,
            )
            draw.text((speech_x + 16, speech_y + 16), "Cyber TA:", font=title_font, fill=(45, 212, 191, 255))
            draw.text((speech_x + 16, speech_y + 42), "All 16 Tier A shells ready!", font=body_font, fill=(248, 250, 252, 240))
            draw.text((speech_x + 16, speech_y + 62), "JNI SPSC triple-buffer locked at 120Hz.", font=code_font, fill=(148, 163, 184, 230))

            # Floating Whisper input composer (308px width)
            chat_box_x = int(shell_x - 200)
            chat_box_y = int(shell_y + 170)
            chat_box_rect = (chat_box_x, chat_box_y, chat_box_x + 308, chat_box_y + 48)
            draw_liquid_glass_card(
                frame,
                chat_box_rect,
                radius=12,
                blur_radius=16,
                tint_rgba=(15, 23, 42, 240),
            )
            # Simulated typing animation
            query_full = "Summarize active system status..."
            chars_typed = min(len(query_full), int((t - 11.5) * 16))
            draw.text((chat_box_x + 16, chat_box_y + 14), query_full[:chars_typed], font=body_font, fill=(226, 232, 240, 240))

        # ---------------------------------------------------------------------
        # SNOOZE ZZZ DRIFT & EXPONENTIAL BACKOFF BADGE
        # ---------------------------------------------------------------------
        if show_snooze_zzz:
            for z_i in range(3):
                z_t = ((t - 14.5) * 1.5 + z_i * 0.35) % 1.0
                zx = int(shell_x + 120 + z_i * 24 + math.sin(z_t * 6.0) * 12)
                zy = int(shell_y - 20 - z_t * 80)
                z_alpha = int(255 * (1.0 - z_t))
                draw.text((zx, zy), "Z", font=title_font, fill=(148, 163, 184, z_alpha))

            draw_pill_badge(
                frame,
                (int(shell_x + 20), int(shell_y + 140)),
                "SNOOZED · 10m backoff",
                bg_color=(245, 158, 11, 40),
                text_color=(251, 191, 36, 255),
                font_size=11,
            )

        # ---------------------------------------------------------------------
        # WRITE FRAME TO PIPE
        # ---------------------------------------------------------------------
        rgb_bytes = frame.convert("RGB").tobytes()
        encoder.write_frame_bytes(rgb_bytes)

        if progress_cb and f_idx % 60 == 0:
            progress_cb(f_idx, total_frames)
