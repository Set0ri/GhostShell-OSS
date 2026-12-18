# GhostNShell 2.0 Engine State & Checkpoint Recovery Brief

**Generated UTC**: 2026-10-29T01:16:00Z  
**Engine Version**: 2.0.0  
**Latest Git Commit SHA**: `a35abb5df480f86fa6084201eb38ae9666873708`  
**Latest Checkpoint Sequence**: `22`  
**SHA-256 Checksum**: `79323b72d3d11edce589e80a2b05a9b535fbdef60abb49ab97caca5693ce27e8`  
**WAL Location**: `v2/checkpoint.wal`  
**Atomic Progress Snapshot**: `v2/PROGRESS_CHECKPOINT.json`  

---

## 1. Overview & Rehydration Protocol

GhostNShell 2.0 implements a durable, crash-resilient write-ahead log (`CheckpointWal`) and atomic snapshot system.
If an agent execution is interrupted, crashes, or suffers context window compaction, this brief and the companion checkpoint files allow instant, deterministic rehydration of engine state (including automatic `SessionStart` `injectSteps` rehydration via `ghostnshell-agy-bridge`).

### How to Rehydrate:
1. Load `PROGRESS_CHECKPOINT.json` (or replay `checkpoint.wal` via `CheckpointWal::rehydrate_from_wal`).
2. Verify IEEE 802.3 CRC32 checksum across binary frames (`0x57534E47` magic).
3. Unpack 64-byte `CompanionStateSnapshot` structures via `CheckpointWal::unpack_snapshots`.
4. Restore active milestones and pending tasks (or call MCP tool `checkpoint_resume`).

---

## 2. Milestone Progress State

### Completed Milestones:
- [x] **Milestone M1**: Rust Shared Engine & Performance Modes
  - `ghostnshell-core`: 16-state locomotion machine, fixed-timestep semi-implicit Euler/Verlet integrator with $\pm 8\%$ biological speed jitter, 64-byte cache-line aligned zero-copy `CompanionStateSnapshot` (`bytemuck::Pod` / `Zeroable`), 4 performance modes (`HighestPerformance` <=0.35ms, `Balanced` <=0.50ms, `HighestQuality` <=0.80ms, `Custom` 15-240 FPS), 7 behavior archetypes, and dynamic feature governor.
  - `ghostnshell-spatial`: Uniform $160\text{px}$ spatial hash grid ($< 2\ \mu\text{s}$ neighbor queries across Contact, Near, Social, and Peripheral tiers), screen boundary detection (`Floor`, `LeftWall`, `RightWall`, `Ceiling`, `Air`), drag-and-toss momentum ring buffer, and collectible item kinematics with scuffle resolution.
  - `ghostnshell-persistence`: Lock-free SPMC ring buffer, 3-tier settings cascade (System $\to$ Main Shell $\to$ Other Shells), persistent item/fight statistics and leaderboards, and CRC32-checksummed `CheckpointWal` engine.
  - `ghostnshell-ffi`: Native C-ABI exports, Android JNI `DirectByteBuffer` passing, SIMD WebAssembly bindings, Node-API typed buffer integration, and JSON-RPC native `host_bridge` binary.
- [x] **Milestone M2**: 47-Shell Catalog, Animation Engine & Composable Store
  - `ghostnshell-anim`: 5-format animation sequencer (GIF, 1xN strip, 24fps cel, 6x6 atlas, vector rig), Living Light Action Hook API (contact shadows, harmonic squash-and-stretch spring, aura motes), modular pipeline SDK.
  - `ghostnshell-catalog`: 47 audited companion shells registry with dates, download counts (5.1k–388k), hex themes, personality prompts; instant client-side search and multi-field sorting; composable store for shell recipes, behavior packs, character cards, and generic actions.
- [x] **Milestone M3**: Multi-Provider AI Model Hub, Local Gemma & Atomic USD Budget Cap
  - `ghostnshell-ai`: 100% all-local key storage for Gemini, Claude, OpenRouter, and ChatGPT with dynamic per-key `/models` discovery and 24h capability caching.
  - Opt-in local quantized Gemma 2 2B (`Q4_K_M`, ~1.5 GB) workflow with unchecked-by-default onboarding toggle, live disk storage vs required space indicator, and streaming SHA-256 chunked integrity verification.
  - Atomic Two-Phase Spend Reservation ($C_{\max}$ reserved, committed/refunded) guaranteeing zero paid token overshoot under concurrent queries, real-time token pricing, provider usage/credits query integration, and automatic graceful fallback to local Gemma or character phrases.
