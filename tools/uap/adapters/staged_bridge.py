"""
Atomic Drop-Folder Bridge (`adapters/staged_bridge.py`).

Connects `uap` seamlessly to Antigravity IDE `image-generator` subagents, ComfyUI watchers, or
any external image model with ZERO race conditions:
1. Producer writes `bridge/requests/<idempotency_key>.json` via `.tmp -> fsync -> os.replace`.
2. Worker writes `bridge/responses/<idempotency_key>.png` + `.done` JSON containing `png_sha256`.
3. Consumer ingests ONLY when both `.png` and `.done` exist and SHA-256 matches.
"""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

from PIL import Image

from ..domain.enums import ModelDialect
from ..domain.errors import QuotaDeferredError, StateCorruptionError
from ..state.json_store import sha256_file
from .protocol import AdapterCapabilities, GenerationRequest, GenerationResult


class StagedFolderBridgeAdapter:
    """Atomic staged-folder adapter for IDE subagents and external generation workers."""

    def __init__(self, bridge_dir: Path) -> None:
        self._bridge_dir = bridge_dir.resolve()
        self._requests_dir = self._bridge_dir / "requests"
        self._responses_dir = self._bridge_dir / "responses"
        self._requests_dir.mkdir(parents=True, exist_ok=True)
        self._responses_dir.mkdir(parents=True, exist_ok=True)

    @property
    def bridge_dir(self) -> Path:
        return self._bridge_dir

    @property
    def requests_dir(self) -> Path:
        return self._requests_dir

    @property
    def responses_dir(self) -> Path:
        return self._responses_dir

    @property
    def capabilities(self) -> AdapterCapabilities:
        return AdapterCapabilities(
            adapter_name="staged_bridge",
            dialect=ModelDialect.GEMINI,
            supports_reference_image=True,
            max_reference_images=1,
            supported_aspects=("1:1", "4:3", "16:9"),
        )

    def write_fulfilled_response(self, idempotency_key: str, source_image_path: Path) -> Path:
        """Helper used by subagent/CLI orchestrators to commit a finished sheet atomically."""
        im = Image.open(source_image_path).convert("RGB")
        png_dst = self._responses_dir / f"{idempotency_key}.png"
        png_tmp = self._responses_dir / f"{idempotency_key}.png.tmp"
        im.save(png_tmp, format="PNG")
        os.replace(str(png_tmp), str(png_dst))

        digest = sha256_file(png_dst)
        done_dst = self._responses_dir / f"{idempotency_key}.done"
        done_tmp = self._responses_dir / f"{idempotency_key}.done.tmp"
        payload = json.dumps(
            {"idempotency_key": idempotency_key, "png_sha256": digest, "width": im.width, "height": im.height},
            indent=2,
            sort_keys=True,
        ).encode("utf-8")
        with done_tmp.open("wb") as f:
            f.write(payload)
            f.flush()
            os.fsync(f.fileno())
        os.replace(str(done_tmp), str(done_dst))
        return png_dst

    def generate(self, request: GenerationRequest) -> GenerationResult:
        key = request.idempotency_key
        resp_png = self._responses_dir / f"{key}.png"
        resp_done = self._responses_dir / f"{key}.done"

        if resp_png.exists() and resp_done.exists():
            meta = json.loads(resp_done.read_text(encoding="utf-8"))
            actual_sha = sha256_file(resp_png)
            if actual_sha != meta.get("png_sha256"):
                raise StateCorruptionError(
                    f"Bridge response SHA-256 mismatch for {resp_png}",
                    details={"expected": meta.get("png_sha256"), "actual": actual_sha},
                )
            request.output_path.parent.mkdir(parents=True, exist_ok=True)
            tmp_out = request.output_path.with_suffix(".png.tmp")
            shutil.copy2(resp_png, tmp_out)
            os.replace(str(tmp_out), str(request.output_path))
            return GenerationResult(
                output_path=request.output_path,
                png_sha256=actual_sha,
                width=int(meta["width"]),
                height=int(meta["height"]),
                idempotency_key=key,
                metadata={"bridge_fulfilled": True},
            )

        # Otherwise emit atomic request manifest and pause cleanly via QuotaDeferredError
        req_dst = self._requests_dir / f"{key}.json"
        if not req_dst.exists():
            req_tmp = self._requests_dir / f"{key}.json.tmp"
            req_payload = json.dumps(
                {
                    "idempotency_key": key,
                    "action_name": request.action_name,
                    "aspect_ratio": request.aspect_ratio,
                    "target_size_px": list(request.target_size_px),
                    "control_board_path": str(request.control_board_path) if request.control_board_path else None,
                    "control_board_sha256": request.control_board_sha256,
                    "output_path": str(request.output_path),
                    "compiled_prompt": request.compiled_prompt,
                },
                indent=2,
                ensure_ascii=False,
            ).encode("utf-8")
            with req_tmp.open("wb") as f:
                f.write(req_payload)
                f.flush()
                os.fsync(f.fileno())
            os.replace(str(req_tmp), str(req_dst))

        raise QuotaDeferredError(
            f"Staged request queued at {req_dst}; awaiting subagent/worker image drop at {resp_png}.",
            retry_after_seconds=5.0,
            idempotency_key=key,
            details={"request_json": str(req_dst), "expected_response_png": str(resp_png)},
        )
