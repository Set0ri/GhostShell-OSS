"""
Zero-Borders Studio Turnkey Sheet, Contact Sheet & Liquid-Glass HTML Inspector (`qa/viewer.py`).

Strictly enforces GhostShell Core Aesthetics (`AGENTS.md` & `GEMINI.md`):
- ZERO BORDERS POLICY: Every PIL shape uses `outline=None`; every HTML/CSS element enforces
  `border: none !important; outline: none;`.
- LIQUID-GLASS SURFACES: Elevated translucent paper cards (`backdrop-filter: blur(24px)`) + soft
  ambient drop shadows.
"""

from __future__ import annotations

import json
import os
from pathlib import Path
from typing import Any, Dict, List, Mapping, Sequence, Tuple

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from ..imaging.color_prior import ForegroundColorPrior


def _load_clean_font(size: int, *, bold: bool = False) -> ImageFont.ImageFont:
    candidates = (
        ["segoeuib.ttf", "arialbd.ttf", "calibrib.ttf"]
        if bold
        else ["segoeui.ttf", "arial.ttf", "calibri.ttf"]
    )
    for name in candidates:
        try:
            return ImageFont.truetype(name, size=size)
        except Exception:
            continue
    return ImageFont.load_default()


def _normalize_master_height_on_card(
    rgba_im: Image.Image,
    card_w: int,
    card_h: int,
    *,
    target_fig_h: int = 660,
    floor_y: int = 760,
) -> Image.Image:
    card = Image.new("RGBA", (card_w, card_h), (0, 0, 0, 0))
    arr = np.array(rgba_im.convert("RGBA"), dtype=np.uint8)
    ys, xs = np.where(arr[:, :, 3] > 28)
    if len(ys) == 0:
        return card
    x0, x1 = int(xs.min()), int(xs.max() + 1)
    y0, y1 = int(ys.min()), int(ys.max() + 1)
    cropped = rgba_im.crop((x0, y0, x1, y1))
    scale = min(target_fig_h / max(1, cropped.height), (card_w - 48) / max(1, cropped.width))
    nw = max(1, int(round(cropped.width * scale)))
    nh = max(1, int(round(cropped.height * scale)))
    rs = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    ox = (card_w - nw) // 2
    oy = floor_y - nh
    card.alpha_composite(rs, (ox, max(24, oy)))
    return card


