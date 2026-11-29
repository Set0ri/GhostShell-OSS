# Android 2.0 Host, CI Matrix, Workbench & Release Milestones

## 12. Android 2.0 Host (`v2/apps/android/`) & Live Non-Mocked E2E Verification (`v2/tests/`)

1. **Modularized Android Subpackages & Packaged NDK `.so` Binaries (`v2/apps/android/app/src/main/`)**:
   - `jniLibs/{arm64-v8a,x86_64}/libghostnshell_ffi.so`: Cross-compiled Rust NDK shared libraries (`EM_AARCH64` & `EM_X86_64`, `> 2 MB` each, verified in `test_wave4_parity_e2e.py` and `test_v1_full_parity_e2e.py` for HEAD symbols `Invalid SafeLinearRegex pattern:`, `VerifiedReady`, `pomodoro_timer`, `widget_ids`, `luffy_gear5_24fps`, `rei_ayanami_24fps`, and `transform_gear5`) packaged inside `app-debug.apk` and bridged via `NativeEngine.kt` (`createWithDir`, `spawnWithShell`, zero-copy 64-byte `DirectByteBuffer` snapshots, JSON-RPC `executeRpcMap`, and `SharedPreferences` + Rust state durability).
   - `engine/`: `AndroidHostRuntime.kt`, `AndroidCatalogAiHandlers.kt` & `AiProviderHttpHelper.kt` (`endpoint_override` `/models` pricing, `Gemini` `inlineData` + `thought` filter, `Claude` `image` + `thinking` skip, `OpenRouter` `image_url`, actual `usage` token settlement & HTTP error refund), `AndroidRpcDelegates.kt` & `SwarmRulesAndMacros.kt` (`SafeLinearRegexKt` Thompson NFA with `512`-byte / `1024`-state caps, empty-pattern rejection, `-32602` RPC validation, and `scope: "pattern"` + `message_pattern` + `partner_pattern`), `StudioGenUiEngine.kt` (dense `8 KB` `pqCodesDense` SoA array + `CANONICAL_WIDGET_ALIASES` & `widget_%04d` $O(1)$ Wyhash parity), `AndroidPersistence.kt` (4-level cascade + 50 character defaults + size/physics sliders + `user_display_name` + `Random(seed)`), and `StudioImageSlicer.kt`.
   - `overlay/`: `GhostOverlayService.kt` (multi-companion dynamically scaled floating touch handles + floating satellite `ActionDockWing`, `OverlayTalkPanel` with soft-keyboard IME focus toggling, `OverlayCloseTarget`, `OverlayVisionPanel`, `OverlayPerformancePanel`, `OverlayImagePickerActivity`, `OverlayMediaProjectionActivity`), `ShellOverlayView.kt` (multi-companion pointer routing, read-only Observer Mode, and pre-snap `VelocityTracker` ballistic fling), `OverlayInteractionPanels.kt`, `OverlayDockAndBench.kt`, and `VectorRigCanvas.kt`.
   - `sensory/`: `AndroidSensoryController.kt` (speech recognizer, screenshot/image attachment, 16px-aligned `MediaCodec` H.264 MP4 clip capture lifecycle, and `3-min` AFK-aware OODA controller).
   - `ui/`: `GhostTheme.kt` (`Modifier.liquidGlassBlur(24.dp)`, borderless `LiquidGlassToggle`, zero `Modifier.border`/`BorderStroke`/`Outlined*`/stock `Switch`), `MainActivity.kt`, `FeatureEligibilityGovernor`, `CrashHandler`, and 8 Compose screens matching the Desktop Control Hub 1:1 (including `ChatHistoryScreen`, `SettingsCascadeScreen` size/physics sliders, 13-preset HD2D stage, and 7-phase vector NUX).
