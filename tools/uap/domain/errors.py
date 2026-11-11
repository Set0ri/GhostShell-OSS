"""Typed exception hierarchy with structured context and fallback diagnostics (`Spec v3.2`)."""

from __future__ import annotations

from typing import Any, Dict, Optional


class PipelineError(Exception):
    """Base typed exception for all `universal_animation_pipeline` operations."""

    error_code: str = "PIPELINE_ERROR"

    def __init__(self, message: str, *, details: Optional[Dict[str, Any]] = None) -> None:
        super().__init__(message)
        self.message = message
        self.details: Dict[str, Any] = dict(details or {})

    def to_dict(self) -> Dict[str, Any]:
        return {
            "error_code": self.error_code,
            "message": self.message,
            "details": self.details,
        }


class SpecValidationError(PipelineError):
    """Raised when a YAML/JSON `CharacterPackSpec` or `ActionSpec` violates schema invariants."""

    error_code = "SPEC_VALIDATION_ERROR"


class AdapterCapabilityError(PipelineError):
    """Raised when an `ImageGeneratorAdapter` lacks required capabilities or credentials."""

    error_code = "ADAPTER_CAPABILITY_ERROR"


class QuotaDeferredError(PipelineError):
    """Raised on HTTP 429 / `RESOURCE_EXHAUSTED` so `StateStore` persists durable `Deferred` retry state."""

    error_code = "QUOTA_DEFERRED"

    def __init__(
        self,
        message: str,
        *,
        retry_after_seconds: float = 30.0,
        idempotency_key: str = "",
        details: Optional[Dict[str, Any]] = None,
    ) -> None:
        merged = dict(details or {})
        merged.update({"retry_after_seconds": retry_after_seconds, "idempotency_key": idempotency_key})
        super().__init__(message, details=merged)
        self.retry_after_seconds = retry_after_seconds
        self.idempotency_key = idempotency_key


class GateBlockedError(PipelineError):
    """Raised when downstream execution or sync is attempted before required Gate approval or after digest drift."""

    error_code = "GATE_BLOCKED"


class SheetQAError(PipelineError):
    """Raised when a sprite sheet fails Gate-3 deterministic QA beyond bounded auto-repair."""

    error_code = "SHEET_QA_FAILED"


class StateLockTimeoutError(PipelineError):
    """Raised when sidecar `state.json.lock` cannot be acquired within the configured timeout."""

    error_code = "STATE_LOCK_TIMEOUT"


class StateCorruptionError(PipelineError):
    """Raised when `state.json` or CAS blob SHA-256 verification detects tampering or truncation."""

    error_code = "STATE_CORRUPTION"


class SyncRollbackError(PipelineError):
    """Raised when flat release sync fails and triggers automatic journaled rollback."""

    error_code = "SYNC_ROLLBACK"
