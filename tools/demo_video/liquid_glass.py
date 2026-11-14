"""
Liquid-Glass UI Rendering Primitives for GhostShell 2.0 Demonstration Videos.

Strictly enforces:
1. Zero Borders Policy: No outlines, strokes, or border lines on cards, modals, or pills.
2. Elevated Translucent Paper Surfaces: backdrop-filter style Gaussian blur (24px),
   ambient soft drop shadows, interior specular sheen.
3. High-DPI Crisp Text with font discovery and headless fallback.
"""

import os
from pathlib import Path
from typing import Optional, Tuple
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont


# Font resolution helper
def get_font(
    family: str = "sans",
    size: int = 14,
    bold: bool = False,
) -> ImageFont.ImageFont:
    """
    Loads TrueType fonts dynamically from the system directory with fallback.
    """
    windir = os.environ.get("WINDIR", "C:\\Windows")
    fonts_dir = Path(windir) / "Fonts"

    font_candidates = []
    if family == "mono":
        font_candidates = ["consola.ttf", "consolab.ttf" if bold else "consola.ttf", "cour.ttf"]
    else:
        if bold:
            font_candidates = ["segoeuib.ttf", "arialbd.ttf", "segoeui.ttf", "arial.ttf"]
        else:
            font_candidates = ["segoeui.ttf", "arial.ttf", "calibri.ttf"]

    if fonts_dir.exists():
        for candidate in font_candidates:
            cand_path = fonts_dir / candidate
            if cand_path.is_file():
                try:
                    return ImageFont.truetype(str(cand_path), size)
                except Exception:
                    pass

    # Linux / macOS font fallback
    unix_candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
        "/System/Library/Fonts/Helvetica.ttc",
    ]
    for u_cand in unix_candidates:
        if os.path.exists(u_cand):
            try:
                return ImageFont.truetype(u_cand, size)
            except Exception:
                pass

    return ImageFont.load_default()


