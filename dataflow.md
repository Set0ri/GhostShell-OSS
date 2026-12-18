# GhostShell — Dual-Stack Architecture & Working Dataflow Reference

This authoritative architecture document specifies the end-to-end dataflow, state machines, dual-stack host topologies, memory layouts, JSON-RPC 2.0 contracts, multimodal sensory hooks, animation pipelines, and shared canonical asset hierarchies across the GhostShell dual-stack repository:
- **GhostShell 1.0 Stack**: Production-hardened Electron desktop (`apps/desktop/`) and native Android (`app/`) hosts powered by 5 bespoke casings, dual materiality maps, 4-view custom Build Studio, zero-loss GIF89a action synthesis, ML Kit on-device screen analytics, and a tight 60dp overlay footprint.
- **GhostShell 2.0 Stack**: High-concurrency Rust workspace (`v2/crates/`), 16-state kinematics, foveated spatial hash grid, Nano-USD AI model hub, live OODA sensory loop, official `/agy-customizations` MCP bridge (`integrations/mcp/plugins/ghostnshell-agy-bridge/`), and synchronized 2.0 Electron (`v2/apps/desktop/`) and Android (`v2/apps/android/`) hosts.
- **Shared Canonical Asset Hierarchy**: Unified `/assets/` tree (`characters/`, `textures/`, `brand/`, `recipes/`) with CC-BY-4.0 provenance metadata and secure BYO character pack validation.

---

---

## Modular Reference Chapters

- [Architecture Map (docs/ARCHITECTURE.md)](docs/ARCHITECTURE.md)
- [GhostShell 1.0 Legacy Architecture (Sections 2-3)](docs/dataflow/v1_legacy_architecture.md)
- [Shared Canonical Assets & Animation Pipeline (Sections 4, 7)](docs/dataflow/assets_and_animation.md)
- [Swarm Engine, AI Model Hub, MCP Bridge & JSON-RPC (Sections 8-11)](docs/dataflow/swarm_ai_and_rpc.md)
- [Android 2.0 Host, CI Matrix & Milestones (Sections 12, 14-18)](docs/dataflow/hosts_ci_and_milestones.md)

---

## 1. Dual-Stack Cross-Platform Topology