2. **100% Live Non-Mocked E2E Verification Harness (`v2/tests/`)**:
   - `live_harness.py` spawns the real compiled `target/release/host_bridge` over stdio and HTTP in isolated temp directories (supporting `restart()` durability checks, `bridge.js` stdio MCP batches, and real `ghostnshell_pipeline` PNG/GIF byte generation).
   - `run_all_tests.py` executes **15 live suites** (`test_ui_lint.py`, `test_catalog.py`, `test_setup_budget.py`, `test_behavior_simulation.py`, `test_ui_interaction.py`, `test_lab_v2_hooks.py`, `test_agy_bridge.py`, `test_durable_recovery.py`, `test_pipelines_and_hosts.py`, `test_adversarial_m3_challenger.py`, `test_m6_adversarial_bridge.py`, `test_mcp_robustness_empirical.py`, `test_wave4_parity_e2e.py`, `test_v1_full_parity_e2e.py`, and `test_round1_audit_fixes_e2e.py`) with zero mock engine classes alongside `benchmark_offline_hooks.py` (`< 150ms` Node / `< 50ms` Rust using minimal clean OS + `GHOSTNSHELL_*` subprocess environments).

---

---

---

## 14. Continuous Integration Matrix & Security Invariants

The open-source repository maintains five continuous integration workflows (`.github/workflows/`) enforcing dual-stack parity, platform builds, hygiene, and architectural ceilings on every pull request and push:

| Workflow File | Target Stack / Subsystem | Key Verification Tasks | Execution Triggers |
|---|---|---|---|
| `ci-rust.yml` | Rust 2.0 Engine (`v2/crates/`) | `cargo fmt --check`, `cargo clippy -D warnings`, `cargo test`, 5-crate runtime ceiling audit | Push / PR touching `v2/**` |
| `ci-desktop.yml` | Desktop 1.0 & 2.0 | `node desktop_electron/tests/test_electron_parity.js` (349 tests), `node v2/apps/desktop/smoke_test.js` | Push / PR touching `desktop_electron/**`, `v2/apps/desktop/**`, `assets/**` |
| `ci-android.yml` | Android 1.0 & 2.0 | `./gradlew :app:testDebugUnitTest :app:assembleDebug` across 1.0 and 2.0 | Push / PR touching `app/**`, `v2/apps/android/**` |
| `ci-python-uap.yml` | Universal Animation Pipeline | `pytest tools/uap -v` across 16 UAP invariants | Push / PR touching `tools/uap/**` |
| `hygiene-gates.yml` | Full Workspace Hygiene | `verify_hygiene.py --strict`, `test_oss_release.py --fast --strict` (0 PII, 0 host paths, 0 keys, 0 borders, pack < 105MB) | Push / PR on all branches |

### 14.1 IPC Security Invariants (Gap 4)
- **Preload Isolation**: `desktop_electron/preload.js` strictly checks `ALLOWED_INVOKE_CHANNELS`, `ALLOWED_SEND_CHANNELS`, and `ALLOWED_RECEIVE_CHANNELS`, rejecting unauthorized channels before transmission.
- **SenderFrame Verification**: `desktop_electron/main.js` and `v2/apps/desktop/main.js` validate `event.senderFrame === event.sender.mainFrame` and renderer `file://` URL origin across all IPC handlers, guaranteeing requests originate exclusively from verified top-level application frames.
- **Manifest Parity**: `desktop_electron/package.json`, `v2/apps/desktop/package.json`, and `v2/apps/shell_ui_rig/package.json` pin `devDependencies.electron: 35.7.5`, `license: MIT`, and `author: Set0ri` with committed `package-lock.json` lockfiles.

---

---

## 15. Modular Host Runtime, Typed CRUD Stores, Launchers & Visual Regression Pipeline

### 15.1 Platform Availability Matrix
- **Supported Today**: **Windows 10/11** (`desktop_electron/` 1.0 & `v2/apps/desktop/` 2.0) and **Android 8.0+ / API 26+** (`app/` 1.0 & `v2/apps/android/` 2.0).
- **Coming Soon**: **macOS & iOS** (`v2/apps/apple_hal/` C-ABI, Metal & SwiftUI integration layer).