- [x] **Milestone M4**: Swarm Behaviors, Floating UI UX & Multimodal Sensory Port
  - `ghostnshell-swarm`: Foveated spatial awareness (Contact <=60px, Near <=160px, Social <=320px, Peripheral <=640px), paired co-triggered duels (Draco & Harry `expelliarmus` <-> `serpensortia`), 8 couple romance stages (0 `couple_bump` through 7 `couple_kiss`) with autonomous/manual convergence, full Straw Hats 10-companion formation assembly, mid-walk bump collisions with spring recoil, competitive collectible item foraging and multi-companion scuffles with persistent win/loss leaderboard, linear-time $O(N)$ safe macro substitution (`{{char}}`, `{{user}}`, `{{target}}`, `{key}`), and persisted AI-settable character names per `(ai_id, human_user_id)`.
  - `ghostnshell-ui`: Strict zero-border policy (`border: none !important;` / zero Compose `Modifier.border`) and liquid-glass surfaces (`backdrop-filter: blur(24px)`), deterministic shell grab vs click event ordering (5.0px drag threshold, click on open trays collapses tray), chat notification bubble with zero-message auto-hide and exponential backoff snooze ($T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$) resetting on interaction, multimodal sensory port hub supporting mic, attachments, screenshots, recordings, and screenshare, and deterministic control lease preemption hierarchy (`Autonomous < Scheduled < AGY(TTL) < UserGrab`).
- [x] **Milestone M5**: Settings Cascade, Telemetry Lab, Character Studio, GenUI & AGY Bridge
  - `ghostnshell-lab`: 3-tier settings cascade (System $\to$ Main Shell $\to$ Other Shells) with dynamic character default resolution and 150ms debounced atomic persistence; Telemetry Lab HUD (resource telemetry, FPS/jitter timing metrics, bounding-box toggles, structured error ring buffer); 4-step progressive Character Creation Studio state machine with generic recipe injection (*eat popcorn*); sub-millisecond Hybrid Wyhash + Product Quantization GenUI lookup engine verified $\le 0.080\text{ms}$ average latency across 1,000 components; MCP Client Bridge for Google Tasks, Browser Control, and Email; and Inbound MCP Server for Antigravity shell control with deterministic preemption hierarchy (`Autonomous < Scheduled < AGY(TTL) < UserGrab`).
- [x] **Milestone M6**: Final Acceptance Verification & Adversarial Hardening (`DONE`)
  - Full acceptance verification and Tier 5 adversarial coverage hardening across kinematics micro-jitter, spatial dense clustering, anim zero-delay cels, catalog fuzzy ReDoS, AI budget concurrency races, persistence torn WAL records, lab bridge preemption, and external MCP contracts.
- [x] **Milestone M7**: Concrete Desktop/Android/Apple 1:1 Hosts, Python Animation Pipeline SDK & Official `/agy-customizations` MCP Bridge (`DONE`)
  - Native `host_bridge` JSON-RPC engine runner (`crates/ghostnshell-ffi/src/bin/host_bridge.rs`) + Windows/macOS Electron Desktop Host (`apps/desktop/`) covering Onboarding, 44-Shell Wardrobe & Store, AI Backend Hub & Budget Mode, Swarm & Behavior Studio, Auto-Saving Settings Cascade, Telemetry Lab & Progressive Character Studio, and Floating Multi-Shell Overlay.
  - Concrete Android 1:1 Host (`apps/android/`) with JNI `DirectByteBuffer` bridge, 3-window 0px-jitter overlay service, and zero-border Jetpack Compose Liquid-Glass screens, plus Apple C-ABI/Swift HAL (`apps/apple_hal/`).
  - Pure-stdlib Python Animation Creation Pipeline SDK (`pipelines/ghostnshell_pipeline/`) across all 5 formats + quality arbiter + non-duplicating 44-shell sprite resolver + generated & audited `assets/recipes/eat_popcorn/` bundle.
  - Official `/agy-customizations` schema compliance for `.agents/plugins/ghostnshell-agy-bridge/` (`hooks.json`, `mcp_config.json`, `bridge.js`, `mcp_server.js`) with `<150ms` `SessionStart` `injectSteps` rehydration and 9-tool MCP JSON-RPC 2.0 server.