```mermaid
flowchart TB
    subgraph CanonicalAssets["Shared Canonical Asset Tree (/assets/ & /packs/)"]
        CHARS["assets/characters/ (13 built-ins) and assets/store_previews/ (46 optional Shelldex entries)"]
        TEXTURES["textures/\n#1 Thermoptic Weave\n#4 Satin Damascus Titanium"]
        BRAND["brand/final_exo_hood/\nMaster SVGs & Colorways"]
        RECIPES["recipes/eat_popcorn/\nDynamic Prop Overlays"]
        PROV["PROVENANCE.json\nCC-BY-4.0 Attribution & Hashes"]
    end

    subgraph Workbench["Live Browser Workbench (http://127.0.0.1:4173)"]
        RIG_SERVER["v2/apps/shell_ui_rig/server.js\nProxy to host_bridge + Progressive M1-M6 Checkpoints"]
    end

    subgraph Stack1["GhostShell 1.0 Production Stack"]
        subgraph Electron1["1.0 Electron Desktop (apps/desktop/)"]
            MAIN1["main.js + preload.js\nSandboxed IPC (contextIsolation: true)\nCSP Enforcement, Settings, Windowing"]
            WARDROBE1["renderer/js/components/wardrobe.js\n5 Bespoke Casings + Adaptive Mode\nDual Materiality Overlays (Zero Borders)"]
            STUDIO1["renderer/js/components/build_studio.js\n4-View Turntable Companion Designer\n7-Stage State Machine (Draft to Register)"]
            GIFGEN1["renderer/js/core/gif_encoder.js\nPure-JS GIF89a Action Synthesis\n255-Color Face/Eye Quantization & GCE Delays"]
            OVERLAY1["renderer/js/overlay_app.js\nTransparent Desktop Overlay Harness"]
        end

        subgraph Android1["1.0 Native Android (app/)"]
            ANALYZER1["LocalScreenAnalyzer.kt\nOn-Device ML Kit Text Recognition\n32x32 Luminance Sampling & Category Heuristics\n<150ms Turnaround + Gemini Vision Fallback"]
            GEOM1["OverlayGeometry.kt\nSpatial Solver: MascotBaseSize 120dp, MascotSize 60dp\n46dp Spine + 126dp Two-Tone Expanding Tray\nVariant B Lateral Clearance & Flow 1 FSM"]
            COMPOSE1["GhostShellProfileAndCardPanels.kt\nSatinDamascusSurfaceOverlay & Weave Backdrop\nZero Borders Policy (border: none !important)"]
        end
    end

    subgraph Stack2["GhostShell 2.0 Next-Gen Stack (v2/)"]
        subgraph RustWorkspace["Shared Rust Workspace (v2/crates/)"]
            CORE["ghostnshell-core: 16-State Kinematics, Archetypes, 64B Snapshot"]
            SPATIAL["ghostnshell-spatial: 160px Uniform Grid, Work-Area Floors"]
            ANIM["ghostnshell-anim: 5 Formats (GIF, 1xN, Cel24fps, Atlas6x6, VectorRig)"]
            CATALOG["ghostnshell-catalog: Core Shells + Custom Shells, BYO Pack Parser"]
            AI["ghostnshell-ai: /models Pricing, Nano-USD Atomic Settlement, Gemma"]
            SWARM["ghostnshell-swarm: 48/160/320/640px Tiers, SafeLinearRegex Thompson NFA"]
            UI["ghostnshell-ui: Click vs Drag FSM, 3-Case Tray/Chat, Snooze"]
            LAB["ghostnshell-lab: 4-Level Cascade, Size/Physics Sliders, Telemetry, GenUI"]
            PERSIST["ghostnshell-persistence: SettingsCascade, CheckpointWal (CRC32)"]
            FFI["ghostnshell-ffi: SharedGhostEngine + HostRuntime\nAnti-Moonwalk Facing Reconciliation, JNI & stdio/HTTP JSON-RPC 2.0"]
        end

        subgraph Desktop2["2.0 Electron Desktop (v2/apps/desktop/)"]
            MAIN2["main.js + platform_hal.js + preload.js\nSingle Authoritative Tick & Observer Mode"]
            OVERLAY2["overlay.html + overlay_runtime.js\nActionDockWing, 28px Glanceable Hover Pill,\nMatte-Velvet Liquid Glass, OODA Sensory Loop"]
            HUB2["index.html + app.js + views/*.js\nGrouped Navigation, Pedestal Stage, Zero Borders"]
        end

        subgraph Android2["2.0 Native Android (v2/apps/android/)"]
            JNI2["libghostnshell_ffi.so (arm64-v8a / x86_64)\nZero-Copy 64-Byte DirectByteBuffer Snapshots"]
            SERVICE2["GhostOverlayService.kt + ShellOverlayView.kt\nAttentive Hold Preemption, Reconcile Facing"]
            UI2["MainActivity.kt + GhostTheme.kt (24.dp Blur)\n8 Compose Screens 1:1 Synchronized with Hub"]
        end

        subgraph AgyPlugin["Official /agy-customizations Bridge (integrations/mcp/plugins/ghostnshell-agy-bridge/)"]
            HOOKS["hooks.json + bridge.js: 5 Fast Hook Groups (<150ms Node / <50ms Rust)"]
            MCPSRV["mcp_server.js: 15 Live Embodied Tools (Lease, Puppeteering, GenUI)"]
        end
    end

    CanonicalAssets -.->|Relative Mount ../../assets| Electron1
    CanonicalAssets -.->|Gradle sourceSets ../assets| Android1
    CanonicalAssets -.->|platform_hal.js canonical| Desktop2
    CanonicalAssets -.->|Gradle sourceSets ../../../../assets| Android2
    CanonicalAssets -.->|assets/characters/| RustWorkspace

    RustWorkspace <-->|stdio / HTTP JSON-RPC 2.0| Desktop2
    RustWorkspace <-->|In-Process JNI| Android2
    RustWorkspace <-->|--hook CLI / WAL| HOOKS
    RustWorkspace <-->|HTTP /rpc| MCPSRV
```

---

---

## 5. Single Authoritative Tick, SPSC Triple-Buffer Datapath & Observer Mode

To guarantee butter-smooth physics with zero double-integration and tear-free lockless rendering between Rust engine and platform hosts:

