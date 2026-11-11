"""
Deterministic Synthetic Cel-Sheet Mock Adapter (`adapters/mock_adapter.py`).

Generates crisp `#00FF00`-backed anime-palette synthetic sprite sheets with zero borders and
authentic `>=18%` safe gutters for offline CI, unit tests, and HTTP-429 chaos simulations.
"""

from __future__ import annotations

import math
import os
from typing import Set

from PIL import Image, ImageDraw

from ..domain.enums import ModelDialect
from ..domain.errors import QuotaDeferredError
from ..state.json_store import sha256_file
from .protocol import AdapterCapabilities, GenerationRequest, GenerationResult


class DeterministicMockImageAdapter:
    """Offline deterministic cel-sheet generator with optional simulated 429 quota injection."""

    def __init__(self, *, fail_once_actions: Set[str] | None = None) -> None:
        self._fail_once_actions: Set[str] = set(fail_once_actions or set())
        self.call_log: list[str] = []

    @property
    def capabilities(self) -> AdapterCapabilities:
        return AdapterCapabilities(
            adapter_name="mock_cel_generator",
            dialect=ModelDialect.GEMINI,
            supports_reference_image=True,
            max_reference_images=3,
            supported_aspects=("1:1", "4:3", "16:9"),
        )

    def generate(self, request: GenerationRequest) -> GenerationResult:
        self.call_log.append(request.action_name)
        if request.action_name in self._fail_once_actions:
            self._fail_once_actions.remove(request.action_name)
            raise QuotaDeferredError(
                f"Simulated HTTP 429 RESOURCE_EXHAUSTED on '{request.action_name}'.",
                retry_after_seconds=0.05,
                idempotency_key=request.idempotency_key,
            )

        w, h = request.target_size_px
        # Infer grid dimensions from aspect / target size
        if w == h == 1024:
            cols, rows = 1, 1
        elif request.aspect_ratio == "4:3" or (w == 2048 and h == 1536):
            cols, rows = 4, 3
        elif "4 columns x 3 rows" in request.compiled_prompt:
            cols, rows = 4, 3
        else:
            cols, rows = 6, 2

        im = Image.new("RGB", (w, h), (0, 255, 0))
        draw = ImageDraw.Draw(im)
        cw, ch = w // cols, h // rows
        n_cells = cols * rows
        is_prone = any(k in request.action_name for k in ("sleep", "crawl"))

        for idx in range(n_cells):
            r_i, c_i = divmod(idx, cols)
            ox, oy = c_i * cw, r_i * ch
            phase = (2.0 * math.pi * idx) / float(max(1, n_cells))
            bob = int(round(math.sin(phase) * (ch * 0.018)))
            sway = int(round(math.cos(phase) * (cw * 0.015)))

            if is_prone:
                # Wide horizontal prone figure strictly inside central 62% of cell (outline=None!)
                cx = ox + cw // 2 + sway
                floor_y = oy + int(ch * 0.74)
                body_w = int(cw * 0.46)
                body_h = int(ch * 0.22)
                draw.rounded_rectangle(
                    [cx - body_w // 2, floor_y - body_h + bob, cx + body_w // 4, floor_y],
                    radius=max(6, body_h // 3),
                    fill=(210, 35, 72),
                    outline=None,
                )
                head_r = int(ch * 0.13)
                hx = cx + body_w // 4
                hy = floor_y - body_h // 2 + bob
                draw.ellipse([hx - head_r, hy - head_r, hx + head_r, hy + head_r], fill=(255, 165, 192), outline=None)
                draw.ellipse(
                    [hx - int(head_r * 0.55), hy - int(head_r * 0.45), hx + int(head_r * 0.65), hy + int(head_r * 0.65)],
                    fill=(255, 226, 212),
                    outline=None,
                )
            else:
                cx = ox + cw // 2
                floor_y = oy + int(ch * 0.80)
                fig_h = int(ch * 0.56)
                head_r = int(fig_h * 0.16)
                head_cy = floor_y - fig_h + head_r + bob
                # Sakura pink hair back mass (outline=None)
                draw.rounded_rectangle(
                    [cx - int(head_r * 1.15) + sway, head_cy - head_r, cx + int(head_r * 1.15) + sway, head_cy + int(fig_h * 0.58)],
                    radius=max(8, head_r // 2),
                    fill=(255, 158, 187),
                    outline=None,
                )
                # Planted boots (locked to floor_y!)
                boot_w = max(8, int(head_r * 0.42))
                boot_h = max(12, int(fig_h * 0.24))
                draw.rounded_rectangle([cx - boot_w - 4, floor_y - boot_h, cx - 2, floor_y], radius=4, fill=(168, 24, 56), outline=None)
                draw.rounded_rectangle([cx + 2, floor_y - boot_h, cx + boot_w + 4, floor_y], radius=4, fill=(196, 30, 68), outline=None)
                # Torso crimson plugsuit
                torso_top = head_cy + int(head_r * 0.80)
                torso_bot = floor_y - boot_h + 6
                draw.rounded_rectangle(
                    [cx - int(head_r * 0.72), torso_top, cx + int(head_r * 0.72), torso_bot],
                    radius=8,
                    fill=(218, 34, 72),
                    outline=None,
                )
                # Face + sky-cyan eye iris + twin crimson horns
                draw.ellipse([cx - int(head_r * 0.85), head_cy - int(head_r * 0.75), cx + int(head_r * 0.85), head_cy + int(head_r * 0.85)], fill=(255, 228, 214), outline=None)
                eye_r = max(3, int(head_r * 0.18))
                draw.ellipse([cx + 2, head_cy - eye_r, cx + 2 + 2 * eye_r, head_cy + eye_r], fill=(34, 211, 238), outline=None)
                draw.polygon(
                    [(cx - int(head_r * 0.45), head_cy - int(head_r * 0.75)), (cx - int(head_r * 0.30), head_cy - int(head_r * 1.25)), (cx - int(head_r * 0.15), head_cy - int(head_r * 0.75))],
                    fill=(225, 29, 72),
                    outline=None,
                )
                draw.polygon(
                    [(cx + int(head_r * 0.15), head_cy - int(head_r * 0.75)), (cx + int(head_r * 0.32), head_cy - int(head_r * 1.25)), (cx + int(head_r * 0.48), head_cy - int(head_r * 0.75))],
                    fill=(225, 29, 72),
                    outline=None,
                )

        request.output_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = request.output_path.with_suffix(".png.tmp")
        im.save(tmp_path, format="PNG")
        os.replace(str(tmp_path), str(request.output_path))
        return GenerationResult(
            output_path=request.output_path,
            png_sha256=sha256_file(request.output_path),
            width=w,
            height=h,
            idempotency_key=request.idempotency_key,
            metadata={"synthetic": True, "cols": cols, "rows": rows},
        )
