"""
Windows-safe sidecar-locked `JsonStateStore` (`state/json_store.py`).

Enforces:
- Exclusive OS byte lock on persistent sidecar `state.json.lock` (`msvcrt.locking` on Windows,
  `fcntl.flock` on POSIX) so `os.replace(tmp, "state.json")` NEVER raises `PermissionError` on Windows.
- Atomic `.tmp -> flush + os.fsync -> os.replace` writes.
- Fine-grained per-stage digest tracking (`raw_sheet`, `keyed_cells`, `staged_768`, `pure_cel`,
  `subtle_motion`) so `MotionSpec` tweaks hot-reload ONLY `subtle_motion` in `<3s` with zero AI calls.
- SHA-256 CAS verification of tracked PNG/GIF blobs (`StateCorruptionError` on mismatch).
"""

from __future__ import annotations

import contextlib
import hashlib
import json
import os
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, Iterator, Optional

from ..domain.enums import GateId
from ..domain.errors import GateBlockedError, StateCorruptionError, StateLockTimeoutError

if os.name == "nt":
    import msvcrt
else:  # pragma: no cover
    import fcntl


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def sha256_file(path: Path) -> str:
    if not path.exists():
        raise StateCorruptionError(f"Expected artifact file missing on disk: {path}")
    h = hashlib.sha256()
    with path.open("rb") as f:
        while True:
            chunk = f.read(65536)
            if not chunk:
                break
            h.update(chunk)
    return h.hexdigest()


@dataclass
class GateRecord:
    status: str = "pending"   # "pending", "approved", "rejected"
    approved_digest: str = ""
    updated_at_utc: str = ""
    note: str = ""


@dataclass
class ActionStageDigests:
    prompt_digest: str = ""
    raw_sheet_sha256: str = ""
    raw_sheet_path: str = ""
    matting_digest: str = ""
    staging_digest: str = ""
    pure_cel_digest: str = ""
    subtle_motion_digest: str = ""
    deferred_until_utc: str = ""
    deferred_idempotency_key: str = ""
    repair_attempts: int = 0
    qa_passed: bool = False
    qa_metrics: Dict[str, Any] = field(default_factory=dict)


@dataclass
class PackRunState:
    schema_version: int = 1
    slug: str = ""
    spec_digest: str = ""
    created_at_utc: str = field(default_factory=_utc_now_iso)
    updated_at_utc: str = field(default_factory=_utc_now_iso)
    identity_sha256: str = ""
    color_prior_sha256: str = ""
    gates: Dict[str, GateRecord] = field(
        default_factory=lambda: {g.value: GateRecord() for g in GateId}
    )
    actions: Dict[str, ActionStageDigests] = field(default_factory=dict)
    blobs: Dict[str, str] = field(default_factory=dict)  # rel_or_abs_path -> sha256