### 5.1 SPSC Triple-Buffer Datapath & JNI Concurrency Hardening (`ghostnshell-ffi`, `NativeEngine.kt`)
1. **DirectByteBuffer Endianness & Isolation**:
   - `NativeEngine.kt` allocates `DirectByteBuffer` with `.order(ByteOrder.nativeOrder())` (preventing Big-Endian JVM corruption) and never exposes or slices the raw buffer outside the consumer lease.
2. **Pre-Try Consumer Lease & RAII Guard**:
   - In Kotlin, consumer leases are acquired before `try`:
     ```kotlin
     val slot = nativeBeginSnapshotRead(h)
     if (slot !in 0..2) throw IllegalStateException("Snapshot lease rejected: $slot")
     try { /* read exclusively [slot * 16384 .. (slot + 1) * 16384) */ } finally { nativeEndSnapshotRead(h) }
     ```
   - In `jni_bindings.rs`, `nativeBeginSnapshotRead` acquires `consumer_leased.compare_exchange(false, true, Acquire, Relaxed)` wrapped in a scoped RAII `LeaseAcquireGuard` whose `Drop` executes `entry.poisoned.store(true, SeqCst)` FIRST and `entry.consumer_leased.store(false, Release)` SECOND.
3. **Producer State & Tear-Free Destruction**:
   - `ProducerState` is guarded by `producer_lock: parking_lot::Mutex<ProducerState>`. `nativeDestroy` (asserted on `MainLooper` with `consumer_leased == false`) executes `prod.pool.take()` under `producer_lock`, cleanly releasing memory without use-after-free (UAF).
4. **`host_bridge` HTTP Supervisor & Auth**:
   - Generates 64-hex CSPRNG bearer token (`GHOSTSHELL_BRIDGE_TOKEN`), binds loopback `127.0.0.1:<port>` emitted to stderr, caps concurrency (`MAX_CONCURRENT_HTTP = 8`), enforces 10s timeouts, 16 MiB payload caps, and loopback `Host`/`Origin` validation.

### 5.2 Authoritative Overlay Tick & Performance Modes
1. **Overlay Presence Broadcast (`v2/apps/desktop/main.js` & `preload.js`)**:
   - `main.js` tracks `overlayWindow` lifecycle (`show`, `hide`, `closed`) and broadcasts both `ghost:overlay-status` and `ghost:overlay-state` (`{ active, overlayActive, visible, workArea }`) to Control Hub renderers via `ghostHost.onOverlayStatus(...)` / `ghostHost.onOverlayState(...)`, also queryable via `ghostHost.getOverlayState()` and `ghostHost.getHalInfo()`.
2. **Authoritative Overlay Tick & Fixed-Timestep Physics Accumulator (`v2/apps/desktop/renderer/js/overlay_runtime.js`)**:
   - `OverlayStageController` runs the **single** `engine.tick` loop, dynamically reading `target_fps`, `physics_hz`, and `lighting_enabled` from the active `PerformanceMode`, and stepping up to 4 fixed-timestep `1 / physics_hz` substeps per render frame when `physics_hz > target_fps`:
     - `Eco`: `30 FPS`, `30 Hz` physics (`<= 0.35ms` tick budget), `lighting_enabled = false` (Living Light Aura Off by default; overridable via `preset_lighting_override` or per-shell overrides).
     - `HighestPerformance`: `120 FPS` raw speed, `120 Hz` physics (`<= 0.35ms` tick budget), `lighting_enabled = false` (Living Light Aura Off).
     - `Balanced`: `60 FPS`, `60 Hz` physics (`<= 0.50ms` tick budget), `lighting_enabled = true`.
     - `Turbo`: `90 FPS`, `90 Hz` physics (`<= 0.70ms` tick budget), `lighting_enabled = true`.
     - `Ultra`: `120 FPS`, `120 Hz` physics (`<= 0.80ms` tick budget), `lighting_enabled = true` (Full Living Light).
     - `HighestQuality`: `120 FPS`, `120 Hz` physics (`<= 0.80ms` tick budget), `lighting_enabled = true` (Full Living Light).
     - `Custom`: User-configured `target_fps` (`15–240`), `physics_hz` (`15–500`), `max_tick_ms`, `lighting_enabled`, and `max_concurrency` (`1–32`).