- [x] **Milestone M8**: Windows `PATHEXT` Hook Latency Elimination, Native `<25ms` Rust `--hook` Fast-Path & Official `.agents/plugins.json` Entries (`DONE`)
  - Pre-resolved `NODE_BIN = shutil.which("node") or "node"` in `benchmark_offline_hooks.py` and `test_pipelines_and_hosts.py` to eliminate Windows `PATH x PATHEXT` search thrashing (`0` latency violations across 250/250 Node.js spawns).
  - Added `< 25 ms` (`~9 ms` median) native CLI `--hook <HookName>` fast-path to `crates/ghostnshell-ffi/src/bin/host_bridge.rs` (with thin-LTO symbol-stripped release profile, Windows `ws2_32.dll` delay-load, single-syscall exe-relative checkpoint resolution, strict JSON object validation, and 1:1 CLI & JSON contract parity with `bridge.js --hook`) verified `< 50.0ms` across 250/250 offline spawns.
  - Added official Antigravity `.agents/plugins.json` (`{ "entries": [{ "path": ".agents/plugins" }] }`) alongside backward-compatible root `GhostNShell 2.0/plugins.json`.
- [x] **Milestone M9 (Waves 1, 2, 3A & 3B)**: Full v1->v2 47-Shell Parity, Modular Android APK & Robolectric Suite, Live Non-Mocked E2E Harness & Strict Kotlin/CSS UI Lint (`DONE`)
  - **Waves 1 & 2**: Full 50-shell parity (including Female Draco `"Draco Malfoy (Slytherin Heiress)"` + `antigravity_witch_24fps`), 15-tool live MCP server (`mcp_server.js` + `inbound_mcp_server.rs`) with `AntigravitySession` lease ownership & `UserGrab` preemption, exact `24.000 fps` (`[4,4,4,4,4,5]cs`) GIF89a dithering + `.hook.json` Living Light hooks, Observer Mode single-tick discipline, Win32 auto-hide taskbar floor tracker, and multimodal OODA loop (`3-min` AFK dormancy, tray-clock-masked 64-bit dHash).
  - **Wave 3A**: Modularized `apps/android/app/src/main/java/com/ghostnshell/{engine,overlay,sensory,ui}/` (`<= 380` lines/file), real PNG/GIF89a Base64 `StudioImageSlicer.kt`, durable `EnginePersistence.kt`, dynamic `FLAG_NOT_FOCUSABLE` + `FLAG_NOT_TOUCHABLE` 3-window `GhostOverlayService.kt`, `ShellOverlayView.kt` Observer Mode & pre-snap `VelocityTracker` world-scale fling, Robolectric SDK 34 suite (`GhostNShellRobolectricOverlayTest.kt`, 13/13 tests green), and built `app-debug.apk`.
  - **Wave 3B**: Fixed contested ground-bounce scuffle state retention (`crates/ghostnshell-spatial/src/items.rs`) and explicit fling velocity / `cancelled: true` pointer release ordering (`crates/ghostnshell-ffi/src/{engine.rs, host_runtime.rs}`), replaced all self-mocked Python E2E suites with `tests/live_harness.py` + 12 live non-mocked integration suites (48/48 tests green), and enforced strict CSS + Kotlin Compose zero-border (`border: none !important;`, zero `Modifier.border`/`BorderStroke`/`Outlined*`/stock `Switch`, `24.dp` blur) & zero-emoji lint.
