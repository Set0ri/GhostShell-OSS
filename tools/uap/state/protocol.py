"""Protocol definition for single-authority state management (`Spec v3.2`)."""

from __future__ import annotations

from pathlib import Path
from typing import Any, Dict, Optional, Protocol

from ..domain.enums import GateId


class StateStoreProtocol(Protocol):
    """Abstract protocol for durable pipeline state, CAS blob integrity, and gate approvals."""

    @property
    def workspace_dir(self) -> Path: ...

    def load(self) -> Dict[str, Any]: ...

    def append_event(self, event_type: str, payload: Dict[str, Any]) -> None: ...

    def approve_gate(self, gate: GateId, *, expected_digest: str, note: str = "") -> None: ...

    def reject_gate(self, gate: GateId, *, reason: str) -> None: ...

    def is_gate_valid(self, gate: GateId, *, current_digest: str) -> bool: ...

    def register_blob(self, path: Path) -> str: ...

    def verify_blob(self, path: Path, expected_sha256: Optional[str] = None) -> str: ...