3. **Read-Only Hub Observer Mode (`v2/apps/desktop/renderer/js/overlay_runtime.js`)**:
   - In View 7 (`renderOverlayControlView`), `OverlayStageController` queries `ghostHost.getOverlayState()` / `ghostHost.getHalInfo()` and subscribes to `ghostHost.onOverlayState(...)` / `ghostHost.onOverlayStatus(...)`.
   - When `overlayActive === true`, the Hub inline stage enters read-only **Observer Mode**: it **never** calls `engine.tick`, polling `engine.get_snapshots` instead so physics is integrated exclusively by the desktop overlay window. Only when the desktop overlay window is hidden/closed does the Hub inline stage step `engine.tick`.

---

---

## 6. Click-Through Safety, Hit-Testing & 3-Case Shell UI State Machine

### 6.1 Zero Mouse-Lockup Pass-Through (`main.js` + `overlay_runtime.js`)
- `overlayWindow` initializes with `setIgnoreMouseEvents(true, { forward: true })`.
- `overlay_runtime.js` evaluates `isPointOverInteractiveDom(clientX, clientY)` across every companion sprite hitbox, open Button Tray, Chat Dialog, Notification Bubble, Action Dock, Dossier Modal, and Talk Bar.
- To prevent OS mouse lockup when dragging fast, closing an open panel under a stationary cursor, or Alt-Tabbing, `restoreClickThroughIfOutside()` restores `setOverlayClickThrough(true)` across **`pointerleave`**, **`pointerup`** (outside interactive bounds), **`pointercancel`**, **`window.blur`**, and **panel-close transitions** (`.chat-close-btn`, `[data-dock="close"]`, and snapshot `chat_open` / `button_tray_open` close edges).

### 6.2 Click vs Smooth 1:1 Grab & Fling Velocity (`crates/ghostnshell-ui/src/state_machine.rs`)
- `ui.pointer_down` records anchor `(down_x, down_y)` without snapping the sprite center.
- Displacement $d = \sqrt{\Delta x^2 + \Delta y^2} < 5.0\text{px}$ remains a pure click candidate; $d \ge 5.0\text{px}$ transitions cleanly into `Dragging` with 1:1 cursor delta tracking (`UserGrab`, priority `3`, preempting any active `AntigravitySession` MCP lease at priority `2`).
- Rolling pointer samples compute release velocity `(vx, vy)` passed to `ui.pointer_up`, launching aerial ballistic arcs with wall/ceiling/taskbar bounce.

### 6.3 Distinct `chat_open` vs `button_tray_open` & Exponential Bubble Snooze (`crates/ghostnshell-ui/src/notification.rs`)
```mermaid
stateDiagram-v2
    [*] --> AllClosed: Spawn / Idle
    AllClosed --> TrayOpen: Click Shell (<5px)
    ChatOnly --> ChatAndTrayOpen: Click Shell (<5px)\n(chat_open stays true + button_tray_open = true)
    TrayOpen --> AllClosed: Click Shell (<5px)\n(closes tray & panels; keeps unread bubble)
    ChatAndTrayOpen --> AllClosed: Click Shell (<5px)\n(closes tray & chat; snoozes unread bubble)
    AllClosed --> ChatOnly: Click Notification Bubble (ui.bubble_click)\nor New Message in ShowChatMessage mode
```
- **Chat Display Modes** (`SettingsCascade.chat_display_mode`):
  - `NotificationBubble`: Incoming speech increments `unread_count` and displays only the compact badge (`unread_count == 0` hides the badge completely). Clicking the badge (`ui.bubble_click`) opens `chat_open = true` and clears `unread_count`.
  - `ShowChatMessage`: Incoming speech opens `chat_open = true` directly above the companion.
- **Unified Exponential Snooze Backoff**:
  - Whenever the user opens and closes the shell UI (`button_tray_open: true -> false`) while an unaddressed notification bubble has `unread_count > 0`, `dismiss_without_addressing` increments `dismiss_streak` ($k$) and hides the bubble for:
    $$T_k = \min\left(300\text{s},\; 5\text{s} \cdot 2^k\right) \quad \Longrightarrow \quad 5\text{s},\; 10\text{s},\; 20\text{s},\; 40\text{s},\; 80\text{s},\; 160\text{s},\; 300\text{s}$$

---

---

## 13. End-of-Tick Anti-Moonwalk Facing Reconciliation, Attentive Hold & Do Not Disturb

GhostShell 2.0 introduces three core behavioral and UX invariants ensuring butter-smooth physical locomotion and distraction-free spatial interaction across Desktop and Android hosts:

