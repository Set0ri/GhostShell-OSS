"""
Default live `GoogleGenAIImageAdapter` (`adapters/google_genai.py`).

Targets our active image model (`gemini-3.1-flash-image` via `google.genai`) while converting
HTTP 429 / `RESOURCE_EXHAUSTED` quota limits into durable `QuotaDeferredError` checkpoints so
batch runs resume cleanly with zero duplicate API calls.
"""

from __future__ import annotations

import io
import os
import re
from pathlib import Path
from typing import Optional

from PIL import Image

from ..domain.enums import ModelDialect
from ..domain.errors import AdapterCapabilityError, QuotaDeferredError
from ..state.json_store import sha256_file
from .protocol import AdapterCapabilities, GenerationRequest, GenerationResult


class GoogleGenAIImageAdapter:
    """Model-agnostic adapter targeting `google.genai` (`gemini-3.1-flash-image` default)."""

    def __init__(self, *, model_id: str = "gemini-3.1-flash-image", api_key_env: str = "GEMINI_API_KEY") -> None:
        self._model_id = model_id
        self._api_key_env = api_key_env

    @property
    def capabilities(self) -> AdapterCapabilities:
        return AdapterCapabilities(
            adapter_name="google_genai",
            dialect=ModelDialect.GEMINI,
            supports_reference_image=True,
            max_reference_images=3,
            supported_aspects=("1:1", "4:3", "16:9"),
        )

    def generate(self, request: GenerationRequest) -> GenerationResult:
        # Idempotent fast-path if valid artifact already exists for this exact output path
        if request.output_path.exists() and request.output_path.stat().st_size > 0:
            with Image.open(request.output_path) as im:
                w, h = im.size
            return GenerationResult(
                output_path=request.output_path,
                png_sha256=sha256_file(request.output_path),
                width=w,
                height=h,
                idempotency_key=request.idempotency_key,
                metadata={"cached": True, "model_id": self._model_id},
            )

        api_key = os.environ.get(self._api_key_env) or os.environ.get("GOOGLE_API_KEY")
        if not api_key:
            raise AdapterCapabilityError(
                f"Missing {self._api_key_env} / GOOGLE_API_KEY for live GoogleGenAIImageAdapter. "
                "Use StagedFolderBridgeAdapter (`--adapter bridge`) for Antigravity IDE image-generator subagents."
            )

        try:
            from google import genai
            from google.genai import types
        except Exception as exc:  # pragma: no cover
            raise AdapterCapabilityError(f"google.genai SDK unavailable: {exc}") from exc

        client = genai.Client(api_key=api_key)
        contents: list[object] = []
        if request.control_board_path and request.control_board_path.exists():
            contents.append(Image.open(request.control_board_path).convert("RGB"))
        contents.append(request.compiled_prompt)

        try:
            resp = client.models.generate_content(
                model=request.model_id or self._model_id,
                contents=contents,
                config=types.GenerateContentConfig(
                    response_modalities=["IMAGE"],
                ),
            )
        except Exception as exc:
            msg = str(exc)
            if "429" in msg or "RESOURCE_EXHAUSTED" in msg.upper():
                retry_sec = 45.0
                m = re.search(r"retry[^\d]*(\d+(?:\.\d+)?)", msg, flags=re.I)
                if m:
                    retry_sec = max(5.0, float(m.group(1)))
                raise QuotaDeferredError(
                    f"Quota limit reached while generating '{request.action_name}'; deferring cleanly.",
                    retry_after_seconds=retry_sec,
                    idempotency_key=request.idempotency_key,
                ) from exc
            raise

        img_bytes: Optional[bytes] = None
        for cand in getattr(resp, "candidates", ()) or ():
            content = getattr(cand, "content", None)
            for part in getattr(content, "parts", ()) or ():
                inline = getattr(part, "inline_data", None)
                if inline is not None and getattr(inline, "data", None):
                    img_bytes = inline.data
                    break
            if img_bytes:
                break

        if not img_bytes:
            raise AdapterCapabilityError(f"Model {self._model_id} returned no inline image bytes for '{request.action_name}'.")

        im_out = Image.open(io.BytesIO(img_bytes)).convert("RGB")
        request.output_path.parent.mkdir(parents=True, exist_ok=True)
        tmp_path = request.output_path.with_suffix(".png.tmp")
        im_out.save(tmp_path, format="PNG")
        os.replace(str(tmp_path), str(request.output_path))
        return GenerationResult(
            output_path=request.output_path,
            png_sha256=sha256_file(request.output_path),
            width=im_out.width,
            height=im_out.height,
            idempotency_key=request.idempotency_key,
            metadata={"cached": False, "model_id": request.model_id or self._model_id},
        )
