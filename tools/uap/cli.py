"""
`uap` Command-Line Interface (`cli.py` — `Spec v3.2`).

Commands:
- `stage1`: Runs Stage 1 baseline ingestion/generation -> builds Gate-1 Turnkey Studio Sheet & Canary Control Boards.
- `status`: Prints current Gate approvals, identity/prior digests, and action QA status.
- `approve`: Approves a gate (`G1`, `G2`, `G4`) and locks its cryptographic upstream digest.
- `reject`: Rejects a gate with a note.
- `run`: Runs canary (`--canary`) or explicit `--actions` (`--adapter genai|bridge|mock`).
- `render-only`: Re-renders `subtle_motion` / staging in `<3s` with zero AI calls.
- `sync`: Executes backed-up journaled flat sync to Desktop Electron & Android after `G4` approval.
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path
from typing import Optional, Sequence

from .adapters.google_genai import GoogleGenAIImageAdapter
from .adapters.mock_adapter import DeterministicMockImageAdapter
from .adapters.protocol import ImageGeneratorAdapter
from .adapters.staged_bridge import StagedFolderBridgeAdapter
from .domain.enums import GateId
from .domain.specs import load_pack_spec
from .engine import UniversalAnimationPipeline

REPO_ROOT = Path(__file__).resolve().parents[2]


def _make_adapter(name: str, workspace_dir: Path) -> ImageGeneratorAdapter:
    if name == "mock":
        return DeterministicMockImageAdapter()
    if name == "bridge":
        return StagedFolderBridgeAdapter(workspace_dir / "bridge")
    return GoogleGenAIImageAdapter()


def build_arg_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="uap", description="Universal Model-Agnostic Character Animation Pipeline (Spec v3.2)")
    p.add_argument("--pack", required=True, help="Path to YAML/JSON CharacterPackSpec (e.g. tools/uap/packs/ghostshell.yaml)")
    p.add_argument("--workspace", default=None, help="Pipeline state/artifact workspace directory")
    p.add_argument("--adapter", choices=["genai", "bridge", "mock"], default="bridge", help="Image generation adapter")

    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("stage1", help="Run Stage 1 Baseline & build Gate-1 Turnkey Studio Sheet")
    sub.add_parser("status", help="Show Gate 1-4 states and completed actions")

    p_app = sub.add_parser("approve", help="Approve Gate (G1, G2, or G4)")
    p_app.add_argument("gate", choices=["G1", "G2", "G4"])
    p_app.add_argument("--note", default="Approved by user")

    p_rej = sub.add_parser("reject", help="Reject Gate (G1, G2, or G4)")
    p_rej.add_argument("gate", choices=["G1", "G2", "G4"])
    p_rej.add_argument("--reason", required=True)

    p_run = sub.add_parser("run", help="Run canary or specified actions")
    p_run.add_argument("--actions", nargs="*", default=None, help="Specific action names (defaults to canary_actions)")

    p_ro = sub.add_parser("render-only", help="<3s hot-reload of subtle_motion / staging without AI calls")
    p_ro.add_argument("--actions", nargs="*", default=None)

    p_sync = sub.add_parser("sync", help="Publish Gate-4 approved pack to Desktop Electron & Android")
    p_sync.add_argument("--desktop-root", default=str(REPO_ROOT / "assets" / "characters"))
    p_sync.add_argument("--android-root", default=str(REPO_ROOT / "assets" / "characters"))
    return p


def main(argv: Optional[Sequence[str]] = None) -> int:
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    pack_path = Path(args.pack).resolve()
    pack = load_pack_spec(pack_path)
    ws = Path(args.workspace).resolve() if args.workspace else (REPO_ROOT / "artifacts" / "uap_runs" / pack.slug)
    adapter = _make_adapter(args.adapter, ws)
    pipe = UniversalAnimationPipeline(pack=pack, workspace_dir=ws, adapter=adapter)

    if args.cmd == "stage1":
        res = pipe.run_stage1_baseline()
        print(
            json.dumps(
                {
                    "status": "gate1_ready_for_confirmation",
                    "slug": pack.slug,
                    "turnkey_sheet_path": str(res.turnkey_sheet_path),
                    "identity_sha256": res.identity_sha256,
                    "color_prior_sha256": res.color_prior_sha256,
                    "gate1_digest": res.gate1_digest,
                    "metrics": res.metrics.to_dict(),
                    "sample_control_boards": {k: str(v) for k, v in res.sample_control_boards.items()},
                },
                indent=2,
            )
        )
        return 0

    if args.cmd == "status":
        print(json.dumps(pipe.store.load(), indent=2))
        return 0

    if args.cmd == "approve":
        digest = pipe.approve_gate(GateId(args.gate), note=args.note)
        print(json.dumps({"approved_gate": args.gate, "locked_digest": digest}, indent=2))
        return 0

    if args.cmd == "reject":
        pipe.store.reject_gate(GateId(args.gate), reason=args.reason)
        print(json.dumps({"rejected_gate": args.gate, "reason": args.reason}, indent=2))
        return 0

    if args.cmd == "run":
        out = pipe.run_actions(args.actions, render_only=False)
        print(json.dumps(out, indent=2))
        return 0

    if args.cmd == "render-only":
        out = pipe.run_actions(args.actions, render_only=True)
        print(json.dumps(out, indent=2))
        return 0

    if args.cmd == "sync":
        rec = pipe.sync_release(desktop_root=Path(args.desktop_root), android_root=Path(args.android_root))
        print(
            json.dumps(
                {
                    "release_id": rec.release_id,
                    "files_synced": rec.files_synced,
                    "manifest_sha256": rec.manifest_sha256,
                    "desktop_dir": str(rec.desktop_dir),
                    "android_dir": str(rec.android_dir),
                },
                indent=2,
            )
        )
        return 0

    return 1


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
