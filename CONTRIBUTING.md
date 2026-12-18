# Contributing to GhostShell

Thank you for contributing to **GhostShell**! We welcome bug fixes, performance improvements, new original companion packs, animation recipes, and cross-platform polish.

## Platform Availability

- **Supported Today**: **Windows 10/11** (Electron `35.7.5` Desktop Hub & Transparent Shimeji Overlay, `1.0` & `2.0`) and **Android 8.0+ / API 26+** (Jetpack Compose Hub & Pass-Through System Overlay, `1.0` & `2.0`).
- **Coming Soon**: **macOS & iOS** (C-ABI, Metal & SwiftUI HAL scaffolded in `v2/apps/apple_hal/`).

## Development Prerequisites

- **Node.js**: v20+ (`npm`) for `apps/desktop/`, `v2/apps/desktop/`, `v2/apps/shell_ui_rig/`, and `integrations/mcp/plugins/ghostnshell-agy-bridge/`
- **Rust**: Stable toolchain (`rustfmt`, `clippy`) for `v2/crates/`
- **Python**: v3.11+ (`pytest`, `numpy`, `pillow`, `pyyaml`) for `scripts/dev.py`, `tools/uap/`, `tools/pipelines/`, `tests/integration/`, and `scripts/visual/`
- **Android**: JDK 17+ & Android SDK (API 34+) for `app/` and `v2/apps/android/`

Run `python scripts/dev.py doctor` (or `Start-GhostShell.bat --doctor` on Windows) at any time to verify your local toolchain.

## Architectural Invariants

1. **Zero Borders Policy (`INV-01`)**:
   - Strictly enforce `border: none !important;` across all CSS cards, modals, buttons, and overlays, and never use `Modifier.border(` or `BorderStroke(` in Jetpack Compose. Depth is achieved via `backdrop-filter: blur(24px)` (`Modifier.liquidGlassBlur(24.dp)`), translucent surfaces, and soft ambient drop shadows.
2. **Rust 5-Crate External Runtime Ceiling (`INV-04`)**:
   - `v2/Cargo.toml` permits only the 5 approved workspace runtime dependencies (`serde`, `serde_json`, `bytemuck`, `parking_lot`, `rayon`). Do not add `tokio`, `reqwest`, `anyhow`, or `thiserror`.
3. **Modular Domain Boundaries & Typed CRUD Fallbacks**:
   - Keep `v2/crates/ghostnshell-ffi/src/host_runtime/` split cleanly by domain (`persistence`, `assets`, and per-view RPC modules) with typed `RpcErrorCode` envelopes and corrupt-state quarantine recovery, and keep Desktop `2.0` overlay chrome modularized under `v2/apps/desktop/renderer/js/overlay/`.
4. **1:1 Desktop & Android Parity**:
   - User-facing features, settings cascade controls, casings, and companion actions must remain synchronized between Electron desktop and Android Compose/Overlay hosts, with `dataflow.md` updated to reflect any architectural changes.
5. **Canonical Asset Tree & BYO Pack Provenance**:
   - Shared assets live once under `/assets/` (`characters/`, `textures/`, `brand/`, `recipes/`) and must be registered in `assets/PROVENANCE.json` under an OSI/Creative Commons license (`CC-BY-4.0` or `MIT`).

## Pre-Submission Verification Suite

Before opening a Pull Request, run the unified developer checks and test suites from the repository root:

```bash
# 1. Unified Toolchain Doctor, Format/Clippy/Lint & Strict Hygiene Gate
python scripts/dev.py doctor
python scripts/dev.py check
python scripts/oss/verify_hygiene.py --strict
python scripts/oss/test_oss_release.py --target . --fast --strict

# 2. Rust Workspace & Reproducible Binary Check
cargo fmt --manifest-path v2/Cargo.toml --all -- --check
cargo clippy --manifest-path v2/Cargo.toml --workspace --all-targets -- -D warnings
cargo test --manifest-path v2/Cargo.toml --workspace
python scripts/oss/cargo_reproducible.py --manifest-path v2/Cargo.toml --build-release-bin host_bridge --verify-binaries v2/target/release

# 3. Desktop 1.0, Desktop 2.0 & Shell UI Rig Suites
cd apps/desktop && npm test && cd ..
cd v2/apps/desktop && npm test && cd ../../..
cd v2/apps/shell_ui_rig && npm test && cd ../../..

# 4. Python UAP, v2 E2E & Visual Gallery Integrity Suites
python -m pytest tools/uap tests/integration -q
```