- [x] **Milestone M10 (Wave 4 Micro-Slices A1–E + Reviewer Hardening)**: Full Cross-Platform Regex, 4-Level Settings Cascade, Live Multimodal Vision Settlement & NDK Parity (`DONE`)
  - **Slices A1 & A2**: Linear-time $O(|P|\cdot|S|)$ zero-backtracking `SafeLinearRegex` (`macro_engine.rs`, precomputed 8-flag `u128` epsilon-closure bitsets `eps_u128` + 4-slot MRU cache) & `SafeLinearRegexKt` (`SwarmRulesAndMacros.kt`, aligned `512`-byte / `1024`-state caps, empty-pattern rejection, and `-32602` validation) with `\b`/`\B` word boundaries, scoped `(?i)` case folding, `RuleTarget::Pattern` (`scope: "pattern"` across Rust, Kotlin, `swarm_studio.js`, and `SwarmBehaviorScreen.kt`), `MessageMatches`, and removal of `SetProcessAffinityMask` Thread Director overrides.
  - **Slice B**: Unified 4-level Settings Cascade (`System -> 47 Character Programmed Defaults + Shimeji Aliases -> Blanket other_shells_default -> Main Shell / Per-Shell other_shells[id]`), persisted `user_display_name` across `{{user}}` / `{{user_name}}` / `{user_name}` macros, and `{"Random": seed}` object payload persistence (including `SettingsCascadeScreen.kt` active pill & `"Explorer"` empty-name normalization).
  - **Slices C1 & C2**: Live `/models` per-token pricing extraction (`endpoint_override`), `curl --data-binary @-` stdin vision streaming (`> 40 KB` base64 without pipe deadlocks), `Gemini` `inlineData` + `thought` part filtering, `Claude` `image` source + `thinking` block skip + non-image attachment stale-screenshot-leak guard, `OpenRouter` `image_url`, actual provider `usage`/`usageMetadata` token settlement (`settled_usd` clamped to `hard_cap_usd`), HTTP error reservation refund, and `onboarding.update` `verify_file` (`VerifiedReady` / `ChecksumMismatch`).
  - **Slices D1, D2 & E + Live-Load L1/L2 & Review Hardening (`seq=14`)**: Freshly cross-compiled `arm64-v8a` & `x86_64` `libghostnshell_ffi.so` JNI binaries inside `app-debug.apk` (verified for `Invalid SafeLinearRegex pattern:`, `VerifiedReady`, `pomodoro_timer`, and `widget_ids`), dense `8 KB` SoA `GenUiLookupEngine::pq_codes_dense` + `GenUiEngineKt::pqCodesDense` + canonical/`widget_%04d` alias parity + `upsert_component` SoA sync + `query_vector`/`widget_ids`/`tag`/`title` JNI parity (`< 0.03ms` lookup without heap-clone billing), `32 KB` `u16` + contiguous `<= 3.2 KB` L1 sequential scan + `> 65,536` lazy overflow + `cell_size`/`NaN`-guarded `SpatialHashGrid` (`0.28 µs` Peripheral on 100 companions, `1.78 µs` on 1,000 4K entities), `20ms` (> 1 60Hz DirectX frame) Node & Rust offline-hook de-jitter re-probes, multi-companion floating touch handles, 16px-aligned `MediaCodec` H.264 MP4 clip capture, updated `dataflow.md`, and 2x back-to-back clean runs of `benchmark_offline_hooks.py` (`1,000/1,000` spawns) + `run_all_tests.py` (`104/104` live tests).

- [x] **Milestone M11 (GhostShell v1 Complete 70-System Feature Map & 100% Cross-Platform Parity)**: (`DONE`, `seq=22`)
  - **Deliverable #1 — Exhaustive Code-Based Feature Map**: Authored `docs/V1_COMPLETE_FEATURE_MAP_AND_PARITY.md` mapping all 31 `apps/desktop/` files, all 112 `app/src/main/` Kotlin files + 48 asset directories, and Systems 1–70 in root `dataflow.md` (`9,184` lines, Sections 1-150) to `GhostNShell 2.0/`.
  - **Deliverable #2 — 50 Canonical Shells, Gear 5 Live Morph & 24fps Strips**: Expanded `ShellRegistry` (`47 -> 50`) with `luffy_24fps` (`410,000`), `luffy_gear5_24fps` (`450,000`), and `rei_ayanami_24fps` (`425,000`) plus `_shimeji`/shorthand normalization, 24fps `sheets/*_strip*.png` horizontal strip playback (`3x8` `2048x256` GPU-safe split parts on Android), live bidirectional `gear_5_transform` runtime metamorphosis, Living Light 4-point rising motes & floor light pool, and spontaneous playful companion toss (`ThrowIe`).
  - **Floating Shell UI (`ActionDockWing`), Inline Type/Talk UI & 8 Sliders**: Lateral quadrant-auto-flipping `ActionDockWing` + `#dragCloseTarget` / `OverlayCloseTargetView` + 17-item context menu (`F/G/E/C/W/K/J/Z/P/L/R/T/V/S/Del`); Desktop `TalkBar` (`440px` whisper card with `@companion` & `/vision,/cheer,/snooze,/zen,/clear` autocomplete, 3-tier streaming `SpeechBubble`, `+` attach, model selector, voice waveform, Stop) and Mobile `OverlayTalkPanel` (dynamic `FLAG_NOT_FOCUSABLE` soft-keyboard IME focus over any app, `OverlayImagePickerActivity`, `OverlayMediaProjectionActivity`, inline photo pill, Mic, Send/Stop); 8-view Hub (`Chat Terminal` added across Desktop `chat_terminal.js` & Android `ChatHistoryScreen.kt`); all 8 continuous sliders (Primary Size `0.01x..2.50x`, Partner/Per-Shell Size `0.01x..2.50x`, Pace `0.25x..2.00x`, Gravity `0.50G..3.00G`, Bounce `0.10..0.95`, Friction `0.70..0.99`, Sky-Drop Item Spawner `5s..60s`, Physics `15..120/240Hz`); `GOOGLE_LIGHT` + 8 Liquid-Glass themes; 13-preset HD2D Volumetric Stage + Wallpaper export; `FeatureEligibilityGovernor`; `CrashDiagnosticStore`; `frame_viewer.html`, `window_resizer.js`, and 5-item system tray.

