# Changelog

All notable changes to GhostShell will be documented in this file.

## [1.0.0] - 2026-11-11
### Added
- Dual-stack open-source release for **Windows 10/11** and **Android 8.0+** (Desktop Electron `1.0` + `2.0`, Android Jetpack Compose `1.0` + `2.0`), with **macOS & iOS** C-ABI foundation staged in `v2/apps/apple_hal/` (coming soon).
- Super-easy 1-click & CLI launchers: `Start-GhostShell.bat`, `install-and-run.ps1`, and `scripts/dev.py` (`doctor`, `install`, `run`, `android`, `check`, `test`, `screenshots`).
- Canonical `/assets/` pipeline with 16 original IP-clean companions + 2 procedural vector rigs (`PROVENANCE.json` SHA-256 verified).
- Modular 10-crate Rust 2.0 engine (`ghostnshell-ffi/src/host_runtime/*.rs` with typed `RpcErrorCode` envelopes and `.corrupt.bak` quarantine recovery) and official 15-tool AGY MCP bridge.
- Modular, JSDoc-typed (`checkJs: true`) Desktop `2.0` & `1.0` overlay and resilient CRUD storage layers (`crud_store.js`, `storage_crud.js`).
- Deterministic Retina `2x` `.webp` & animated `.gif` visual gallery (`docs/media/screenshots/`) backed by Electron offscreen capture + Android `Roborazzi` Pixel 8 screenshot tests (`GhostShellMobileScreenshotTest`, `GhostNShellVisualScreenshotTest`).