### 15.2 Decomposed Rust `host_runtime/` Domain Architecture (`ghostnshell-ffi`)
To eliminate monolith contention while strictly preserving the 10-crate workspace ceiling (`5` core runtime crates), `v2/crates/ghostnshell-ffi/src/host_runtime/` is partitioned into 9 cohesive submodules:
- `mod.rs`: `HostRuntime` struct, `RpcErrorCode` (`ParseError`, `InvalidRequest`, `MethodNotFound`, `InvalidParams`, `InternalError`, `NotFound = -32004`, `Conflict = -32009`, `BudgetHardCapExceeded = -32020`, `StorageFallbackRecovered = -32030`), and top-level JSON-RPC router delegating to per-view handlers.
- `persistence.rs`: Atomic `.tmp` write-sync-rename state persistence with corrupt-JSON quarantine (`<file>.corrupt.bak`) and telemetry-logged default-state fallback recovery.
- `assets.rs`: Canonical `/assets/characters/` and user `packs/` BYO sprite/strip resolver.
- `rpc_onboarding_catalog.rs`, `rpc_ai_budget.rs`, `rpc_swarm.rs`, `rpc_settings_lab.rs`, `rpc_overlay_ui.rs`: Domain-isolated RPC dispatchers across Views 1–7.
- `tests.rs`: Unit and CRUD corruption-recovery verification suite.

### 15.3 Modular Desktop Overlay Chrome & Typed CRUD Repositories
- **Desktop 2.0 (`v2/apps/desktop/`)**: `renderer/js/overlay_runtime.js` delegates L0..L7 rendering to `renderer/js/overlay/{speech_sanitizer,speech_and_badges,tray_chrome,talk_composer}.js`, backed by JSDoc contracts in `renderer/js/types/rpc_contracts.js` (`jsconfig.json` `checkJs: true`) and resilient CRUD storage in `renderer/js/core/crud_store.js` (`GhostCrudError` + corrupt-JSON backup & async RPC fallback).
- **Desktop 1.0 (`desktop_electron/`)**: `renderer/js/core/env_bridge.js` unifies browser/CommonJS resolution, `renderer/js/core/storage_crud.js` provides validated CRUD storage with fallback recovery, and `tests/run_all.js` executes all 15 parity & QoL suites via `npm test`.

### 15.4 1-Click Launchers & Deterministic Visual Gallery Pipeline
- **Launchers**: `Start-GhostShell.bat` + `install-and-run.ps1` (1-click interactive & CLI launcher for Windows 2.0, 1.0, Shell UI Rig, and ADB Android deployment) and `scripts/dev.py` (`doctor`, `install`, `run`, `android`, `check`, `test`, `screenshots`).
- **Visual Regression & Gallery (`scripts/visual/` & `docs/media/screenshots/`)**: `electron_capture_runner.js` renders deterministic `2x` Retina scenes and multi-frame GIF sequences across `2.0`, `shell_ui_rig`, and `1.0` while asserting live `getComputedStyle` Zero-Border (`0px`) and image decode invariants; Android `1.0` (`GhostShellMobileScreenshotTest.kt`) and `2.0` (`GhostNShellVisualScreenshotTest.kt`) render `Pixel 8` Compose & mobile overlay views via `Roborazzi` + `Robolectric` Native Graphics; `optimize_and_verify.py` and `v2/tests/test_visual_gallery.py` enforce SHA-256 manifest integrity, pixel stddev entropy, and `< 5 MiB` total gallery footprint.

---

---

## 16. Progressive Unified Live Workbench & Component Test Server (`v2/apps/shell_ui_rig/`)

GhostShell 2.0 provides an integrated browser test rig and live workbench (`http://127.0.0.1:4173`) enabling progressive subsystem testing, component isolation, and full-integration verification:
- **Single-Command Launch**: `python scripts/dev.py serve [--port 4173] [--bridge-port 0]` or `Start-GhostShell.bat --serve`.
  - Spawns Rust `host_bridge` with server-confined 256-bit CSPRNG bearer token (`GHOSTSHELL_BRIDGE_TOKEN`).
  - Proxies `/api/rpc` to `host_bridge` and mounts `/api/bridge-assets/...` across Tier-A and Tier-B packs.