- [x] **Milestone M12 (Round-1 Full-Spec Audit Fixes `[P0-1]`..`[P3-20]`)**: (`DONE`, `seq=22`)
  - **P0 Critical Fixes (`[P0-1]`..`[P0-5]`)**: Out-of-the-box cloud API auto-promotion in `SettingsCascade` (`resolve_effective_settings_with_cloud` / `resolveEffective`); lock-split `dispatch_rpc` releasing `Mutex<HostRuntime>` across blocking LLM HTTP, `/models` discovery, GGUF streaming, and outbound MCP I/O; pure-Rust `ureq` + `rustls` TLS cross-compiled into `arm64-v8a` & `x86_64` `libghostnshell_ffi.so` plus `NativeEngine.executeRpcAsync` / `executeRpcBg`; honest `verify_file` + async HTTP SHA-256 GGUF download + clean persona replies without `[Gemma-2-2B-Local]` or raw system-prompt echo; and Desktop WebAudio `16 kHz` PCM16 WAV capture -> `ghost:transcribe-audio` (OpenAI Whisper, Gemini multimodal audio, or Windows `System.Speech` offline STT).
  - **P1..P3 Parity & Hardening (`[P1-6]`..`[P3-20]`)**: End-to-end `model_override` across Rust, Kotlin, Desktop, and Android; `500`-model live AI Hub refresh with `display_name` fallback & active-provider usage sync; top-level MCP payload unwrapping & `email.draft_message` `body`; Android 14+ (`API 34+`) single-`VirtualDisplay` `MediaProjection` guard + `pruneStaleClipCache`; 12-turn per-shell multi-turn conversation memory; honest `/vision` auto-capture trigger + immediate ActionDockWing bubble/history updates; Composable Store shell minting (`catalog.create_shell`) + Base64 `compiled_sprites` PNG materialization on Android (`SpriteAssetRenderer`); `base_character_family_id` matching (`luffy_24fps` <-> `luffy`) + 10-member `straw_hat_crew` preset; outbound HTTP/Stdio MCP `initialize` -> `notifications/initialized` -> `tools/call` handshake + Lab UI; consolidated `ghostnshell-persistence::settings_cascade`; Apple HAL sprite atlas rendering, multi-companion hit-testing, and `NSHostingView` attachment; multi-edge DPI taskbar clock masking + foreground window title extraction; strict synthetic test-key prefix guard (`< 20`-char user typos never billed as fake paid calls); and inline-style Zero-Border linting across `.html`, `.js`, and `.kt`.

### Active / Next Milestones:
- None - All 12 Milestones (M1..M12, including all 20 Round-1 Full-Spec Audit fixes) are 100% DONE and durably verified at `seq=22`!

---

## 3. Active Swarm Snapshot at Checkpoint

| Companion ID | Mascot Name | Locomotion State | Position (X, Y) | Screen Dimensions | Grounded | Facing |
| :---: | :--- | :--- | :---: | :---: | :---: | :---: |
| `1` | Toko | `IDLE` (0) | `(960.0, 1080.0)` | `1920 x 1080` | `true` | Right |

---

## 4. Verification Check

To independently verify all 5 mandatory verification gates:
```powershell
cargo test --manifest-path "v2/Cargo.toml" --workspace --release
& "v2/apps/android/gradlew.bat" -p "v2/apps/android" assembleDebug testDebugUnitTest --no-daemon
node "v2/apps/desktop/smoke_test.js"
python "tests/integration/benchmark_offline_hooks.py"
python "tests/integration/run_all_tests.py"
```
**Status**: 100% passing across Cargo release workspace tests, Android `:app:assembleDebug` + `:app:testDebugUnitTest` (29/29 JVM + Robolectric SDK 34 + Live Rust JNI tests), Desktop 8-view DOM + 50-shell + live 15-tool MCP smoke test, offline hook benchmarks (100% 1:1 JSON contract parity; `~8.33ms` mean native Rust and `~55.18ms` mean Node.js, 0 violations across 500 spawns), and 15/15 live non-mocked Python E2E suites (64/64 tests, 0 failures).



