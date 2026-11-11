"""Vendor-neutral `ImageGeneratorAdapter` protocol and request/response contracts (`Spec v3.2`)."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, Optional, Protocol, Tuple

from ..domain.enums import ModelDialect
from ..domain.ir import canonical_sha256


@dataclass(frozen=True)
class AdapterCapabilities:
    adapter_name: str
    dialect: ModelDialect
    supports_reference_image: bool = True
    max_reference_images: int = 1
    supported_aspects: Tuple[str, ...] = ("1:1", "4:3", "16:9")


@dataclass(frozen=True)
class GenerationRequest:
    action_name: str
    compiled_prompt: str
    prompt_ir_digest: str
    control_board_path: Optional[Path]
    control_board_sha256: str
    aspect_ratio: str
    target_size_px: Tuple[int, int]
    output_path: Path
    seed: int = 42
    model_id: str = "gemini-3.1-flash-image"

    @property
    def idempotency_key(self) -> str:
        return canonical_sha256(
            {
                "prompt_ir_digest": self.prompt_ir_digest,
                "control_board_sha256": self.control_board_sha256,
                "aspect_ratio": self.aspect_ratio,
                "target_size_px": list(self.target_size_px),
                "seed": self.seed,
                "model_id": self.model_id,
            }
        )


@dataclass(frozen=True)
class GenerationResult:
    output_path: Path
    png_sha256: str
    width: int
    height: int
    idempotency_key: str
    metadata: Dict[str, object] = field(default_factory=dict)


class ImageGeneratorAdapter(Protocol):
    """Protocol implemented by Gemini, Flux, OpenAI Images, ComfyUI, StagedBridge, and Mock adapters."""

    @property
    def capabilities(self) -> AdapterCapabilities: ...

    def generate(self, request: GenerationRequest) -> GenerationResult: ...
