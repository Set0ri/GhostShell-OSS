#!/usr/bin/env python3
"""
Generate compact, high-clarity animated GIFs showcasing GhostShell Desktop Mode
multi-shell group behaviors using the original IP companion shells.

Outputs into docs/media/screenshots/:
  1. live_group_stack_tower.gif   - 4-shell Companion Tower Stack (base + 3 riders + dismount)
  2. live_group_sprint_race.gif   - 4-shell Taskbar Sprint Race with finish-line podium
  3. live_group_leapfrog.gif      - 3-shell Alternating Parabolic Leapfrog Relay
  4. live_orbi_twins_group.gif    - Orbi Pink & Navy synchronized 3-stage showcase

Also updates docs/media/screenshots/manifest.json with sha256, dimensions,
byte size, and rgb_stddev for each generated asset.

Usage:
  python scripts/visual/generate_group_behavior_gifs.py
  python scripts/visual/generate_group_behavior_gifs.py --qa-sheet /path/to/qa_sheet.png
"""

from __future__ import annotations

import argparse
import json
import math
import subprocess
import sys
import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Callable, Dict, List, Optional, Sequence, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from scripts.visual.optimize_and_verify import compute_rgb_stddev, sha256_file  # noqa: E402
from tools.demo_video.asset_loader import CharacterAssetBundle  # noqa: E402
from tools.demo_video.liquid_glass import (  # noqa: E402
    draw_contact_shadow,
    draw_pill_badge,
    get_font,
    paste_rgba_safe,
)

GALLERY_DIR = REPO_ROOT / "docs" / "media" / "screenshots"
MANIFEST_PATH = GALLERY_DIR / "manifest.json"
CHARACTERS_DIR = REPO_ROOT / "assets" / "characters"

STAGE_W = 760
STAGE_H = 340
FLOOR_Y = 296
FPS = 11
N_FRAMES = 34
MAX_GIF_BYTES = 185 * 1024


@dataclass(frozen=True)
class PreparedSprite:
    """Scaled sprite frame with precomputed tight alpha bounding anchors."""

    image: Image.Image
    feet_x: int
    feet_y: int
    head_y: int
    vis_w: int
    vis_h: int


class SpriteLibrary:
    """Loads, uniformly scales, and caches unmodified base character GIF frames."""

    def __init__(self, chars_dir: Path) -> None:
        self._chars_dir = chars_dir
        self._bundles: Dict[str, CharacterAssetBundle] = {}
        self._raw_cache: Dict[Tuple[str, str], List[Image.Image]] = {}
        self._scale_cache: Dict[Tuple[str, int], float] = {}
        self._prepared_cache: Dict[Tuple[str, str, int, int, bool], PreparedSprite] = {}

    def _bundle(self, slug: str) -> CharacterAssetBundle:
        if slug not in self._bundles:
            self._bundles[slug] = CharacterAssetBundle(slug, self._chars_dir / slug)
        return self._bundles[slug]

    def _raw_frames(self, slug: str, action: str) -> List[Image.Image]:
        key = (slug, action)
        if key not in self._raw_cache:
            frames = self._bundle(slug).get_gif_frames(action)
            if not frames:
                raise FileNotFoundError(f"Missing or empty sprite frames for {slug}/{action}.gif")
            self._raw_cache[key] = frames
        return self._raw_cache[key]

    @staticmethod
    def _tight_bbox(img: Image.Image, alpha_threshold: int = 20) -> Tuple[int, int, int, int]:
        alpha = np.array(img.getchannel("A"))
        ys, xs = np.where(alpha > alpha_threshold)
        if len(xs) == 0 or len(ys) == 0:
            return (0, 0, img.width, img.height)
        return (int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)

    def _character_scale(self, slug: str, target_stand_h: int) -> float:
        key = (slug, target_stand_h)
        if key not in self._scale_cache:
            for ref_action in ("walk", "idle", "sit", "cheer"):
                if (self._chars_dir / slug / f"{ref_action}.gif").exists():
                    frames = self._raw_frames(slug, ref_action)
                    heights = []
                    for fr in frames[: min(6, len(frames))]:
                        _, y0, _, y1 = self._tight_bbox(fr)
                        heights.append(max(1, y1 - y0))
                    med_h = float(np.median(heights))
                    self._scale_cache[key] = target_stand_h / med_h
                    break
            else:
                raise FileNotFoundError(f"No reference sprite found for {slug}")
        return self._scale_cache[key]

    def get_frame(
        self,
        slug: str,
        action: str,
        frame_idx: int,
        target_stand_h: int,
        facing_right: bool,
    ) -> PreparedSprite:
        """
        Return a cached PreparedSprite scaled uniformly to the character's canonical
        standing scale. Native Desktop 1.0 sprites face left, so flip horizontally
        only when facing_right is True.
        """
        raw_list = self._raw_frames(slug, action)
        local_idx = (frame_idx * 2) % len(raw_list)
        key = (slug, action, local_idx, target_stand_h, facing_right)
        if key in self._prepared_cache:
            return self._prepared_cache[key]

        scale = self._character_scale(slug, target_stand_h)
        src = raw_list[local_idx]
        if facing_right:
            src = src.transpose(Image.Transpose.FLIP_LEFT_RIGHT)

        new_w = max(1, int(round(src.width * scale)))
        new_h = max(1, int(round(src.height * scale)))
        scaled = src.resize((new_w, new_h), Image.Resampling.LANCZOS)

        bx0, by0, bx1, by1 = self._tight_bbox(scaled)
        prepared = PreparedSprite(
            image=scaled,
            feet_x=(bx0 + bx1) // 2,
            feet_y=by1,
            head_y=by0,
            vis_w=max(1, bx1 - bx0),
            vis_h=max(1, by1 - by0),
        )
        self._prepared_cache[key] = prepared
        return prepared