def render_gate1_turnkey_studio_sheet(
    *,
    display_name: str,
    slug: str,
    identity_sha256: str,
    views_rgba: Mapping[str, Image.Image],
    prior: ForegroundColorPrior,
    head_ratio: float,
    output_path: Path,
) -> Path:
    """
    Renders the Zero-Borders (`outline=None`) `1920x1040` Gate-1 Turnkey Studio Sheet showing:
    - All 4 orthographic/hero views height-locked to a shared `floor_y` & `crown_y` guide,
    - Elevated translucent liquid-glass cards (`outline=None`),
    - Extracted `ForegroundColorPrior` palette swatches,
    - Gate-1 SHA-256 identity lock summary.
    """
    W, H = 1920, 1040
    canvas = Image.new("RGBA", (W, H), (14, 16, 24, 255))

    # Subtle ambient radial glow wash (no borders!)
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    g_draw = ImageDraw.Draw(glow)
    g_draw.ellipse([180, -160, 1740, 680], fill=(236, 72, 153, 20), outline=None)
    g_draw.ellipse([480, 320, 1620, 1080], fill=(56, 189, 248, 16), outline=None)
    canvas = Image.alpha_composite(canvas, glow)
    draw = ImageDraw.Draw(canvas)

    f_title = _load_clean_font(30, bold=True)
    f_sub = _load_clean_font(17, bold=False)
    f_pill = _load_clean_font(15, bold=True)
    f_meta = _load_clean_font(14, bold=False)

    draw.text((64, 38), f"{display_name.upper()}  ·  GATE-1 TURNKEY BASELINE", fill=(248, 250, 252, 255), font=f_title)
    draw.text(
        (64, 78),
        f"UNIVERSAL MODEL-AGNOSTIC PIPELINE (SPEC v3.2)  ·  {head_ratio:.1f}-HEAD PROPORTION LOCK  ·  CANONICAL SCREEN-RIGHT PROFILE  ·  IDENTITY SHA-256: {identity_sha256[:16]}",
        fill=(148, 163, 184, 235),
        font=f_sub,
    )

    # 4 Elevated Liquid-Paper Cards (`outline=None`!)
    card_w, card_h = 424, 800
    gap = 32
    start_x = 64
    card_y = 126
    floor_local_y = 706
    crown_local_y = floor_local_y - 612

    ordered = [
        ("hero_3q", "SLOT A · 3/4 HERO MASTER"),
        ("front", "P0.2 · FRONT ORTHO (0°)"),
        ("side", "P0.3 · SIDE PROFILE (90° RIGHT)"),
        ("back", "P0.4 · REAR ORTHO (180°)"),
    ]

    # Soft shadow + translucent card surfaces (`outline=None`)
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    o_draw = ImageDraw.Draw(overlay)
    for idx, _ in enumerate(ordered):
        cx = start_x + idx * (card_w + gap)
        o_draw.rounded_rectangle([cx + 4, card_y + 10, cx + card_w + 4, card_y + card_h + 10], radius=28, fill=(4, 6, 12, 110), outline=None)
        o_draw.rounded_rectangle([cx, card_y, cx + card_w, card_y + card_h], radius=28, fill=(28, 32, 46, 188), outline=None)

    # Subtle orthographic crown/hip/floor alignment laser lines across all 4 cards
    for guide_y, col in (
        (card_y + crown_local_y, (244, 114, 182, 42)),
        (card_y + crown_local_y + 180, (56, 189, 248, 34)),
        (card_y + floor_local_y, (148, 163, 184, 62)),
    ):
        o_draw.rectangle([start_x + 16, guide_y, start_x + 4 * card_w + 3 * gap - 16, guide_y + 1], fill=col, outline=None)

    canvas = Image.alpha_composite(canvas, overlay)

    for idx, (key, label) in enumerate(ordered):
        cx = start_x + idx * (card_w + gap)
        if key in views_rgba:
            fig_layer = _normalize_master_height_on_card(
                views_rgba[key],
                card_w,
                card_h,
                target_fig_h=612,
                floor_y=floor_local_y,
            )
            canvas.alpha_composite(fig_layer, (cx, card_y))

        # Borderless label pill at bottom of card (`outline=None`!)
        pill_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        p_draw = ImageDraw.Draw(pill_layer)
        px0, py0 = cx + 44, card_y + card_h - 58
        px1, py1 = cx + card_w - 44, card_y + card_h - 20
        p_draw.rounded_rectangle([px0, py0, px1, py1], radius=19, fill=(15, 18, 28, 200), outline=None)
        canvas = Image.alpha_composite(canvas, pill_layer)
        draw = ImageDraw.Draw(canvas)
        bbox = draw.textbbox((0, 0), label, font=f_pill)
        tw = bbox[2] - bbox[0]
        draw.text((cx + (card_w - tw) // 2, py0 + 9), label, fill=(226, 232, 240, 255), font=f_pill)

    # Bottom Palette Prior Strip (stratified across all semantic classes + distinct ΔRGB centroids, `outline=None`!)
    draw = ImageDraw.Draw(canvas)
    draw.text(
        (64, 956),
        f"GATE-1 FOREGROUND COLOR PRIOR ({len(prior.weights)} LAB GAUSSIANS · CYAN-IRIS & HAIR CREVICE PROTECTED):",
        fill=(148, 163, 184, 230),
        font=f_meta,
    )
    weight_order = [int(i) for i in np.argsort(-prior.weights)]
    chosen_idx: List[int] = []
    for target_cls in ("hair", "costume", "eye_cyan", "gold_fx", "skin", "white_steam", "dark_outline"):
        for k_i in weight_order:
            if k_i not in chosen_idx and prior.semantic_labels[k_i] == target_cls:
                chosen_idx.append(k_i)
                break
    for k_i in weight_order:
        if len(chosen_idx) >= 16:
            break
        if k_i in chosen_idx:
            continue
        cand_rgb = prior.means_rgb_u8[k_i].astype(np.float32)
        if all(float(np.linalg.norm(cand_rgb - prior.means_rgb_u8[c].astype(np.float32))) >= 18.0 for c in chosen_idx):
            chosen_idx.append(k_i)
    for k_i in weight_order:
        if len(chosen_idx) >= 16:
            break
        if k_i not in chosen_idx:
            chosen_idx.append(k_i)

    sw_x = 760
    for k_i in chosen_idx[:16]:
        rgb = tuple(int(v) for v in prior.means_rgb_u8[int(k_i)])
        draw.rounded_rectangle([sw_x, 948, sw_x + 38, 984], radius=10, fill=(*rgb, 255), outline=None)
        sw_x += 48

    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = output_path.with_suffix(".png.tmp")
    canvas.convert("RGB").save(tmp, format="PNG")
    os.replace(str(tmp), str(output_path))
    return output_path


def render_action_contact_sheet(
    staged_frames_768: Sequence[Image.Image],
    output_path: Path,
    *,
    cols: int = 6,
) -> Path:
    """Renders a Zero-Borders (`outline=None`) contact sheet of all staged frames for Gate-3/Gate-4 inspection."""
    n = len(staged_frames_768)
    rows = max(1, (n + cols - 1) // cols)
    tile = 220
    pad = 16
    W = pad + cols * (tile + pad)
    H = pad + rows * (tile + pad)
    sheet = Image.new("RGBA", (W, H), (18, 20, 28, 255))
    draw = ImageDraw.Draw(sheet)

    for idx, fr in enumerate(staged_frames_768):
        r_i, c_i = divmod(idx, cols)
        ox = pad + c_i * (tile + pad)
        oy = pad + r_i * (tile + pad)
        draw.rounded_rectangle([ox, oy, ox + tile, oy + tile], radius=18, fill=(28, 32, 46, 255), outline=None)
        thumb = fr.resize((tile, tile), Image.Resampling.LANCZOS)
        sheet.alpha_composite(thumb, (ox, oy))

    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = output_path.with_suffix(".png.tmp")
    sheet.convert("RGB").save(tmp, format="PNG")
    os.replace(str(tmp), str(output_path))
    return output_path


def render_showcase_viewer_html(
    *,
    display_name: str,
    slug: str,
    actions_manifest: List[Dict[str, Any]],
    output_path: Path,
) -> Path:
    """
    Writes the standalone Zero-Borders Liquid-Glass Dual-Set Inspector (`showcase_viewer.html`)
    comparing Set A (`as_is · pure_cel`) vs Set B (`with_motion · subtle_motion`) with synced
    `requestAnimationFrame` scrubbing, `F11 <-> F0` 50% onion-skin seam toggle, and `0.00px` pin lasers.
    """
    data_json = json.dumps({"display_name": display_name, "slug": slug, "actions": actions_manifest}, ensure_ascii=False)
    html = f"""<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>{display_name} — Dual-Set Pipeline Inspector (Spec v3.2)</title>
<style>
  * {{ box-sizing: border-box; border: none !important; outline: none !important; }}
  body {{
    margin: 0; padding: 32px;
    font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
    background: radial-gradient(circle at 20% 0%, #1e1b38 0%, #0e1018 65%);
    color: #f8fafc; min-height: 100vh;
  }}
  .glass-card {{
    background: rgba(28, 32, 48, 0.72);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border-radius: 24px;
    box-shadow: 0 20px 48px rgba(0, 0, 0, 0.42);
    padding: 24px;
    margin-bottom: 24px;
  }}
  .toolbar {{ display: flex; gap: 12px; flex-wrap: wrap; align-items: center; margin-top: 14px; }}
  button, select {{
    background: rgba(255, 255, 255, 0.10);
    color: #f8fafc;
    padding: 10px 18px;
    border-radius: 14px;
    font-weight: 600;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(0, 0, 0, 0.25);
    transition: transform 0.16s ease, background 0.16s ease;
  }}
  button:hover, select:hover {{ background: rgba(244, 114, 182, 0.28); transform: translateY(-1px); }}
  .dual-stage {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(340px, 1fr)); gap: 24px; }}
  .stage-box {{
    position: relative; border-radius: 20px; height: 340px;
    display: flex; align-items: center; justify-content: center; overflow: hidden;
  }}
  .bg-dark {{ background: #12141c; }}
  .bg-light {{ background: #f8fafc; }}
  .bg-check {{
    background-image: linear-gradient(45deg, #1e293b 25%, transparent 25%),
      linear-gradient(-45deg, #1e293b 25%, transparent 25%),
      linear-gradient(45deg, transparent 75%, #1e293b 75%),
      linear-gradient(-45deg, transparent 75%, #1e293b 75%);
    background-size: 24px 24px;
    background-position: 0 0, 0 12px, 12px -12px, -12px 0;
    background-color: #0f172a;
  }}
  .laser-floor {{
    position: absolute; left: 0; right: 0; bottom: 35px; height: 1px;
    background: rgba(56, 189, 248, 0.55); pointer-events: none;
  }}
  .telemetry-pill {{
    opacity: 0; transition: opacity 0.2s ease;
    position: absolute; top: 12px; right: 12px;
    background: rgba(15, 23, 42, 0.82); backdrop-filter: blur(16px);
    padding: 6px 12px; border-radius: 999px; font-size: 12px; color: #cbd5e1;
  }}
  .glass-card:hover .telemetry-pill {{ opacity: 1; }}
</style>
</head>
<body>
  <div class="glass-card">
    <h1 style="margin:0;font-size:24px;">{display_name} — Universal Dual-Set Inspector</h1>
    <p style="margin:6px 0 0;color:#94a3b8;font-size:14px;">
      Side-by-side Set A (<code>as_is · pure_cel</code>) vs Set B (<code>with_motion · subtle_motion</code>) · Zero-Borders Liquid-Glass Gate-2 / Gate-4 Viewer
    </p>
    <div class="toolbar">
      <select id="actionSelect"></select>
      <button id="btnPlay">Pause / Play</button>
      <button id="btnStep">Step +1 Frame</button>
      <button id="btnOnion">Toggle F11 ↔ F0 Onion-Skin</button>
      <button id="btnLaser">Toggle 0.00px Pin Laser</button>
      <button id="btnBg">Cycle Backdrop (Dark / Check / Light)</button>
      <span id="frameInfo" style="margin-left:auto;color:#38bdf8;font-weight:600;"></span>
    </div>
  </div>
  <div class="dual-stage">
    <div class="glass-card" style="position:relative;">
      <h3 style="margin:0 0 12px;font-size:16px;color:#e2e8f0;">Version A — <code>as_is</code> (Pure Drawn Cel · Zero Splines)</h3>
      <div id="stageA" class="stage-box bg-dark">
        <canvas id="canvasA" width="256" height="256"></canvas>
        <div class="laser-floor pin-laser"></div>
      </div>
      <div id="pillA" class="telemetry-pill"></div>
    </div>
    <div class="glass-card" style="position:relative;">
      <h3 style="margin:0 0 12px;font-size:16px;color:#f472b6;">Version B — <code>with_motion</code> (Rigid-Head Protected Subtle Motion)</h3>
      <div id="stageB" class="stage-box bg-dark">
        <canvas id="canvasB" width="256" height="256"></canvas>
        <div class="laser-floor pin-laser"></div>
      </div>
      <div id="pillB" class="telemetry-pill"></div>
    </div>
  </div>
<script>
const DATA = {data_json};
let curIdx = 0, frameIdx = 0, playing = true, onion = false, laser = true, bgMode = 0;
let stripA = new Image(), stripB = new Image(), lastTs = 0, accMs = 0;
const sel = document.getElementById('actionSelect');
DATA.actions.forEach((a, i) => {{
  const opt = document.createElement('option');
  opt.value = i; opt.textContent = a.action_name + ' — ' + a.title;
  sel.appendChild(opt);
}});
function loadAction(i) {{
  curIdx = i; frameIdx = 0; accMs = 0;
  const a = DATA.actions[i];
  if (!a) return;
  stripA.src = a.strip_pure_cel;
  stripB.src = a.strip_subtle_motion;
  document.getElementById('pillA').textContent = `spill ${{a.qa.green_spill_pct}}% · seam_clip ${{a.qa.seam_clip_px}}px`;
  document.getElementById('pillB').textContent = `pin_drift ${{a.qa.pin_drift_px}}px · loop_snap ${{a.qa.loop_snap_delta_px}}px`;
}}
sel.onchange = e => loadAction(parseInt(e.target.value, 10));
document.getElementById('btnPlay').onclick = () => {{ playing = !playing; }};
document.getElementById('btnStep').onclick = () => {{ playing = false; const a = DATA.actions[curIdx]; if (a) frameIdx = (frameIdx + 1) % a.durations_ms.length; }};
document.getElementById('btnOnion').onclick = () => {{ onion = !onion; }};
document.getElementById('btnLaser').onclick = () => {{
  laser = !laser;
  document.querySelectorAll('.pin-laser').forEach(el => el.style.display = laser ? 'block' : 'none');
}};
document.getElementById('btnBg').onclick = () => {{
  bgMode = (bgMode + 1) % 3;
  const cls = ['stage-box bg-dark', 'stage-box bg-check', 'stage-box bg-light'][bgMode];
  document.getElementById('stageA').className = cls;
  document.getElementById('stageB').className = cls;
}};
function drawStripFrame(ctx, img, idx, nFrames) {{
  ctx.clearRect(0, 0, 256, 256);
  if (!img.complete || !img.naturalWidth) return;
  ctx.globalAlpha = 1.0;
  ctx.drawImage(img, idx * 256, 0, 256, 256, 0, 0, 256, 256);
  if (onion && idx === 0 && nFrames > 1) {{
    ctx.globalAlpha = 0.5;
    ctx.drawImage(img, (nFrames - 1) * 256, 0, 256, 256, 0, 0, 256, 256);
    ctx.globalAlpha = 1.0;
  }}
}}
function tick(ts) {{
  if (!lastTs) lastTs = ts;
  const dt = ts - lastTs; lastTs = ts;
  const a = DATA.actions[curIdx];
  if (a) {{
    const n = a.durations_ms.length;
    if (playing) {{
      accMs += dt;
      while (accMs >= a.durations_ms[frameIdx]) {{
        accMs -= a.durations_ms[frameIdx];
        frameIdx = (frameIdx + 1) % n;
      }}
    }}
    drawStripFrame(document.getElementById('canvasA').getContext('2d'), stripA, frameIdx, n);
    drawStripFrame(document.getElementById('canvasB').getContext('2d'), stripB, frameIdx, n);
    document.getElementById('frameInfo').textContent = `F${{frameIdx}} / ${{n - 1}} · hold ${{a.durations_ms[frameIdx]}}ms${{onion ? ' · [ONION F11->F0]' : ''}}`;
  }}
  requestAnimationFrame(tick);
}}
if (DATA.actions.length) loadAction(0);
requestAnimationFrame(tick);
</script>
</body>
</html>
"""
    output_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = output_path.with_suffix(".html.tmp")
    tmp.write_text(html, encoding="utf-8")
    os.replace(str(tmp), str(output_path))
    return output_path