def create_studio_backdrop(
    width: int = 1920,
    height: int = 1080,
    theme: str = "obsidian",
) -> Image.Image:
    """
    Renders an elevated studio backdrop with radial vignette and ambient floor lighting.
    """
    img = Image.new("RGBA", (width, height), (0, 0, 0, 255))
    draw = ImageDraw.Draw(img)

    if theme == "obsidian":
        # Deep Obsidian #0b0f19 gradient to dark slate
        top_color = np.array([11, 15, 25], dtype=np.float32)
        bottom_color = np.array([15, 23, 42], dtype=np.float32)
    elif theme == "desktop":
        # Modern desktop wallpaper: deep midnight navy with soft violet/teal gradients
        top_color = np.array([15, 20, 35], dtype=np.float32)
        bottom_color = np.array([8, 12, 22], dtype=np.float32)
    else:
        top_color = np.array([15, 23, 42], dtype=np.float32)
        bottom_color = np.array([30, 41, 59], dtype=np.float32)

    # Vertical gradient
    y_coords = np.linspace(0.0, 1.0, height)[:, None]
    grad = (top_color * (1.0 - y_coords) + bottom_color * y_coords).astype(np.uint8)
    grad_img = Image.fromarray(np.tile(grad[:, None, :], (1, width, 1)), mode="RGB")
    img.paste(grad_img, (0, 0))

    # Subtle ambient radial bloom on stage floor (x=960, y=880)
    bloom_radius = 600
    bloom_img = Image.new("RGBA", (bloom_radius * 2, bloom_radius * 2), (0, 0, 0, 0))
    bloom_draw = ImageDraw.Draw(bloom_img)
    if theme == "obsidian":
        bloom_color = (20, 184, 166, 32)  # Soft Teal
    else:
        bloom_color = (99, 102, 241, 36)  # Soft Indigo
    bloom_draw.ellipse(
        [0, 0, bloom_radius * 2, bloom_radius * 2],
        fill=bloom_color,
    )
    bloom_blurred = bloom_img.filter(ImageFilter.GaussianBlur(120))
    img.alpha_composite(bloom_blurred, (width // 2 - bloom_radius, 880 - bloom_radius))

    # Ground reference horizon at floor_y=920 (very soft ambient guide)
    draw.line([(0, 920), (width, 920)], fill=(255, 255, 255, 8), width=1)

    return img


def draw_liquid_glass_card(
    base_img: Image.Image,
    rect: Tuple[int, int, int, int],
    radius: int = 16,
    blur_radius: int = 24,
    tint_rgba: Tuple[int, int, int, int] = (15, 23, 42, 200),
    shadow_offset: Tuple[int, int] = (0, 12),
    shadow_blur: int = 28,
    shadow_alpha: int = 120,
) -> Image.Image:
    """
    Renders an elevated liquid-glass paper surface onto base_img.
    Enforces ZERO BORDERS (no stroke border).
    Applies authentic background blur and ambient drop shadow.
    """
    x0, y0, x1, y1 = rect
    w, h = x1 - x0, y1 - y0
    if w <= 0 or h <= 0:
        return base_img

    # 1. Ambient Drop Shadow (Zero-Border elevated shadow)
    if shadow_alpha > 0:
        pad = shadow_blur * 2
        shadow_w = w + pad * 2
        shadow_h = h + pad * 2
        shadow_canvas = Image.new("RGBA", (shadow_w, shadow_h), (0, 0, 0, 0))
        shadow_draw = ImageDraw.Draw(shadow_canvas)
        shadow_draw.rounded_rectangle(
            [pad, pad, pad + w, pad + h],
            radius=radius,
            fill=(0, 0, 0, shadow_alpha),
        )
        shadow_blurred = shadow_canvas.filter(ImageFilter.GaussianBlur(shadow_blur))
        sx = x0 + shadow_offset[0] - pad
        sy = y0 + shadow_offset[1] - pad
        base_img.alpha_composite(shadow_blurred, (sx, sy))

    # 2. Extract and blur background patch (simulating backdrop-filter: blur(24px))
    crop_x0 = max(0, x0)
    crop_y0 = max(0, y0)
    crop_x1 = min(base_img.width, x1)
    crop_y1 = min(base_img.height, y1)

    patch = base_img.crop((crop_x0, crop_y0, crop_x1, crop_y1))
    if blur_radius > 0:
        # Fast high-quality downsample-blur-upsample
        small_w = max(1, patch.width // 4)
        small_h = max(1, patch.height // 4)
        patch_small = patch.resize((small_w, small_h), Image.Resampling.BILINEAR)
        patch_blurred = patch_small.filter(ImageFilter.GaussianBlur(blur_radius // 4))
        patch_blurred = patch_blurred.resize((patch.width, patch.height), Image.Resampling.BICUBIC)
    else:
        patch_blurred = patch

    # 3. Tint overlay
    tint_layer = Image.new("RGBA", patch.size, tint_rgba)
    patch_composited = Image.alpha_composite(patch_blurred.convert("RGBA"), tint_layer)

    # 4. Rounded corner mask
    mask = Image.new("L", (w, h), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.rounded_rectangle([0, 0, w, h], radius=radius, fill=255)

    # 5. Composite card surface onto base
    base_img.paste(patch_composited, (x0, y0), mask)

    # Interior subtle specular highlight at top (1px sheen, strictly inside)
    sheen = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sheen_draw = ImageDraw.Draw(sheen)
    sheen_draw.rounded_rectangle([1, 1, w - 1, min(24, h // 2)], radius=radius, fill=(255, 255, 255, 14))
    base_img.paste(sheen, (x0, y0), mask)

    return base_img


def draw_pill_badge(
    img: Image.Image,
    xy: Tuple[int, int],
    text: str,
    bg_color: Tuple[int, int, int, int] = (20, 184, 166, 40),
    text_color: Tuple[int, int, int, int] = (45, 212, 191, 255),
    dot_color: Optional[Tuple[int, int, int, int]] = (52, 211, 153, 255),
    font_size: int = 12,
    bold: bool = True,
    padding_x: int = 10,
    padding_y: int = 5,
) -> Tuple[int, int, int, int]:
    """
    Renders a zero-border status pill badge with optional pulsing dot.
    Returns (x0, y0, x1, y1) bounding box.
    """
    font = get_font("sans", font_size, bold=bold)
    text_bbox = font.getbbox(text)
    tw = text_bbox[2] - text_bbox[0]
    th = text_bbox[3] - text_bbox[1]

    dot_size = 7 if dot_color else 0
    dot_gap = 6 if dot_color else 0

    total_w = padding_x * 2 + dot_size + dot_gap + tw
    total_h = padding_y * 2 + max(th, dot_size)

    x, y = xy
    r = total_h // 2

    # Draw rounded pill (ZERO BORDER)
    pill_img = Image.new("RGBA", (total_w, total_h), (0, 0, 0, 0))
    p_draw = ImageDraw.Draw(pill_img)
    p_draw.rounded_rectangle([0, 0, total_w, total_h], radius=r, fill=bg_color)

    # Draw dot
    cur_x = padding_x
    if dot_color:
        dot_y = (total_h - dot_size) // 2
        p_draw.ellipse([cur_x, dot_y, cur_x + dot_size, dot_y + dot_size], fill=dot_color)
        cur_x += dot_size + dot_gap

    # Draw text
    text_y = (total_h - th) // 2 - text_bbox[1]
    p_draw.text((cur_x, text_y), text, font=font, fill=text_color)

    img.alpha_composite(pill_img, (x, y))
    return (x, y, x + total_w, y + total_h)


def draw_contact_shadow(
    img: Image.Image,
    center_xy: Tuple[int, int],
    radius_x: int = 42,
    radius_y: int = 12,
    alpha: int = 110,
) -> None:
    """
    Draws a realistic floor contact shadow under grounded companions.
    """
    cx, cy = center_xy
    w = radius_x * 2 + 16
    h = radius_y * 2 + 16
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    s_draw = ImageDraw.Draw(shadow)
    s_draw.ellipse([8, 8, w - 8, h - 8], fill=(0, 0, 0, alpha))
    blurred = shadow.filter(ImageFilter.GaussianBlur(6))
    img.alpha_composite(blurred, (cx - w // 2, cy - h // 2))


def draw_radial_aura(
    img: Image.Image,
    center_xy: Tuple[int, int],
    radius: int = 80,
    color_rgba: Tuple[int, int, int, int] = (20, 184, 166, 60),
) -> None:
    """
    Draws a soft ethereal radial aura glow behind hero companions.
    """
    cx, cy = center_xy
    w = radius * 2
    h = radius * 2
    aura = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(aura)
    draw.ellipse([0, 0, w, h], fill=color_rgba)
    blurred = aura.filter(ImageFilter.GaussianBlur(radius // 2))
    img.alpha_composite(blurred, (cx - radius, cy - radius))


def paste_rgba_safe(
    target: Image.Image,
    source: Image.Image,
    xy: Tuple[int, int],
    alpha_mult: float = 1.0,
) -> None:
    """
    Composites source RGBA image onto target with optional global alpha multiplier.
    """
    if source.mode != "RGBA":
        source = source.convert("RGBA")

    if alpha_mult < 0.999:
        source_np = np.array(source, dtype=np.float32)
        source_np[:, :, 3] *= alpha_mult
        source = Image.fromarray(source_np.astype(np.uint8), mode="RGBA")

    target.alpha_composite(source, xy)