def draw_soft_aura(
    img: Image.Image,
    center_xy: Tuple[int, int],
    radius: int = 38,
    color_rgba: Tuple[int, int, int, int] = (45, 212, 191, 45),
) -> None:
    """Draw a padded radial glow so Gaussian blur never clips to a square bounding box."""
    cx, cy = center_xy
    blur_r = max(4, radius // 2)
    pad = blur_r * 2
    size = radius * 2 + pad * 2
    aura = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(aura)
    draw.ellipse([pad, pad, size - pad, size - pad], fill=color_rgba)
    blurred = aura.filter(ImageFilter.GaussianBlur(blur_r))
    ox = cx - size // 2
    oy = cy - size // 2
    crop_x0 = max(0, -ox)
    crop_y0 = max(0, -oy)
    crop_x1 = min(size, img.width - ox)
    crop_y1 = min(size, img.height - oy)
    if crop_x1 > crop_x0 and crop_y1 > crop_y0:
        piece = blurred.crop((crop_x0, crop_y0, crop_x1, crop_y1))
        img.alpha_composite(piece, (max(0, ox), max(0, oy)))


def draw_frosted_window(
    base_img: Image.Image,
    rect: Tuple[int, int, int, int],
    radius: int = 14,
    blur_radius: int = 16,
    tint_rgba: Tuple[int, int, int, int] = (17, 25, 43, 185),
) -> None:
    """
    Composite a translucent zero-border liquid-glass surface strictly via alpha_composite
    so base_img remains opaque (A=255) everywhere with zero sheen overwrite artifacts.
    """
    x0, y0, x1, y1 = rect
    w, h = x1 - x0, y1 - y0
    if w <= 0 or h <= 0:
        return

    # 1. Soft drop shadow (no borders)
    pad = 32
    shadow_layer = Image.new("RGBA", (w + pad * 2, h + pad * 2), (0, 0, 0, 0))
    ImageDraw.Draw(shadow_layer).rounded_rectangle(
        [pad, pad, pad + w, pad + h],
        radius=radius,
        fill=(0, 0, 0, 95),
    )
    shadow_layer = shadow_layer.filter(ImageFilter.GaussianBlur(14))
    sx = x0 - pad
    sy = y0 + 8 - pad
    cx0, cy0 = max(0, -sx), max(0, -sy)
    cx1, cy1 = min(shadow_layer.width, base_img.width - sx), min(shadow_layer.height, base_img.height - sy)
    if cx1 > cx0 and cy1 > cy0:
        base_img.alpha_composite(shadow_layer.crop((cx0, cy0, cx1, cy1)), (max(0, sx), max(0, sy)))

    # 2. Blurred backdrop patch
    patch = base_img.crop((x0, y0, x1, y1)).convert("RGB")
    if blur_radius > 0:
        sw, sh = max(1, w // 4), max(1, h // 4)
        patch = patch.resize((sw, sh), Image.Resampling.BILINEAR)
        patch = patch.filter(ImageFilter.GaussianBlur(max(1, blur_radius // 4)))
        patch = patch.resize((w, h), Image.Resampling.BICUBIC)
    patch_rgba = patch.convert("RGBA")

    # 3. Translucent dark obsidian tint + gentle top sheen via alpha_composite
    tint_layer = Image.new("RGBA", (w, h), tint_rgba)
    glass = Image.alpha_composite(patch_rgba, tint_layer)
    sheen_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    ImageDraw.Draw(sheen_layer).rounded_rectangle(
        [0, 0, w, 26],
        radius=radius,
        fill=(255, 255, 255, 16),
    )
    glass = Image.alpha_composite(glass, sheen_layer)

    # 4. Rounded corner mask onto temporary RGBA layer -> alpha_composite onto base_img
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, w, h], radius=radius, fill=255)
    card_rgba = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    card_rgba.paste(glass, (0, 0), mask)
    base_img.alpha_composite(card_rgba, (x0, y0))


def draw_sprite_at_feet(
    canvas: Image.Image,
    sprite: PreparedSprite,
    world_x: int,
    feet_y: int,
    shadow_y: Optional[int] = None,
    shadow_alpha: int = 105,
    shadow_rx: Optional[int] = None,
    aura_rgba: Optional[Tuple[int, int, int, int]] = None,
) -> Tuple[int, int]:
    """
    Blit a PreparedSprite so its bottommost opaque foot pixels land exactly at (world_x, feet_y).
    Returns (world_x, sprite_top_y_in_canvas) for vertical carrier stacking.
    """
    paste_x = int(round(world_x - sprite.feet_x))
    paste_y = int(round(feet_y - sprite.feet_y))
    top_y = paste_y + sprite.head_y

    if shadow_y is not None and shadow_alpha > 0:
        rx = shadow_rx if shadow_rx is not None else max(16, int(sprite.vis_w * 0.42))
        draw_contact_shadow(
            canvas,
            (int(round(world_x)), int(round(shadow_y))),
            radius_x=rx,
            radius_y=max(5, rx // 4),
            alpha=shadow_alpha,
        )

    if aura_rgba is not None:
        center_y = (top_y + feet_y) // 2
        draw_soft_aura(canvas, (int(round(world_x)), center_y), radius=34, color_rgba=aura_rgba)

    src = sprite.image
    if paste_x < 0 or paste_y < 0 or paste_x + src.width > canvas.width or paste_y + src.height > canvas.height:
        cx0 = max(0, -paste_x)
        cy0 = max(0, -paste_y)
        cx1 = min(src.width, canvas.width - paste_x)
        cy1 = min(src.height, canvas.height - paste_y)
        if cx1 > cx0 and cy1 > cy0:
            cropped = src.crop((cx0, cy0, cx1, cy1))
            canvas.alpha_composite(cropped, (max(0, paste_x), max(0, paste_y)))
    else:
        paste_rgba_safe(canvas, src, (paste_x, paste_y))

    return (int(round(world_x)), top_y)


def build_desktop_backdrop(
    left_badge: str,
    right_badge: str,
    accent_rgb: Tuple[int, int, int] = (45, 212, 191),
    editor_lines: Optional[Sequence[Tuple[str, Tuple[int, int, int, int]]]] = None,
) -> Image.Image:
    """
    Render the static 760x340 Desktop Mode stage:
      - Smooth obsidian wallpaper with soft radial blooms
      - Frosted zero-border workspace window (`ghostshell-workspace — swarm_coordinator.rs`)
      - Zero-border Windows taskbar grounded at FLOOR_Y = 296..340
      - Top liquid-glass status pill badges
    """
    img = Image.new("RGBA", (STAGE_W, STAGE_H), (11, 15, 25, 255))

    # Smooth vertical obsidian gradient (noise-free for clean GIF frame diffing)
    top_col = np.array([10, 15, 28], dtype=np.float32)
    bot_col = np.array([16, 24, 44], dtype=np.float32)
    ys = np.linspace(0.0, 1.0, STAGE_H)[:, None]
    grad = (top_col * (1.0 - ys) + bot_col * ys).astype(np.uint8)
    grad_img = Image.fromarray(np.tile(grad[:, None, :], (1, STAGE_W, 1)), mode="RGB").convert("RGBA")
    img.paste(grad_img, (0, 0))

    # Soft desktop aura glows so frosted glass picks up subtle depth
    draw_soft_aura(img, (200, 145), radius=170, color_rgba=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 42))
    draw_soft_aura(img, (570, 195), radius=155, color_rgba=(99, 102, 241, 40))

    # Frosted workspace card behind companions (keeps base canvas strictly A=255)
    draw_frosted_window(img, (38, 38, STAGE_W - 38, FLOOR_Y - 22), radius=14, blur_radius=16, tint_rgba=(16, 23, 40, 188))

    # Draw text/chrome via RGBA overlay -> alpha_composite cleanly
    overlay = Image.new("RGBA", (STAGE_W, STAGE_H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)

    dot_y = 48
    for idx, col in enumerate([(244, 114, 182, 210), (250, 204, 21, 210), (52, 211, 153, 210)]):
        dx = 54 + idx * 14
        draw.ellipse([dx, dot_y, dx + 7, dot_y + 7], fill=col)

    font_title = get_font("sans", 11, bold=True)
    font_code = get_font("mono", 11, bold=False)
    draw.text((104, 45), "ghostshell-workspace  -  swarm_coordinator.rs", font=font_title, fill=(148, 163, 184, 215))

    default_lines: List[Tuple[str, Tuple[int, int, int, int]]] = [
        ("pub fn tick_group_behavior(&mut self, dt_ms: u64) {", (165, 180, 252, 165)),
        ("    match self.active_mode {", (148, 163, 184, 130)),
        ("        GroupMode::StackTower(order) => self.align_stack_tethers(),", (94, 234, 212, 160)),
        ("        GroupMode::SprintRace(lanes) => self.advance_taskbar_dash(dt_ms),", (125, 211, 252, 155)),
        ("        GroupMode::LeapFrog(relay)   => self.step_parabolic_vault(dt_ms),", (196, 181, 253, 155)),
        ("        GroupMode::OrbiPair(stage)   => self.sync_twin_timeline(stage),", (249, 168, 212, 160)),
        ("    }", (148, 163, 184, 130)),
        ("}", (165, 180, 252, 165)),
    ]
    code_lines = list(editor_lines) if editor_lines is not None else default_lines
    for idx, (line, color) in enumerate(code_lines):
        draw.text((58, 72 + idx * 19), line, font=font_code, fill=color)
    img.alpha_composite(overlay)

    # Zero-border Windows Desktop Taskbar occupying y=FLOOR_Y..STAGE_H
    taskbar = Image.new("RGBA", (STAGE_W, STAGE_H - FLOOR_Y), (9, 13, 24, 238))
    t_draw = ImageDraw.Draw(taskbar)
    t_draw.rectangle([0, 0, STAGE_W, 2], fill=(255, 255, 255, 20))

    t_draw.rounded_rectangle([16, 10, 112, 34], radius=10, fill=(255, 255, 255, 18))
    t_draw.ellipse([25, 18, 33, 26], fill=(45, 212, 191, 245))
    t_draw.text((40, 15), "Desktop 1.0", font=get_font("sans", 11, bold=True), fill=(226, 232, 240, 230))

    dock_colors = [
        (56, 189, 248, 195),
        (99, 102, 241, 195),
        (45, 212, 191, 235),
        (244, 114, 182, 195),
        (251, 191, 36, 190),
    ]
    start_dock_x = STAGE_W // 2 - (len(dock_colors) * 28) // 2
    for i, col in enumerate(dock_colors):
        px = start_dock_x + i * 28
        t_draw.rounded_rectangle([px, 11, px + 22, 33], radius=6, fill=(255, 255, 255, 20))
        t_draw.rounded_rectangle([px + 5, 16, px + 17, 28], radius=3, fill=col)
        if i == 2:
            t_draw.rounded_rectangle([px + 6, 36, px + 16, 39], radius=2, fill=(45, 212, 191, 245))

    t_draw.text((STAGE_W - 72, 15), "10:42 PM", font=get_font("sans", 11, bold=False), fill=(148, 163, 184, 215))
    img.alpha_composite(taskbar, (0, FLOOR_Y))

    # Floating header badges (zero border)
    draw_pill_badge(
        img,
        (38, 8),
        left_badge,
        bg_color=(15, 23, 42, 224),
        text_color=(241, 245, 249, 255),
        dot_color=(accent_rgb[0], accent_rgb[1], accent_rgb[2], 255),
        font_size=11,
        padding_x=10,
        padding_y=4,
    )

    if right_badge:
        rb_font = get_font("sans", 10, bold=True)
        bb = rb_font.getbbox(right_badge)
        approx_w = (bb[2] - bb[0]) + 28
        draw_pill_badge(
            img,
            (STAGE_W - 38 - approx_w, 8),
            right_badge,
            bg_color=(15, 23, 42, 205),
            text_color=(148, 163, 184, 245),
            dot_color=None,
            font_size=10,
            padding_x=10,
            padding_y=4,
        )

    return img


def ease_in_out(t: float) -> float:
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def render_stack_tower_frames(lib: SpriteLibrary) -> List[Image.Image]:
    """4-shell IP Companion Tower Stack: ghostshell base + orbi_pink + orbi_navy + ghostshell_ghost."""
    base_bg = build_desktop_backdrop(
        "Group Stack Tower · 4 IP Shells",
        "Base: ghostshell + 3 Riders",
        accent_rgb=(45, 212, 191),
    )
    stand_h = 54
    frames: List[Image.Image] = []

    for f in range(N_FRAMES):
        canvas = base_bg.copy()

        # Timeline (34 frames @ 11 fps = 3.09s):
        # 0..5   : Staggered hop-on assembly onto ghostshell at x=235
        # 6..21  : Carrying 4-shell parade walk right (x: 235 -> 495)
        # 22..26 : Pause & top cheer at x=495
        # 27..33 : Graceful dismount hops onto taskbar floor y=FLOOR_Y
        if f < 6:
            base_x = 235.0
            base_action = "idle"
            facing_right = True
            sway_base = 0.0
        elif f < 22:
            t = ease_in_out((f - 6) / 15.0)
            base_x = 235.0 + 260.0 * t
            base_action = "walk"
            facing_right = True
            sway_base = math.sin((f - 6) * 0.95) * 2.0
        elif f < 27:
            base_x = 495.0
            base_action = "cheer"
            facing_right = True
            sway_base = math.sin((f - 22) * 0.9) * 1.0
        else:
            base_x = 495.0
            base_action = "cheer" if f < 31 else "idle"
            facing_right = True
            sway_base = 0.0

        base_spr = lib.get_frame("ghostshell", base_action, f, stand_h, facing_right)
        _, tier0_top = draw_sprite_at_feet(
            canvas,
            base_spr,
            int(round(base_x)),
            FLOOR_Y,
            shadow_y=FLOOR_Y,
            shadow_alpha=115,
            shadow_rx=26,
        )

        riders = [
            ("orbi_pink", "sit", 1, -2.0, 415.0),
            ("orbi_navy", "sit", 3, 2.0, 575.0),
            ("ghostshell_ghost", "cheer", 5, 0.0, 340.0),
        ]

        prev_top = tier0_top
        for tier_idx, (slug, stack_action, join_frame, rest_x_offset, dismount_x) in enumerate(riders, start=1):
            if f < join_frame:
                wait_x = 128.0 + (tier_idx - 1) * 40.0
                prog = f / float(max(1, join_frame))
                rx = wait_x + (base_x - wait_x) * (prog ** 1.2)
                arc = math.sin(prog * math.pi) * (32 + tier_idx * 16)
                ry = int(round(FLOOR_Y - arc - prog * (FLOOR_Y - (prev_top + 10))))
                act = "jump" if prog > 0.2 else "idle"
                spr = lib.get_frame(slug, act, f, stand_h, True)
                _, top_y = draw_sprite_at_feet(
                    canvas,
                    spr,
                    int(round(rx)),
                    ry,
                    shadow_y=FLOOR_Y if arc < 12 else None,
                    shadow_alpha=68,
                )
                prev_top = min(prev_top, top_y)
            elif f < 27:
                sway = sway_base * (1.0 + tier_idx * 0.45) + rest_x_offset * 0.3
                spr = lib.get_frame(slug, stack_action, f + tier_idx * 2, stand_h, facing_right)
                perch_y = prev_top + 10
                _, top_y = draw_sprite_at_feet(
                    canvas,
                    spr,
                    int(round(base_x + sway)),
                    perch_y,
                    shadow_y=None,
                )
                prev_top = top_y
            else:
                d_start = 27 + (tier_idx - 1)
                if f < d_start:
                    spr = lib.get_frame(slug, stack_action, f, stand_h, facing_right)
                    _, top_y = draw_sprite_at_feet(canvas, spr, int(round(base_x)), prev_top + 10)
                    prev_top = top_y
                else:
                    d_len = 5.0
                    p = min(1.0, (f - d_start) / d_len)
                    start_y = prev_top + 10
                    rx = base_x + (dismount_x - base_x) * ease_in_out(p)
                    ry = start_y * (1.0 - p) + FLOOR_Y * p - math.sin(p * math.pi) * 46.0
                    if p >= 0.99:
                        act = "cheer"
                        spr_facing = dismount_x < base_x
                    elif p > 0.45:
                        act = "fall"
                        spr_facing = dismount_x > base_x
                    else:
                        act = "jump"
                        spr_facing = dismount_x > base_x
                    spr = lib.get_frame(slug, act, f, stand_h, spr_facing)
                    draw_sprite_at_feet(
                        canvas,
                        spr,
                        int(round(rx)),
                        int(round(ry)),
                        shadow_y=FLOOR_Y if p > 0.6 else None,
                        shadow_alpha=int(95 * p),
                    )

        frames.append(canvas)
    return frames


def render_sprint_race_frames(lib: SpriteLibrary) -> List[Image.Image]:
    """4-shell Sprint Race across the Windows taskbar: ghostshell, cyber_ta, ignis, starlight_witch."""
    base_bg = build_desktop_backdrop(
        "Taskbar Sprint Race · 4 IP Shells",
        "Finish Line Dash + Podium",
        accent_rgb=(56, 189, 248),
    )
    stand_h = 62
    frames: List[Image.Image] = []

    # Clean translucent finish ribbon post near x=626
    ribbon_overlay = Image.new("RGBA", (STAGE_W, STAGE_H), (0, 0, 0, 0))
    r_draw = ImageDraw.Draw(ribbon_overlay)
    r_draw.rounded_rectangle([626, FLOOR_Y - 122, 630, FLOOR_Y], radius=2, fill=(56, 189, 248, 130))
    r_draw.ellipse([622, FLOOR_Y - 128, 634, FLOOR_Y - 116], fill=(52, 211, 153, 215))
    base_bg.alpha_composite(ribbon_overlay)

    racers = [
        ("starlight_witch", -3, 118.0, 470.0, 1.05, "sit", 25),
        ("cyber_ta", -1, 108.0, 528.0, 0.92, "idle", 23),
        ("ignis", 1, 98.0, 584.0, 0.72, "cheer", 21),
        ("ghostshell", 3, 90.0, 646.0, 1.18, "cheer", 20),
    ]

    for f in range(N_FRAMES):
        canvas = base_bg.copy()

        for slug, lane_y, x0, x1, power, fin_act, fin_f in racers:
            if f < 2:
                x = x0
                action = "idle"
                aura = None
            elif f < fin_f:
                t = (f - 2) / float(fin_f - 2)
                prog = ease_in_out(t ** power)
                x = x0 + (x1 - x0) * prog
                action = "dash" if (f % 5 < 3) else "run"
                aura = (56, 189, 248, 32) if slug == "ghostshell" and t > 0.6 else None
            else:
                x = x1
                action = fin_act
                aura = (250, 204, 21, 48) if slug == "ghostshell" else None

            spr = lib.get_frame(slug, action, f, stand_h, facing_right=True)
            draw_sprite_at_feet(
                canvas,
                spr,
                int(round(x)),
                FLOOR_Y + lane_y,
                shadow_y=FLOOR_Y + lane_y,
                shadow_alpha=100,
                aura_rgba=aura,
            )

            if slug == "ghostshell" and f >= fin_f:
                draw_pill_badge(
                    canvas,
                    (int(round(x)) - 22, FLOOR_Y - stand_h - 32),
                    "#1 WIN",
                    bg_color=(16, 185, 129, 230),
                    text_color=(255, 255, 255, 255),
                    dot_color=None,
                    font_size=10,
                    padding_x=7,
                    padding_y=3,
                )

        frames.append(canvas)
    return frames


def render_leapfrog_frames(lib: SpriteLibrary) -> List[Image.Image]:
    """3-shell Alternating Parabolic Leapfrog Relay: ghostshell, vesper, kaori."""
    base_bg = build_desktop_backdrop(
        "Leapfrog Relay · 3 IP Shells",
        "Parabolic Vaults on Taskbar",
        accent_rgb=(167, 139, 250),
    )
    stand_h = 64
    frames: List[Image.Image] = []

    for f in range(N_FRAMES):
        canvas = base_bg.copy()

        # Coordinates across 3 alternating vaults (34 frames @ 11 fps):
        # 0..1   : Ready poise
        # 2..9   : Vault 1 — vesper crouches at 250; ghostshell leaps 140 -> 355
        # 10..17 : Vault 2 — ghostshell crouches at 355; vesper leaps 250 -> 438
        # 18..25 : Vault 3 — kaori crouches at 510; vesper leaps 438 -> 605
        # 26..33 : Synchronized celebration cheer grounded at 355, 510, 605
        if f < 17:
            kaori_x = 465.0 + 45.0 * ease_in_out(f / 16.0)
            kaori_y = float(FLOOR_Y)
            kaori_act = "walk" if f >= 2 else "idle"
        elif f < 26:
            kaori_x = 510.0
            kaori_y = float(FLOOR_Y)
            kaori_act = "sit"
        else:
            kaori_x = 510.0
            kaori_y = float(FLOOR_Y)
            kaori_act = "cheer"

        if f < 2:
            gs_x, gs_y, gs_act = 140.0, float(FLOOR_Y), "idle"
        elif f <= 9:
            p = (f - 2) / 7.0
            gs_x = 140.0 + (355.0 - 140.0) * p
            gs_y = FLOOR_Y - math.sin(p * math.pi) * 88.0
            gs_act = "jump" if p < 0.5 else "fall"
        elif f < 18:
            gs_x, gs_y, gs_act = 355.0, float(FLOOR_Y), "sit"
        else:
            gs_x, gs_y, gs_act = 355.0, float(FLOOR_Y), "cheer"

        if f < 10:
            vs_x, vs_y, vs_act = 250.0, float(FLOOR_Y), "sit" if f >= 1 else "idle"
        elif f <= 17:
            p = (f - 10) / 7.0
            vs_x = 250.0 + (438.0 - 250.0) * p
            vs_y = FLOOR_Y - math.sin(p * math.pi) * 88.0
            vs_act = "jump" if p < 0.5 else "fall"
        elif f <= 25:
            p = (f - 18) / 7.0
            vs_x = 438.0 + (605.0 - 438.0) * p
            vs_y = FLOOR_Y - math.sin(p * math.pi) * 84.0
            vs_act = "jump" if p < 0.5 else "fall"
        else:
            vs_x, vs_y, vs_act = 605.0, float(FLOOR_Y), "cheer"

        entities = [
            ("kaori", kaori_x, kaori_y, kaori_act),
            ("ghostshell", gs_x, gs_y, gs_act),
            ("vesper", vs_x, vs_y, vs_act),
        ]
        entities.sort(key=lambda item: -item[2])

        for slug, ex, ey, act in entities:
            alt = FLOOR_Y - ey
            sh_alpha = max(35, int(110 - alt * 0.65))
            sh_rx = max(14, int(24 - alt * 0.08))
            spr = lib.get_frame(slug, act, f, stand_h, facing_right=True)
            draw_sprite_at_feet(
                canvas,
                spr,
                int(round(ex)),
                int(round(ey)),
                shadow_y=FLOOR_Y,
                shadow_alpha=sh_alpha,
                shadow_rx=sh_rx,
            )

        frames.append(canvas)
    return frames


def render_orbi_twins_frames(lib: SpriteLibrary) -> List[Image.Image]:
    """2-shell Orbi Twins synchronized 3-stage showcase: Snow Day, Binary Orbit, Raincloud Comfort."""
    base_bg = build_desktop_backdrop(
        "Orbi Twins · Synchronized",
        "orbi_pink + orbi_navy",
        accent_rgb=(244, 114, 182),
    )
    stand_h = 64
    frames: List[Image.Image] = []

    stage_labels = [
        ("1/3  Snow Day Flurry", (56, 189, 248, 220)),
        ("2/3  Binary Orbit Dance", (167, 139, 250, 220)),
        ("3/3  Raincloud Comfort", (244, 114, 182, 220)),
    ]

    for f in range(N_FRAMES):
        canvas = base_bg.copy()
        fx_layer = Image.new("RGBA", (STAGE_W, STAGE_H), (0, 0, 0, 0))
        fx_draw = ImageDraw.Draw(fx_layer)

        if f < 12:
            stage_idx = 0
            pink_x, pink_y, pink_act, pink_right = 295.0, float(FLOOR_Y), "snow_day_custom", True
            navy_x, navy_y, navy_act, navy_right = 465.0, float(FLOOR_Y), "snow_day_custom", False

            # Localized snowfall around the twins (keeps GIF diff rectangles tight)
            for s in range(6):
                sx = 255 + ((s * 43 + f * 7) % 245)
                sy = 165 + ((s * 29 + f * 11) % 115)
                r = 2 if s % 2 else 3
                fx_draw.ellipse([sx, sy, sx + r, sy + r], fill=(224, 242, 254, 185))

        elif f < 23:
            stage_idx = 1
            local_f = f - 12
            angle = (local_f / 11.0) * (2.0 * math.pi)
            cx, cy = 380.0, 232.0
            rx, ry = 98.0, 30.0
            pink_x = cx - math.cos(angle) * rx
            pink_y = cy + math.sin(angle) * ry
            navy_x = cx + math.cos(angle) * rx
            navy_y = cy - math.sin(angle) * ry
            pink_act, navy_act = "balloon", "balloon"
            pink_right = pink_x < cx
            navy_right = navy_x < cx

        else:
            stage_idx = 2
            local_f = f - 23
            pink_x, pink_y = 315.0, float(FLOOR_Y)
            pink_act = "cry" if local_f < 7 else "hello"
            pink_right = True

            approach = ease_in_out(min(1.0, local_f / 4.0))
            navy_x = 465.0 - 70.0 * approach
            navy_y = float(FLOOR_Y)
            navy_act = "walk" if local_f < 3 else ("hello" if local_f < 7 else "cheer")
            navy_right = False

            if local_f < 7:
                cloud_y = 200
                for dx, dy, cw, ch in [(-18, 4, 26, 14), (-4, -2, 30, 18), (12, 5, 22, 13)]:
                    fx_draw.ellipse(
                        [pink_x + dx - cw // 2, cloud_y + dy, pink_x + dx + cw // 2, cloud_y + dy + ch],
                        fill=(148, 163, 184, 165),
                    )
                for drop in range(3):
                    drop_x = int(pink_x - 10 + drop * 10)
                    drop_y = 220 + ((local_f * 9 + drop * 7) % 24)
                    fx_draw.rounded_rectangle([drop_x, drop_y, drop_x + 2, drop_y + 6], radius=1, fill=(96, 165, 250, 210))

        canvas.alpha_composite(fx_layer)

        label_text, dot_col = stage_labels[stage_idx]
        draw_pill_badge(
            canvas,
            (315, 42),
            label_text,
            bg_color=(15, 23, 42, 215),
            text_color=(226, 232, 240, 245),
            dot_color=dot_col,
            font_size=10,
            padding_x=9,
            padding_y=3,
        )

        twins = [
            ("orbi_pink", pink_x, pink_y, pink_act, pink_right, (244, 114, 182, 34)),
            ("orbi_navy", navy_x, navy_y, navy_act, navy_right, (56, 189, 248, 34)),
        ]
        twins.sort(key=lambda item: item[2])
        for slug, tx, ty, act, f_right, aura in twins:
            alt = FLOOR_Y - ty
            spr = lib.get_frame(slug, act, f, stand_h, facing_right=f_right)
            draw_sprite_at_feet(
                canvas,
                spr,
                int(round(tx)),
                int(round(ty)),
                shadow_y=FLOOR_Y,
                shadow_alpha=max(45, int(108 - alt * 0.55)),
                shadow_rx=max(16, int(24 - alt * 0.06)),
                aura_rgba=aura,
            )

        frames.append(canvas)
    return frames


def encode_gif_ffmpeg(frames: List[Image.Image], out_path: Path, fps: int = FPS) -> Path:
    """
    Encode PIL RGBA frames to a crisp, byte-budgeted animated GIF using ffmpeg's
    2-pass diff palette pipeline. Automatically tunes palette color count if needed
    to respect MAX_GIF_BYTES.
    """
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="gs_group_gif_") as tmp_dir:
        tmp = Path(tmp_dir)
        for idx, frame in enumerate(frames):
            frame.convert("RGB").save(tmp / f"frame_{idx:03d}.png", format="PNG")

        palette_path = tmp / "palette.png"
        input_glob = str(tmp / "frame_%03d.png")

        for max_colors, dither_opt in (
            (96, "dither=none:diff_mode=rectangle"),
            (72, "dither=none:diff_mode=rectangle"),
            (56, "dither=none:diff_mode=rectangle"),
            (44, "dither=none:diff_mode=rectangle"),
        ):
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    "-framerate",
                    str(fps),
                    "-i",
                    input_glob,
                    "-vf",
                    f"palettegen=max_colors={max_colors}:stats_mode=diff",
                    str(palette_path),
                ],
                check=True,
            )
            subprocess.run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    "-framerate",
                    str(fps),
                    "-i",
                    input_glob,
                    "-i",
                    str(palette_path),
                    "-lavfi",
                    f"paletteuse={dither_opt}",
                    "-loop",
                    "0",
                    str(out_path),
                ],
                check=True,
            )
            if out_path.stat().st_size <= MAX_GIF_BYTES:
                break

    return out_path