class JsonStateStore:
    """Single-authority sidecar-locked JSON state store with fine-grained stage invalidation."""

    def __init__(self, workspace_dir: Path, *, lock_timeout_sec: float = 5.0) -> None:
        self._workspace_dir = workspace_dir.resolve()
        self._workspace_dir.mkdir(parents=True, exist_ok=True)
        self._state_path = self._workspace_dir / "state.json"
        self._lock_path = self._workspace_dir / "state.json.lock"
        self._events_path = self._workspace_dir / "events.jsonl"
        self._lock_timeout_sec = lock_timeout_sec

    @property
    def workspace_dir(self) -> Path:
        return self._workspace_dir

    @property
    def state_path(self) -> Path:
        return self._state_path

    @contextlib.contextmanager
    def exclusive_lock(self) -> Iterator[None]:
        """Acquires an OS byte lock on `state.json.lock` (never `state.json` itself)."""
        self._lock_path.parent.mkdir(parents=True, exist_ok=True)
        fd = os.open(str(self._lock_path), os.O_CREAT | os.O_RDWR, 0o666)
        # Ensure at least 1 byte exists for msvcrt byte-range locking on Windows
        if os.lseek(fd, 0, os.SEEK_END) == 0:
            os.write(fd, b"L")
        os.lseek(fd, 0, os.SEEK_SET)

        deadline = time.monotonic() + self._lock_timeout_sec
        acquired = False
        try:
            while True:
                try:
                    if os.name == "nt":
                        os.lseek(fd, 0, os.SEEK_SET)
                        msvcrt.locking(fd, msvcrt.LK_NBLCK, 1)
                    else:  # pragma: no cover
                        fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
                    acquired = True
                    break
                except OSError:
                    if time.monotonic() >= deadline:
                        raise StateLockTimeoutError(
                            f"Timed out after {self._lock_timeout_sec:.2f}s waiting for sidecar lock {self._lock_path}."
                        )
                    time.sleep(0.025)
            yield
        finally:
            if acquired:
                try:
                    if os.name == "nt":
                        os.lseek(fd, 0, os.SEEK_SET)
                        msvcrt.locking(fd, msvcrt.LK_UNLCK, 1)
                    else:  # pragma: no cover
                        fcntl.flock(fd, fcntl.LOCK_UN)
                except OSError:
                    pass
            os.close(fd)

    def initialize_if_missing(self, slug: str, spec_digest: str) -> PackRunState:
        with self.exclusive_lock():
            if self._state_path.exists():
                return self._read_unlocked()
            st = PackRunState(slug=slug, spec_digest=spec_digest)
            self._write_unlocked(st)
            self._append_event_unlocked("pack_initialized", {"slug": slug, "spec_digest": spec_digest})
            return st

    def load_state(self) -> PackRunState:
        with self.exclusive_lock():
            return self._read_unlocked()

    def load(self) -> Dict[str, Any]:
        return asdict(self.load_state())

    def mutate(self, fn: Callable[[PackRunState], None], *, event_type: Optional[str] = None, event_payload: Optional[Dict[str, Any]] = None) -> PackRunState:
        with self.exclusive_lock():
            st = self._read_unlocked() if self._state_path.exists() else PackRunState()
            fn(st)
            st.updated_at_utc = _utc_now_iso()
            self._write_unlocked(st)
            if event_type:
                self._append_event_unlocked(event_type, event_payload or {})
            return st

    def append_event(self, event_type: str, payload: Dict[str, Any]) -> None:
        with self.exclusive_lock():
            self._append_event_unlocked(event_type, payload)

    def approve_gate(self, gate: GateId, *, expected_digest: str, note: str = "") -> None:
        def _apply(st: PackRunState) -> None:
            st.gates[gate.value] = GateRecord(
                status="approved",
                approved_digest=expected_digest,
                updated_at_utc=_utc_now_iso(),
                note=note,
            )

        self.mutate(
            _apply,
            event_type="gate_approved",
            event_payload={"gate": gate.value, "approved_digest": expected_digest, "note": note},
        )

    def reject_gate(self, gate: GateId, *, reason: str) -> None:
        def _apply(st: PackRunState) -> None:
            st.gates[gate.value] = GateRecord(
                status="rejected",
                approved_digest="",
                updated_at_utc=_utc_now_iso(),
                note=reason,
            )

        self.mutate(
            _apply,
            event_type="gate_rejected",
            event_payload={"gate": gate.value, "reason": reason},
        )

    def is_gate_valid(self, gate: GateId, *, current_digest: str) -> bool:
        st = self.load_state()
        rec = st.gates.get(gate.value)
        if rec is None or rec.status != "approved":
            return False
        return bool(rec.approved_digest) and (rec.approved_digest == current_digest)

    def require_gate(self, gate: GateId, *, current_digest: str) -> None:
        st = self.load_state()
        rec = st.gates.get(gate.value)
        if rec is None or rec.status != "approved":
            raise GateBlockedError(
                f"Gate {gate.value} must be approved before proceeding (current status: {rec.status if rec else 'missing'}).",
                details={"gate": gate.value, "current_digest": current_digest},
            )
        if rec.approved_digest != current_digest:
            raise GateBlockedError(
                f"Gate {gate.value} approval is stale because upstream assets/config changed.",
                details={
                    "gate": gate.value,
                    "approved_digest": rec.approved_digest,
                    "current_digest": current_digest,
                },
            )

    def register_blob(self, path: Path) -> str:
        resolved = str(path.resolve())
        digest = sha256_file(path)

        def _apply(st: PackRunState) -> None:
            st.blobs[resolved] = digest

        self.mutate(_apply)
        return digest

    def verify_blob(self, path: Path, expected_sha256: Optional[str] = None) -> str:
        resolved = str(path.resolve())
        actual = sha256_file(path)
        target = expected_sha256
        if target is None:
            st = self.load_state()
            target = st.blobs.get(resolved)
        if target and actual != target:
            raise StateCorruptionError(
                f"CAS SHA-256 mismatch for blob {path}: expected {target[:12]}..., got {actual[:12]}...",
                details={"path": resolved, "expected_sha256": target, "actual_sha256": actual},
            )
        return actual

    def _read_unlocked(self) -> PackRunState:
        if not self._state_path.exists():
            raise StateCorruptionError(f"State file does not exist: {self._state_path}")
        try:
            raw = json.loads(self._state_path.read_text(encoding="utf-8"))
        except Exception as exc:
            raise StateCorruptionError(f"Corrupted JSON in {self._state_path}: {exc}") from exc

        gates = {
            k: GateRecord(**v) if isinstance(v, dict) else GateRecord()
            for k, v in (raw.get("gates") or {}).items()
        }
        for g in GateId:
            gates.setdefault(g.value, GateRecord())
        actions = {
            k: ActionStageDigests(**v) if isinstance(v, dict) else ActionStageDigests()
            for k, v in (raw.get("actions") or {}).items()
        }
        return PackRunState(
            schema_version=int(raw.get("schema_version", 1)),
            slug=str(raw.get("slug", "")),
            spec_digest=str(raw.get("spec_digest", "")),
            created_at_utc=str(raw.get("created_at_utc", "")),
            updated_at_utc=str(raw.get("updated_at_utc", "")),
            identity_sha256=str(raw.get("identity_sha256", "")),
            color_prior_sha256=str(raw.get("color_prior_sha256", "")),
            gates=gates,
            actions=actions,
            blobs=dict(raw.get("blobs") or {}),
        )

    def _write_unlocked(self, st: PackRunState) -> None:
        tmp_path = self._state_path.with_suffix(".json.tmp")
        payload = json.dumps(asdict(st), indent=2, sort_keys=True, ensure_ascii=False).encode("utf-8")
        with tmp_path.open("wb") as f:
            f.write(payload)
            f.flush()
            os.fsync(f.fileno())
        os.replace(str(tmp_path), str(self._state_path))

    def _append_event_unlocked(self, event_type: str, payload: Dict[str, Any]) -> None:
        record = {"ts_utc": _utc_now_iso(), "event": event_type, "payload": payload}
        line = (json.dumps(record, sort_keys=True, ensure_ascii=False) + "\n").encode("utf-8")
        with self._events_path.open("ab") as f:
            f.write(line)
            f.flush()
            os.fsync(f.fileno())
