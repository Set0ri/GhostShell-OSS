"""Top-level CLI entrypoint (`python tools/uap.py ...`) for Universal Animation Pipeline (`Spec v3.2`)."""

from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from tools.uap.cli import main


if __name__ == "__main__":
    raise SystemExit(main())