def build_qa_contact_sheet(
    gif_frames_map: Dict[str, List[Image.Image]],
    qa_out_path: Path,
) -> None:
    """Export a 4x2 labeled QA contact sheet (mid-action + climax frames per scenario) outside the repo."""
    pad = 14
    cell_w, cell_h = STAGE_W // 2, STAGE_H // 2
    rows = len(gif_frames_map)
    sheet_w = pad * 3 + cell_w * 2
    sheet_h = pad * (rows + 1) + (cell_h + 18) * rows
    sheet = Image.new("RGBA", (sheet_w, sheet_h), (8, 12, 22, 255))
    draw = ImageDraw.Draw(sheet)
    font = get_font("sans", 11, bold=True)

    sample_pairs = {
        "live_group_stack_tower.gif": (14, 30),
        "live_group_sprint_race.gif": (14, 27),
        "live_group_leapfrog.gif": (14, 29),
        "live_orbi_twins_group.gif": (16, 27),
    }

    for r_idx, (filename, frames) in enumerate(gif_frames_map.items()):
        f_a, f_b = sample_pairs.get(filename, (12, len(frames) - 4))
        for c_idx, sample_idx in enumerate((f_a, f_b)):
            sample = frames[min(sample_idx, len(frames) - 1)]
            thumb = sample.resize((cell_w, cell_h), Image.Resampling.LANCZOS)
            ox = pad + c_idx * (cell_w + pad)
            oy = pad + r_idx * (cell_h + 18 + pad)
            sheet.paste(thumb, (ox, oy))
            draw.text(
                (ox + 2, oy + cell_h + 2),
                f"{filename}  [frame {sample_idx}/{len(frames)}]",
                font=font,
                fill=(203, 213, 225, 255),
            )

    qa_out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.convert("RGB").save(qa_out_path, format="PNG")