### 13.1 End-of-Tick Facing Reconciliation (`reconcile_facing_with_motion`)

To eliminate visual moonwalking (where a companion's sprite faces in the direction opposite to its physical velocity vector) caused by concurrent collision recoil, playful tosses, airborne drift, or gaze shifts:

```
[Start of Tick: SharedGhostEngine::tick / SwarmSimEngine::step]
                         │
                         ▼
       Snapshot `pre_tick_x[id] = companion.x`
                         │
                         ▼
   Execute Kinematics, Collisions, Tosses, Foraging & Swarm Rules
                         │
                         ▼
      Step 6c: `reconcile_facing_with_motion(pre_tick_x, dt)`
      For each non-dragged companion in moving locomotion states
      (`Walk`, `Run`, `Jump`, `Fall`, `Land`, `CeilingCrawl`, `Balloon`, `ForagingDash`):
        • `dx = companion.x - pre_tick_x[id]`
        • If `|dx / dt| >= 12.0 px/s`:
            - `moving_left = dx < 0`
            - `companion.facing_left = moving_left`
            - Align grounded self-propelled `vx` sign (`Walk`, `Run`, `ForagingDash`)
                         │
                         ▼
       Sync 64-Byte `CompanionSnapshot` Direct Buffer
```

1. **Shared Rust Engine (`crates/ghostnshell-ffi/src/engine.rs`)**:
   - `SharedGhostEngine::reconcile_facing_with_motion` inspects physical displacement over each simulation tick $\Delta t$.
   - Permanently verified in `anti_moonwalk.rs` regression tests with zero visible moonwalk frames across $16,000+$ recorded movement steps.
2. **Android Managed Simulation (`SwarmSimEngine.kt`)**:
   - Implemented in `SwarmSimEngine.reconcileFacingWithMotion`, synchronizing native left-facing sprite coordinates (`facing_left ? 1f : -1f`).

### 13.2 Attentive Hold Mid-Foraging Preemption

To prevent frustrating "chase-the-mascot" interactions when a user hovers or clicks an active companion that is currently pursuing a dropped treat:

1. **Behavioral Contract**:
   - Whenever pointer hover (`set_hovered(true)`), notification bubble hover (`hover_notif(true)`), pointer down (`ui.pointer_down`), or any Shell UI chrome is open, the companion immediately halts locomotion.
   - Velocities $v_x$ and grounded $v_y$ are clamped to $0.0$, moving states (`Walk`, `Run`, `ForagingDash`) immediately transition to `Stand` or `Idle`, and steering forces are suppressed.
2. **State Synchronization**:
   - `CompanionUiSession::is_attentive_hold_active()` in `crates/ghostnshell-ui/src/state_machine.rs` exposes atomic status to the physics integrator.
   - Synchronized seamlessly across Desktop Electron overlay runtime and Android `GhostOverlayService.kt`.

### 13.3 Dedicated Do Not Disturb Mode (`do_not_disturb`)

GhostShell provides a global focus mode distinguishing quiet physical companionship from sleep:

1. **Behavioral Contract**:
   - Unlike `Snooze` (which puts companions to sleep on the floor), `Do Not Disturb` (`do_not_disturb = true`) keeps companions **awake, physically active, and interactive** on screen while suppressing all autonomous notification bubbles (`L1a`), unread badges (`L3`/`L4`), and proactive OODA/foraging chatter (`L2`).
   - Toggling `do_not_disturb = true` immediately flushes pending unread message queues and closes non-user-initiated speech modals.
   - Direct user prompts submitted through the Talk Composer (`user_initiated_speech = true`) continue to receive direct responses.
2. **Cross-Stack Persistence**:
   - Persisted across `SettingsCascade` (Rust), `desktop_settings.json` (Desktop), and `SharedPreferences` (Android).

---

---

## 19. Desktop 2.0 Parity & Hub Refinement

- **Launcher & Assets**: `GhostShell-OSS.lnk`/`Start-GhostShell.bat`/`install-and-run.ps1` default to Desktop 2.0 (`ghostshell.ico`, `100%` / `60px` / `scale: 0.50`); `data.js`/`shimeji_engine.js` wire `FLOOR_CRAWL`/`LAND`/`FALL`/`triggerAction`; Labs Dual-Track QA (`transform: none !important;`) + Deploy rocketship icon across desktop and Android.
- **Hub 2.0 Refinement**: Tighter radii (`6px..18px`), flat 7-item `.nav-rail` vs dark-navy workspace, topbar `#btnSetupGuide` (`?`), zero `.pedestal-disc`, procedural HiDPI crayon paper backdrop (`applyCrayonStageBackdrop`).

---

---

## 20. OSS Architecture Map & Animation Pipeline (`docs/ARCHITECTURE.md`)

- **Core (`ghostnshell-core`)**: Unified `LocomotionState` (`0..16`, adding `FloorCrawl = 16`); fixed `Jump`/`Fall` `safe_dt`, wall-bounce facing, `Balloon`/`CeilingCrawl` climbing flag leaks, `ClimbingWall` edge snapping.
- **Anim & FFI (`ghostnshell-anim`, `ghostnshell-ffi`)**: Hoisted MLS buffer, C1 smoothstep neck blend, `dual_track` `&root_skeleton`, sole centroid + prop gap detection; engine frame clock (`current_frame`/`total_frames`) and explicit `set_action` QA dispatch.
- **Cross-Platform Parity**: Synced `LOCOMOTION_STATE` (`0..16`), `sprite_strip_stepper.js`, sprite banking rotation, Dual-Track QA Lab (`lab_studio.js`), and Android (`SwarmSimEngine.kt`, `ShellOverlayView.kt`, `SpriteAssetRenderer.kt`).

---

## 21. Gate 0 Cross-Stack Parity & OSS Suite Alignment

- **Frame-Rate-Invariant Rotation & Units (kinematics.rs, SwarmSimEngine.kt, ShellOverlayView.kt)**: Standardized CompanionStateSnapshot::rotation strictly to radians across Rust and Android, replaced per-tick *= 0.72 decay with continuous half-life exponential damping (ROTATION_DECAY_HALF_LIFE_SEC = 0.03517), added 180 / PI radian-to-degree conversion prior to Android Canvas.rotate(), and unified horizontal strip playback FPS (8/12/24fps) in SpriteAssetRenderer.kt.
- **OSS-Clean Catalog & E2E Tests (`registry.rs`, `catalog_assets.py`, `live_harness.py`, `tests/integration/`)**: Guarded runtime `packs/local_imported/` auto-mounting behind `GHOSTNSHELL_NO_LOCAL_PACKS=1` for deterministic 50-shell test runs, added automatic loopback Bearer token provisioning in `LiveHostBridge`, and migrated `tests/integration/` onto canonical open-source companion identifiers plus `test_contract_parity.py`.

---

## 22. GhostShell Brand Parity, Window Ledge Vision, Taskbar Auto-Hide & Modular Pack Store

- **Brand Icon & Clean Bubble Surfaces (`ghostshell.ico` / `ghostshell.png` / `overlay.css`)**: Replaced the legacy wizard icon across taskbar, frameless titlebar, tray, Start Menu shortcut, HUD badges, and Frame Viewer in both 1.0 and v2; removed ambient glow shadows on overlay chat notification bubbles while maintaining strictly borderless (`border: none`) glass surfaces.
- **Solo Mode Pedestal Departure (`stage.js`, `style.css`, `components.css`)**: When deploying in Solo Mode (`isDeployed && !isSwarm`), the stage pedestal mascot smoothly hides and reveals `#stageDepartedPill` with a quick Recall action; returning immediately on recall or switching to Swarm Mode.
- **Directional Wall-Climb Orientation (`data.js:getSpriteFacingScaleX`, `shimeji_engine.js`, `overlay_runtime.js`)**: Separated native left-facing wall sheets (`starlight_witch`) from native right-facing wall sheets (`cyber_ta`) via `_climbWallSide` and pose-velocity flip guards so climbing either screen edge always faces into the wall.
- **DPI-Aware Taskbar & Open-Window Tracker (`tools/taskbar_tracker.py`, `platform_hal.js`, `shimeji_engine.js:setFloorOffset`)**: `SetProcessDpiAwarenessContext(-4)` + `GetDpiForMonitor` convert physical Win32 taskbar and visible `EnumWindows` rects into logical DIPs (`scaleFactor`, `taskbarTop`, `hasTray`, `windows[]`). Grounded shells ride rising taskbars upward and track/descend when auto-hide lowers the taskbar (`FALL`/`BALLOON`).
- **Real Vision Scan & Window Ledge / Top-Ledge Dangling (`true_ai_engine.js`, `main.js`, `overlay_app.js`, `shimeji_engine.js`)**: Upgraded live screen inspection to real high-clarity thumbnail capture (`1024x576`) paired with structured open-window coordinates, calling `gemini-2.5-flash` / `gemini-2.5-pro` with OpenRouter multimodal fallback and window-aware offline fallback. Added `LEDGE_DANGLE` (`jump_to_top_ledge`, `dangle_legs`) and `jump_to_window_ledge` / `climb_window*` physics across real desktop window rects.
- The desktop apps show 13 built-ins and 46 optional Shelldex entries. A local registry and compact previews work offline. Both installers use the same archive verifier in `shared/shelldex.cjs`.
- **Orbi Twins 6-Stage Group Interaction System (`shimeji_engine.js`, `overlay_app.js`, `subsets.rs`, `rpc_swarm.rs`, `swarm_studio.js`, `MultiShellCoordinator.kt`, `SwarmSimEngine.kt`)**: Added 6 synchronized Orbi Pink & Navy group interactions (`orbi_snow_day_play`, `orbi_binary_orbit`, `orbi_confetti_cheer`, `orbi_raincloud_comfort`, `orbi_sync_dash`, `orbi_cozy_nap`) backed by real bundled GIF sprites, proximity/manual co-triggers keeping both twins visible on screen, right-click & stage quick triggers, Rust `OrbiGroupEngine` + `swarm.spawn_orbi_pair`/`swarm.trigger_orbi_group` RPCs, and 1:1 Android parity.
- **Generic Multi-Shell Group Behaviors (`shimeji_engine.js`, `overlay_app.js`, `overlay_context_menu.js`, `subsets.rs`, `engine.rs`, `rpc_swarm.rs`, `swarm_studio.js`, `MultiShellCoordinator.kt`, `SwarmSimEngine.kt`)**: Added universal swarm behaviors for any 2+ deployed shells — **Companion Tower Stacking** (`group_stack` / `StackTower` with live carrier tether tracking, gentle sway, and clean dismount on expiry or drag), **Multi-Shell Sprint Races** (`group_race` / `SprintRace` with distinct pace lanes and finish podium), and **Leapfrog Relays** (`group_leapfrog` / `LeapFrog` alternating parabolic vaults across open desktop space) — exposed via proximity triggers, overlay context menu, slash commands (`/stack`, `/race`, `/leapfrog`), Swarm Studio buttons, `swarm.trigger_group_behavior` RPC, and 1:1 Android 1.0/2.0 parity.
- **Desktop Mode Group Behavior Visual Showcase (`scripts/visual/generate_group_behavior_gifs.py`, `docs/media/screenshots/live_group_*.gif`, `live_orbi_twins_group.gif`, `README.md`, `tests/integration/test_visual_gallery.py`)**: Added reproducible `760x340` Desktop Mode GIF generator compositing unmodified Base Zero-Motion sprites of original IP companions (`ghostshell`, `ghostshell_ghost`, `orbi_pink`, `orbi_navy`, `cyber_ta`, `starlight_witch`, `ignis`, `vesper`, `kaori`) onto a zero-border Liquid-Glass workspace and Windows taskbar across `live_group_stack_tower.gif`, `live_group_sprint_race.gif`, `live_group_leapfrog.gif`, and `live_orbi_twins_group.gif`, updating `manifest.json`, README Section `1a`, and visual gallery integrity tests.

## 23. Shared placement, animation and model preferences

- Strip creation scans the alpha plane, computes the anchor and clips into disjoint output cells. The desktop stepper reuses the decoded frame count and resolved rate until an image or timing hint changes.
- The desktop renderer and Shell UI rig share `v2/apps/desktop/renderer/js/spatial_solver.js`. The rig supplies its own hover size and serves the single module through a fixed path. During startup a pending native bridge has up to two seconds to report its port before RPC fallback.
- The AI settings view reads `ai.get_hub_state`. A provider model can be saved independently. `ai.select_model` with `make_active` also saves the provider when it has a key. Chat consults an explicit or inferred override, then the saved preference and configured fallbacks. Removing a key clears its preference. The spending gate remains in the runtime.
- The rules loop reuses neighbor buffers for one tick and checks enabled rule targets before scanning. User commands and cooldown order remain unchanged.

See the [engineering and design plan](docs/ghostshell-improvement-plan.md) for migration steps and acceptance criteria.