- **Progressive Checkpoint Panels**:
  - *M1 Engine & RPC Console*: Live health, 120Hz semi-implicit Euler physics stepping (`dt = 8.33ms`), 64-byte POD state table, JSON-RPC 2.0 interactive console.
  - *M2 Animation & Studio Lab*: Format tester, pose mapper, and mandatory side-by-side **Raw Base Zero-Motion (SHA-256 verified) vs 5-Zone Secondary Motion**.
  - *M3 Cascade, Ledger & Safety Lab*: 4-tier Settings Cascade live provenance, ping-pong dual-CRC32 WAL inspector, `SafeLinearRegex` Thompson NFA tester.
  - *M4 Isolated Component Gallery*: Interactive gallery for L1–L5 companion chrome, 8 Control Hub screens across all 8 Liquid-Glass themes (`border: none !important;`, 24dp blur).
  - *M5 68-Shell Catalog Explorer*: Real-time browser for all 18 Tier-A CC-BY-4.0 shells + 50 Tier-B locally migrated shells, `shell.toml` manifest inspector, 1-click stage spawn.
  - *M6 Integrated Multi-Shell Runtime*: Live multi-shell stage (120Hz physics, 160px spatial grid, treat scattering, pair emotes, OODA ticks, 64B POD binary snapshot inspector).

---

---

## 17. Broadcast-Grade Demo Video Compositor (`tools/demo_video/`)

`tools/demo_video/` renders deterministic 1080p60 `.mp4` / `.gif` captures:
- **Dynamic FFmpeg & DSP**: Auto-discovers `ffmpeg` on `PATH` / WinGet / standard roots (`ffmpeg_utils.py`); `audio_synth.py` generates 48kHz stereo soundtracks and UI foley; `liquid_glass.py` renders zero-border 24dp blur surfaces and contact shadows.
- **Canonical Captures (gitignored `demo_output/*.mp4`, compact `docs/media/demos/*.gif`)**:
  1. *Video 1 (Single-Shell Lifecycle, 16s)*: Awakening, window-top perch, vertical pill tray, inline Whisper chat, snooze drift.
  2. *Video 2 (Multi-Shell Swarm, 20s)*: Multi-spawn, 160px spatial hash locomotion, treat dash, pair emotes, 16-shell parade.
  3. *Video 3 (Base vs Transformed, 16s)*: Side-by-side raw base zero-motion (SHA-256 verified) vs 5-zone secondary motion.

---

---

## 18. GhostShell 2.0 Mobile UI Overhaul (Council Loop Architecture)

- **Unified Navigation (`GhostMobileShellScaffold.kt`, `GhostOverlayService.kt`)**: Consolidates 8 tabs into a 5-tab `FloatingBottomDock` (`Stage`, `Wardrobe`, `Chat`, `Lab`, `Hub`) via `HubSubSection`, auto-hiding when `WindowInsets.ime.getBottom(density) > 48.dp`. Tracks `OverlayPhase` with a `5_000ms` watchdog, `ON_RESUME` sync, `BackHandler` stack navigation, `enableEdgeToEdge()`, and `GhostOverlayService.activeFlow`.
- **WCAG Typography & Formatters (`MobileUiFormatters.kt`, `LiquidGlassTheme.kt`)**: Curated titles, compact download tiers, and clear settings labels across all 8 themes (`>= 4.5:1` contrast, API 29 `effectiveCardColor`, `RadialAuraBackdrop` `0.14f` cap).
- **Bento Wardrobe, Chat & Unified Lab (`WardrobeStoreScreen.kt`, `ChatHistoryScreen.kt`, `LabScreen.kt`, `LabStudioScreen.kt`, `SettingsCascadeScreen.kt`, `DualTrackPreviewCard.kt`)**: Single `LazyVerticalGrid(2)` (`ActiveSquadRibbon`, 1-tap recall, inline dossier), two-row Spend Comfort Ring (`>= 44dp` targets), embedded `LabScreen(scrollable = false)` with `DualTrackPreviewCard`, and wrapping `GlassFlowPillGroup` cascade pills.

---