def update_manifest(generated_files: List[Path]) -> None:
    """Update docs/media/screenshots/manifest.json cleanly for the generated GIFs."""
    if MANIFEST_PATH.exists():
        manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    else:
        manifest = {"schema_version": 1, "asset_count": 0, "total_bytes": 0, "assets": []}

    existing_by_file: Dict[str, dict] = {item["file"]: item for item in manifest.get("assets", [])}
    for path in generated_files:
        with Image.open(path) as img:
            rgb_img = img.convert("RGB")
            stddev = round(compute_rgb_stddev(rgb_img), 2)
            w, h = img.size
        existing_by_file[path.name] = {
            "file": path.name,
            "format": "gif",
            "width": w,
            "height": h,
            "bytes": path.stat().st_size,
            "rgb_stddev": stddev,
            "sha256": sha256_file(path),
        }

    assets = sorted(existing_by_file.values(), key=lambda a: a["file"])
    manifest["schema_version"] = 1
    manifest["asset_count"] = len(assets)
    manifest["total_bytes"] = sum(item["bytes"] for item in assets)
    manifest["assets"] = assets
    MANIFEST_PATH.write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


def main() -> int:
    parser = argparse.ArgumentParser(description="Generate Desktop Mode multi-shell group behavior GIFs.")
    parser.add_argument(
        "--qa-sheet",
        type=Path,
        default=None,
        help="Optional output path for a 4x2 PNG contact sheet for visual verification.",
    )
    args = parser.parse_args()

    lib = SpriteLibrary(CHARACTERS_DIR)
    scenarios: List[Tuple[str, Callable[[SpriteLibrary], List[Image.Image]]]] = [
        ("live_group_stack_tower.gif", render_stack_tower_frames),
        ("live_group_sprint_race.gif", render_sprint_race_frames),
        ("live_group_leapfrog.gif", render_leapfrog_frames),
        ("live_orbi_twins_group.gif", render_orbi_twins_frames),
    ]

    generated_paths: List[Path] = []
    frames_map: Dict[str, List[Image.Image]] = {}
    total_gif_bytes = 0

    for filename, builder in scenarios:
        frames = builder(lib)
        frames_map[filename] = frames
        out_path = GALLERY_DIR / filename
        encode_gif_ffmpeg(frames, out_path, fps=FPS)
        sz = out_path.stat().st_size
        total_gif_bytes += sz
        generated_paths.append(out_path)
        print(f"Generated {filename}: {sz / 1024.0:.1f} KB ({len(frames)} frames @ {FPS} fps)")

    update_manifest(generated_paths)
    print(f"Total 4-GIF size: {total_gif_bytes / 1024.0:.1f} KB; manifest.json updated.")

    if args.qa_sheet is not None:
        build_qa_contact_sheet(frames_map, args.qa_sheet)
        print(f"QA contact sheet written to: {args.qa_sheet}")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
