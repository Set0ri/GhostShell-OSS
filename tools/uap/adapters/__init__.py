"""Model-agnostic image generation adapters (`google_genai`, `staged_bridge`, `mock_adapter`)."""

from __future__ import annotations

from .google_genai import GoogleGenAIImageAdapter
from .mock_adapter import DeterministicMockImageAdapter
from .protocol import AdapterCapabilities, GenerationRequest, GenerationResult, ImageGeneratorAdapter
from .staged_bridge import StagedFolderBridgeAdapter

__all__ = [
    "AdapterCapabilities",
    "DeterministicMockImageAdapter",
    "GenerationRequest",
    "GenerationResult",
    "GoogleGenAIImageAdapter",
    "ImageGeneratorAdapter",
    "StagedFolderBridgeAdapter",
]
