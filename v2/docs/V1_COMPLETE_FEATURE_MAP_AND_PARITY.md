# GhostShell v1 Complete Code-Verified Feature Map & GhostNShell 2.0 Parity Matrix

> [!IMPORTANT]
> **100% Source-Verified Inventory**: Every feature, UI component, slider range, persistence key, IPC channel, animation strip, physics constant, and AI hook below was verified line-by-line from the GhostShell v1 codebase (`desktop_electron/` — 31 source files + 7 QA snapshots; `app/src/main/` — 112 Kotlin files + 48 character asset directories; root `dataflow.md` — Sections 1–150 / Systems 1–70, 9,184 lines) and mapped 1:1 to `GhostNShell 2.0/` (`crates/*`, `pipelines/*`, `apps/desktop/*`, `apps/android/*`).

---

## Architecture Overview: GhostShell v1 vs. GhostNShell 2.0 Unified Engine

```mermaid
flowchart TD
    subgraph V1["GhostShell v1 (Dual Separate Implementations)"]
        V1D["Desktop Electron (desktop_electron/)\nJS ShimejiPhysicsEngine + TrueAiEngine\n31 Source Files (+7 Snapshots) · 48 Shells"]
        V1M["Android Mobile (app/src/main/)\nKotlin TinyAvatar + MultiShellCoordinator\n112 Kotlin Files · 50 Shells · Room + SharedPreferences"]
    end

    subgraph V2["GhostNShell 2.0 (Unified Rust Core + 1:1 Host Parity)"]
        RC["9-Crate Shared Rust Engine (crates/*)\n64B CompanionStateSnapshot · 50 Canonical Shells\n4-Tier SettingsCascade · Foveated Swarm · AtomicBudgetEngine"]
        V2D["Desktop Electron Host (apps/desktop/)\nFrameless Glass + 5-Item Tray + 8-Edge Resizer\nActionDockWing + Whisper TalkBar + Context Menus"]
        V2M["Android API 34 Host (apps/android/)\nZero-Copy DirectByteBuffer JNI + Satellite Wings\nOverlayTalkPanel IME + CloseTarget + HD2D Stage"]
        RC -->|"JSON-RPC stdio / HTTP / <25ms --hook"| V2D
        RC -->|"Zero-Copy JNI + JSON-RPC"| V2M
    end

    V1D -.->|"100% Feature Superset"| V2D
    V1M -.->|"100% Feature Superset"| V2M
```

---

## 1. Desktop Electron (`desktop_electron/`) Complete Feature Map

### 1.1 Main Process, Window Chrome, System Tray, Taskbar Tracker & CLI QA (`main.js`, `preload.js`)
- **Settings Persistence (`desktop_electron/main.js` `L20–66`)**:
  - Reads/writes `desktop_settings.json` with cached defaults (`L37–51`): `active_shell_id: 'luffy_shimeji'`, `theme: 'GOOGLE_LIGHT'`, `scale: 0.58`, `fps: 90`, `gravity: 1.5`, `bounce_factor: 0.5`, `friction: 0.92`, `speech_bubble_enabled: true`, `chill_auto_mode: false`, `sound_effects: true`, `vision_simulation_enabled: true`, `lighting_enabled: true`, `shell_lighting_overrides: {}`.
- **Frameless Liquid-Glass Hub Window (`main.js` `L68–135`, `window_resizer.js` `L1–191`)**:
  - `BrowserWindow({ width: 1180, height: 780, minWidth: 800, minHeight: 520, frame: false, transparent: true, backgroundColor: '#00000000' })`.
  - Custom **8-Edge `WindowResizer`** (`n, s, e, w, ne, nw, se, sw` hit zones in `components/window_resizer.js`) enforcing `800×520` minimum bounds via `getWindowBounds` / `setWindowBounds`, auto-disabled when maximized.
  - Animated `.ambient-orb` aurora background blobs (`style.css` `L228–284`), `-webkit-app-region: drag` header (`components/header.js` `L1–189`) with double-click maximize, live status pills (`ONLINE`, `Active: <Shell>`, `Swarm: <N> Deployed`), quick `#lightingToggleBtn`, `#themeToggleBtn`, `#btnDeployTop` (`DEPLOY` / `RECALL`), and window controls (`−`, `□`, `✕`).
- **Transparent Click-Through Overlay Window (`main.js` `L1062–1135`)**:
  - Full-display `alwaysOnTop: true, skipTaskbar: true, frame: false, transparent: true`, initialized with `setIgnoreMouseEvents(true, { forward: true })`, dynamically toggling click-through when cursor enters interactive companion/wing selectors; auto-hides when `deployedShells.size === 0` (`L1391–1393`).
- **Native 5-Item System Tray (`main.js` `L1137–1249`)**:
  1. `Show Dashboard` (left-click tray icon also restores/focuses Hub)
  2. `Deploy Swarm (Top 3)` (`['luffy_shimeji', 'zoro_shimeji', 'toko_shimeji']`)
  3. `Recall All Companions`
  4. `Open Settings` (focuses Hub & switches to Settings)
  5. `Quit GhostShell`
- **Win32 Auto-Hide Taskbar Tracker (`main.js` `L1000–1060`)**:
  - Streams `{ autoHide, visible, floorOffset, taskbarThickness }` from `tools/taskbar_tracker.py` (with `bounds.height - workArea.height` + `display-metrics-changed` fallback) for smooth `0.28` lerp taskbar elevator physics.
- **Preload IPC Bridge (`preload.js` `L3–32` — `window.ghostShellApi`)**:
  - Windowing (`minimizeWindow`, `maximizeWindow`, `isWindowMaximized`, `setWindowBounds`, `getWindowBounds`, `closeWindow`, `focusDashboard`), Fleet (`deployShell`, `recallShell`, `getDeployedShells`, `shell-transformed` live ID swap `main.js` `L1319–1327`), AI/Vision (`sendChatMessage`, `captureScreenThumbnail` `1280×720` via `desktopCapturer`, `queryTrueAi`), Cross-Window Bus (`notifyOverlay`, `notifyDashboard`, `setIgnoreMouseEvents`).
- **20+ CLI Visual QA Flags (`main.js` `L139–993`) & Standalone 24fps Inspector (`renderer/frame_viewer.html` `L1–215`)**:
  - `--test-run`, `--deploy=<id>`, `--capture-snapshot`, `--capture-overlay`, `--capture-speech-bubble`, `--capture-swarm`, `--capture-floating-progressive`, `--capture-multishell-avoidance`, `--capture-vertical-dock`, `--capture-skydrop`, etc.
  - `frame_viewer.html`: 24-frame cel inspector with Play/Pause, `24 / 12 / 6 / 2 FPS` cycling, `ArrowLeft`/`ArrowRight` stepping, Onion Skin ghosting, floor line (`y=248`), and IoU/bbox/bleed telemetry.

---

## 2. Mobile Android (`app/src/main/`) Complete Feature Map

### 2.1 Multi-Window Satellite Overlay Architecture (`TinyAvatar.kt`, `ShellUiRenderer.kt`, `InternalInsetsHelper.kt`)
GhostShell v1 mounts **up to 6 decoupled `TYPE_APPLICATION_OVERLAY` windows** (`TinyAvatar.kt` `L780–1265`) so expanding docks or keyboard dialogs causes **0px mascot jitter**:
1. **Window 1 — Primary Mascot Window (`composeView` -> `MascotOverlayBox`)**:
   - `106dp × 106dp` (`90dp` mascot + `8dp` padding), `FLAG_NOT_FOCUSABLE | FLAG_LAYOUT_NO_LIMITS | FLAG_LAYOUT_IN_SCREEN | FLAG_HARDWARE_ACCELERATED | FLAG_NOT_TOUCH_MODAL`.
   - `InternalInsetsHelper.kt` uses reflection on `ViewTreeObserver.OnComputeInternalInsetsListener` (`TOUCHABLE_INSETS_REGION = 3`) to carve out exact touch regions for the mascot, `MascotHeadBadge`, and `MascotSnoozePill`, passing all other touches cleanly to underlying apps at **full `1.0f` sprite opacity**.
2. **Window 2 — Lateral Action Dock & Settings Wing (`dockComposeView` -> `ActionDockOverlayBox`)**:
   - `60dp × 224dp` collapsed primary column, expanding horizontally to `176dp × 224dp` when `showTray == true`.
   - Quadrant-aware placement (`isTrayOnRight = mascotCenterX <= screenWidth / 2`), clamped to `[4dp, screenWidth - dockW - 4dp]`, `FLAG_WATCH_OUTSIDE_TOUCH` outside-tap dismiss, and **20,000ms (20s)** idle auto-collapse (`TinyAvatar.kt` `L1666–1674`).
3. **Window 3 — Vertical Dialog Wing (`dialogComposeView` -> `DialogWingOverlayBox`)**:
   - Centered horizontally over mascot (`[8dp, screenWidth - dialogW - 8dp]`), placed above head on bottom half of screen or below feet on top half.
   - Hosts `"TALK"` (`OverlayTalkPanel`, `280×220dp`), `"VISION"` (`OverlayVisionPanel`, `280×240dp`), `"PERF"` (`OverlayPerformancePanel`, `280×340dp`), or `OverlaySpeechBubble` (`260×76..136dp`).
4. **Window 4 — Magnetic Drag-to-Dismiss Close Target (`closeTargetComposeView` -> `OverlayCloseTarget.kt`)**:
   - `160dp × 160dp` at `Gravity.BOTTOM | CENTER_HORIZONTAL (y=35dp)` during drag. Within `<48dp` magnetic radius: 35ms haptic tick, `1.0f -> 1.32x` spring scale, `#EA4335` red surface morph, `90°` `'X'` rotation, pulsing `80dp` aura; releasing inside vibrates 70ms and stops primary service (`stopSelf()`) or despawns secondary Duo partner.
5. **Window 5 — Floating Telemetry Diagnostics Window (`telemetryComposeView`)**:
   - Top-right `200×180dp` collapsible `{usedMemMb}MB` pill with `COPY LOG` clipboard export (3,600-slot ring buffer in `TinyAvatarTelemetry.kt`), JVM Heap MB, `(X, Y)`, State, Hz, and `.debugBounds` layout wireframes (`TinyAvatarUiExtensions.kt`).
6. **Window 6 — Secondary Duo Companion Window (`MultiShellCoordinator.kt` `L1–620`)**:
   - Independent `TinyAvatarAnimationPipeline(isSecondary = true)` with dynamic `WindowManager` scaling (`setSecondaryScale(0.01f..2.50f)`), Living Light rig, speech/head-badge sync, and `<95dp` proximity interactions (**35% Playful Toss `ThrowIe`**, **35% High-Five Cheer**, **30% Character Banter**, plus **17 Harry/Draco Spells + 8 Couple Vignette Stages**).

### 2.2 Translucent Helper Activities, Local OCR & Hardware Governor
- **4 Translucent `noHistory` `excludeFromRecents` Helper Activities** (never pull user out of their current foreground app into `MainActivity`):
  1. `ScreenshotHelperActivity.kt` — `MediaProjectionManager` consent + Android 14+ runtime FGS `mediaProjection` promotion (`TinyAvatarNotificationManager.kt`) + `ScreenCaptureEngine.kt` capture, demoting FGS when stream stops.
  2. `ImagePickerHelperActivity.kt` — `PickVisualMedia(ImageOnly)` / `ACTION_GET_CONTENT` -> `ImageAttachmentManager.kt` (`1024px` max JPEG 75% Base64 + `120px` thumbnail) -> `ImageStorageManager.kt` (`50`-file / `7`-day auto-pruned cache).
  3. `VoiceInputHelperActivity.kt` — `RecognizerIntent` voice capture fallback alongside headless continuous `SpeechRecognizer` (`16` voice commands in `VoiceCommandEngine.kt`: `JUMP, WALK, WALK_LEFT, WALK_RIGHT, RUN_LEFT, RUN_RIGHT, CLIMB, SIT, STAND, SLEEP, DANCE, CRAWL, DROP, RECENTER, SCREENSHOT, HELP`).
  4. `PermissionRequestActivity.kt` — Overlay & `RECORD_AUDIO` runtime permission helper.
- **`LocalScreenAnalyzer.kt`**: On-device ML Kit Text Recognition v2 + `20×20` pixel luminance/saturation grid classifying 8 screen activity domains completely offline.
- **`FeatureEligibilityGovernor.kt`**: Gates 5 `OptionalFeature`s (`CONTINUOUS_VISION`, `CONTINUOUS_VOICE`, `LOCAL_OCR_ANALYSIS`, `AUTONOMOUS_TOOLS`, `STREAMING_SPEECH`) against Battery Saver (`PowerManager.isPowerSaveMode`), battery `<15%`, RAM `<3GB` / `lowMemory` / JVM heap `>85%`, and `ECO` mode.

---

## 3. Floating Shell UI & Inline Typing / Talk UI (Desktop & Mobile Deep-Dive)

### 3.1 Lateral Action Dock Wing (`action_dock.js` & `MascotActionDockWing.kt`)
- **Desktop (`desktop_electron/renderer/js/components/action_dock.js` `L1–585`)**:
  - Collapsed 3-icon rail (`Chat (T)`, `Vision (V)`, `Settings (S)`), auto-flipping `right-wing` <-> `left-wing` <-> `isVerticalDock` (`calculateAttachedDockPosition` `overlay_app.js` `L3381–3481`) with multi-shell pinch avoidance and `[12px, vw-12px]` clamping.
  - Expanded `#dockMainArea` (`360px`): Header + mood pill + collapse `×`; 6 quick controls (`Center (R)`, `Pin (P)`, `Snooze (Z)`, `Theme`, `Chill`, `Lighting (L)`); Pace bar (`0.2x, 0.5x, 1.0x, 1.5x`); Item drops (`Coin`, `Meat`, `Treat`); `Advanced` accordion (`30/60/90/120 FPS`, `Active/Balanced/Chill/Mute`, Telemetry, True AI `Auto/5s/10s`); Footer (`Dashboard`, `Dismiss`).
- **Mobile (`app/src/main/java/com/example/ui/components/overlay/ShellUiRenderer.kt` `L904–1226`)**:
  - Primary 4-icon vertical column (`Chat`, `Mic`, `Vision`, `Settings`) + expandable 2-column 9-tile settings wing (`Center`, `Pin [LOCK]`, `Sleep [ZZZ]`, `Theme`, `Light [ON/OFF]`, `FPS [30/60/90/120]`, `Cadence [HI/MID/LOW/OFF]`, `Stats [ON]`, `Exit`) with 1,800ms `"Hover on Appear"` banner.

### 3.2 Inline Typing / Talk UI (`talk_bar.js`, `chat.js`, `OverlayTalkPanel.kt`, `InlineMinimalChatPanel.kt`)
- **Desktop Overlay `TalkBar` (`components/talk_bar.js` `L1–365`)**:
  - **Compact Pill**: `Talk` button + emerald `[ Active | Bal | Chill | Mute ]` segmented capsule.
  - **Expanded `440px` Whisper Card**: Positioned `mascotBottom + 12px` (flipping above near bottom edge, `0ms` drag tracking); `<Name> Whisper` header + `Screen Perception` vision chip (`Vision Attached ×`); auto-focused `#talkInput` (`Enter` submits -> streams `45ms`/word into 3-tier `SpeechBubble` with hover-pause; `Escape` collapses); `+` vision attach; active model badge; 4-bar waveform `#talkMicBtn`; circular Send button.
- **Desktop Hub `Chat` Terminal (`components/chat.js` `L1–721`)**:
  - Scrollable multi-turn stream (`35ms`/word), per-message hover `✕` dismiss, 5 prompt chips, attachment strip, `+` flyout (`Screen Perception`, `Attach Image/File`, `@ Mention`, `/ Quick Actions`), live `@companion` & `/slash` (`/vision, /cheer, /snooze, /zen, /clear`) autocomplete, 5-model picker, mic dictation, and blue Send / red square **Stop** generation button.
- **Mobile Overlay `OverlayTalkPanel` (`OverlayTalkPanel.kt` `L1–312` + `TinyAvatar.kt` `L1021–1048`)**:
  - **Dynamic `WindowManager` IME Focus**: Opening `"TALK"` strips `FLAG_NOT_FOCUSABLE`, sets `SOFT_INPUT_ADJUST_RESIZE | SOFT_INPUT_STATE_VISIBLE`, calls `updateViewLayout` + `focusRequester.requestFocus()` to raise Android's soft keyboard immediately, and restores `FLAG_NOT_FOCUSABLE` on Send, outside tap, or close.
  - **Multimodal `52dp` Circular Pill**: Optional `24dp` attached photo thumbnail pill (`"Photo attached"` + `×`); left `40dp` paperclip `Attach` (`ImagePickerHelperActivity`); center single-line `BasicTextField` (`ImeAction.Send`, placeholder `"Ask anything, @ to mention, / for actions"`); right `Mic` dictation into input; right animated `#0084FF` Send circle / `#EA4335` red **Stop** square; plus `OverlayBehaviorPillBar` (`[Talk | Active | Bal | Chill | Mute]`).
- **Mobile Hub `CHAT` Tab (`InlineMinimalChatPanel.kt` + `TerminalChatBubble.kt`)**:
  - Room-persisted scrollable bubble log with inline `imageUri`/`imageBase64` previews, `HH:mm` timestamps, `Clear` chat, photo picker, voice dictation, and Send/Stop toggle.

### 3.3 Right-Click Context Menus & Single-Key Shortcuts (`overlay_context_menu.js`, `dashboard_context_menu.js`)
- **Overlay Mascot Context Menu (`17` items + `15` live single-key shortcuts)**:
  - `F` Meat Feast, `G` Gear 5 Transform / Revert (on `luffy_24fps` / `luffy_gear5_24fps`), `E` Entry Plug Boarding (on `rei_ayanami_24fps`), `C` Cheer, `W` Walk, `K` Climb Wall, `J` Jump, Drop Coin / Meat / Treat, `Z` Snooze/Wake, `P` Pin/Unpin, `L` Toggle Per-Shell Lighting, `R` Center on Floor, `T` Whisper/Talk, `V` Screen Vision Scan, `S` Companion Controls, `Delete`/`Backspace` Dismiss Companion.
- **Dashboard Card / Stage Context Menu (`5` items)**:
  - Deploy/Recall, `L` Toggle Shell Lighting, View Character Dossier (also triggered on card double-click, showing Foraging & Scuffle W/L record), Set Active Stage Mascot, Open Conversational Terminal.

---

## 4. Complete Sliders, Themes & Hub Screens Inventory

### 4.1 All Continuous Range Sliders (Desktop & Mobile)
| # | Slider | v1 Source Location | Exact Range & Default | Presets & Live Effect |
|---|---|---|---|---|
| **1** | **Primary Companion Size Slider** | Desktop `settings.js` `L857–883`; Mobile `FullScreenGhostShellSettingsPage.kt` `L744–780` | `0.01x–2.50x` (`1%–250%`), default `0.58x` (Desktop) / `0.60f` (Mobile) | Presets: `1% Micro`, `25% Mini`, `58% Norm`, `100% Full`, `150% Big` + Live Scale & Lighting Preview Stage (`8px–300px`). Resizes sprite, container, hitboxes, physics bounds, Living Light shadow/pool, wing anchors & Stage pedestal. |
| **2** | **Partner / Per-Shell Size Slider** | Desktop `settings.js` `L736–748`; Mobile `FullScreenGhostShellSettingsPage.kt` `L1115–1160` | `0.01x–2.50x` (`1%–250%`), default `0.80x` | Presets: `1% Micro`, `25% Mini`, `50% Half`, `100% Full`. Scales secondary/partner shells independently (including OS `WindowManager` layout & hitboxes). |
| **3** | **Activity & Behavior Pace Slider** | Desktop `settings.js` `L899–915` | `0.25x–2.00x`, step `0.05`, default `1.00x` | Presets: `Zen 0.25x`, `Calm 0.50x`, `Norm 1.00x`, `Lively 1.50x`, `Turbo 2.00x`. Scales locomotion velocity & dwell timers. |
| **4** | **Gravity Strength Slider** | Desktop `settings.js` `L982–990` | `0.50G–3.00G`, step `0.01`, default `1.50G` | Live gravity acceleration multiplier across deployed companions. |
| **5** | **Surface Bounce Slider** | Desktop `settings.js` `L993–1001` | `0.10–0.95`, step `0.01`, default `0.50` | Live floor/wall restitution coefficient on throws & drops. |
| **6** | **Floor Friction Slider** | Desktop `settings.js` `L1004–1012` | `0.70–0.99`, step `0.01`, default `0.92` | Live horizontal ground slide damping. |
| **7** | **Auto Item Sky-Drop Interval Slider** | Desktop `settings.js` `L1054–1070` | `5s–60s`, step `5s`, default `15s` | Presets: `5s, 10s, 15s, 30s, 60s` + `#chkAutoItemSpawns` toggle. Drives autonomous `Coin/Meat/Treat` sky-drops. |
| **8** | **In-Overlay Physics Clock Rate Slider** | Mobile `OverlayPerformancePanel.kt` `L276–289` | `15Hz–120Hz` (`240Hz` Desktop Custom), default `60Hz`/`90Hz` | Live ms frame-budget readout + `Eco/Balanced/Turbo/Ultra` chips + `GPU Boost` motion ramp. |

### 4.2 Global Themes, Pastel Cards & HD2D Volumetric Stage
- **Global Themes**: `GOOGLE_LIGHT` (*Alabaster Light* + **73 per-shell `PASTEL_CARD_THEMES`** in `data.js` `L6–79` & `DashboardScreen.kt` `L1807–1920`), `GOOGLE_DARK` / `Obsidian`, `NEON_COSMOS` / `Cyber`, `CATPPUCCIN`, `DARK_GLASS`, plus v2 `Aurora`, `Sakura`, `Solaris`.
- **Android HD2D Volumetric Stage (`HD2DBackgroundEngine.kt` `L1–408`)**: 13 procedural presets (`google_light`, `google_dark`, `cozy_tavern`, `whispering_groves`, `cyber_nexus`, `sunset_peak`, `astral_cosmos`, `golden_sanctuary`, `frostfire_tundra`, `emerald_cathedral`, `amethyst_vault`, `solar_flare`, `ocean_abyss`) with radial nebulae, 4 diagonal light shafts, 15 dust motes, and **`setAsDeviceWallpaper`** (`WallpaperManager` 1080×1920 export).
- **Home Pedestal Interactions (`DashboardScreen.kt` `L950–2135`)**: 34 character ready-to-deploy greeting pools, **Tap-to-Tickle** (`-45f` hop + `360°` spin + reaction quote), `<`/`>`/swipe 50-shell switcher, per-shell bespoke `> state:` dropdown, Duo Primary/Partner slot auto-swap, Long-Press Per-Shell Lighting menu, First-Time **7-Phase Animated Vector NUX Tutorial** (`MinimalTutorialAnimatedSvg.kt`), and startup **`CrashHandler` Diagnostic Clipboard Modal**.

---

## 5. Complete 50-Shell Catalog, 24fps Strip Pipeline, Physics, Living Light & OODA AI

### 5.1 All 50 Canonical Companion Shells (`48` Asset Folders + `2` Procedural Vector Rigs)
- **Straw Hat Pirates (12)**: `luffy`, **`luffy_24fps`** (*Gear 5 Transform*, 29×24f strips, System 69), **`luffy_gear5_24fps`** (*Bajrang Dawn Punch*, 29×24f strips, System 69), `zoro`, `nami`, `usopp`, `sanji`, `chopper`, `robin`, `franky`, `brook`, `jinbe`.
- **Anime Legends (14)**: `aria` (`toko_shimeji`), `zerotwo`, `gojo`, `sora`, `hinata`, `law`, `nezuko`, `draco`, `draco_24fps` (46×24f solo/couple strips, System 66), `harry`, `kaori` (14 solo vignettes, System 62), `korra` (30×24f bending strips, System 63), **`rei_ayanami_24fps`** (*Entry Plug Boarding*, 29×24f Evangelion strips, System 70), `knight` (`retro_knight`, 2x-supersampled 24fps strips, System 67).
- **Mascots, Arcane & Cyber (17)**: `ghostshell`, `ghostshell_ghost`, `antigravity`, `antigravity_ta_24fps` (34×24f strips, System 68), `antigravity_witch_24fps`, `hot_ta`, `orbi_pink`, `orbi_navy`, `roz`, `pip`, `cyra`, `viper`, `vesper`, `ignis`, `jinx`, `vi`, `caitlyn`, `ekko`, `mel`. *(Note: grouped across `Mascots & Cyber`, `Chibi & Idol`, and `Procedural Vector`.)*
- **Chibi, Idol & Procedural Vector (7)**: `menhera`, `jennie`, `lisa`, `cosmic_singularity`, `custom_holo_core`. *(Total = **50 canonical shells**.)*

### 5.2 3-Tier Animation Renderer & Live Gear 5 Metamorphosis
1. **Tier 1 — True 24fps Lossless Strip Pipeline**:
   - Desktop: CSS `.sprite-strip-24fps` (`animation: shimejiStrip24Fps 1s steps(24, end) infinite`, `104.347826%` object-position) over `6144×256` `sheets/<action>_strip.png`.
   - Android: GPU-safe `3×8` segmented `2048×256` `sheets/<action>_strip_part1..3.png` (< `4096px` GL texture limit) + `walk_strip.png` / `run_strip.png` LRU decoder at `42ms`/frame (`24.00 FPS`).
2. **Tier 2 — Bespoke Character Action & Synchronized Couple Vignettes**: 21–46 actions per shell + 8 Harry/Draco romantic stages (`couple_bump`..`couple_kiss`) + 17 reciprocal wand duels.
3. **Tier 3 — Classic 48-Frame Shimeji-ee Sequencer**: `shime1.png`..`shime48.png` across 60+ XML `ACTION_DEFINITIONS` (`Stand, Walk, Run, Dash, ClimbWall, ClimbCeiling, Jump, Fall, Bounce, Tripping, Pinched, Resist, ThrowIe, PullUpShimeji, SplitIntoTwo`, etc.).
4. **Live Bidirectional Gear 5 Metamorphosis**: Triggering `gear_5_transform` on `luffy_24fps` plays all 24 frames (`~1.0s`) and hot-swaps in place into `luffy_gear5_24fps` (preserving companion ID, `(x, y)`, `(vx, vy)`, `size_scale`, and settings), and vice versa to revert to Base Luffy.

### 5.3 Living Light, Foraging Scuffles & True AI OODA Loop
- **Living Light Rig (`companion_lighting.js` & `CompanionLighting.kt`)**: Inverse-height dual umbra/penumbra contact shadow (`k = 1 / (1 + h / (1.1 * size))`, pose footprints `default: 0.46, sit: 0.54, sleep: 0.68, crawl: 0.60`), screen-blended floor light pool, area-preserving `SquashSpring` (`BAKED_LANDING_DAMPEN = 0.35`), 17 character `LightProfile`s with rising golden-ratio 4-point starlight motes, per-shell overrides (`L`), and OS reduced-motion respect.
- **Item Foraging & Competitive Scuffles (`item_spawner.js` & `ghostnshell-spatial`)**: Physics sky-drops (`coin` 10pt, `meat` 25pt, `food` 15pt), `ForagingDash` steering, `<48px` contested scuffle clashes, winner/loser emotes, and persistent per-shell W/L leaderboard.
- **True AI OODA Loop (`true_ai_engine.js` & `ghostnshell-ai`)**: Adaptive `5s–60s` cadence, 5-sector + 4-subquadrant perceptual screen digest (ignoring OS clock & 1px blinking cursor), 4 circuit breakers (`3m` AFK, `20 req/hr`, `200k tok/day`, `3` errors), plus v2's **Two-Phase Nano-USD `AtomicBudgetEngine`** (`S + R + C_max <= B` hard spend cap across Gemini, Claude, OpenRouter, ChatGPT, Antigravity MCP lease, and zero-cost Local Gemma `Q4_K_M`).

---

## 6. Complete 1-to-1 Parity Matrix (`GhostShell v1` -> `GhostNShell 2.0`)

| Feature Domain | GhostShell v1 Source | GhostNShell 2.0 Implementation | Status |
|---|---|---|---|
| **50 Canonical Shells + Aliases** | `CompanionShellRegistry.kt` (50), `data.js` (48) | `crates/ghostnshell-catalog/src/registry.rs`, `catalog_assets.py`, `platform_hal.js`, `ShellCatalogData.kt` | **100% Parity (50 Shells)** |
| **Live Gear 5 Metamorphosis** | `overlay_app.js` `L778–865`, `TinyAvatar.kt`, `DashboardScreen.kt` | `SharedGhostEngine::transform_gear5`, `ui.companion_control` (`transform_gear5`), Desktop `overlay_runtime.js`, Android `SwarmSimEngine.kt` & `StageObserverScreen.kt` | **100% Parity** |
| **24fps Strip Renderer (`1×24` & `3×8`) + `frame_viewer.html`** | `overlay.css` `.sprite-strip-24fps`, `SpriteAtlasCache.kt`, `frame_viewer.html` | `apps/desktop/renderer/css/overlay.css`, `apps/desktop/renderer/frame_viewer.html`, `apps/android/.../SpriteAssetRenderer.kt` | **100% Parity** |
| **Primary & Partner Size Sliders (`1%–250%`) + Live Preview** | `settings.js` `#scaleSlider` / `#partnerScaleSlider`, `FullScreenGhostShellSettingsPage.kt` | `SettingsCascade` (`primary_size_scale`, `secondary_size_scale`, `per_shell_size_scales`), `CompanionStateSnapshot` (`scale_x/y`), `settings_cascade.js`, `SettingsCascadeScreen.kt`, `ShellOverlayView.kt`, `GhostOverlayService.kt` | **100% Parity + Per-Shell Superset** |
| **Continuous Pace, Gravity, Bounce, Friction, Item-Interval & FPS Sliders** | `settings.js` (5 sliders), `OverlayPerformancePanel.kt` (`15–120Hz` + `GPU Boost`) | `SettingsCascade` + `KinematicIntegrator` + `SharedGhostEngine::tick` auto sky-drops, `settings_cascade.js`, `shell_ui_wings.js`, `SettingsCascadeScreen.kt`, `OverlaySatelliteWings.kt` | **100% Parity (Both Platforms)** |
| **Lateral `ActionDockWing` (Auto-Flip, Pinch Avoidance, 2-Col Tray, Dismiss)** | `action_dock.js`, `MascotActionDockWing.kt`, `ShellUiRenderer.kt` | `apps/desktop/renderer/js/shell_ui_wings.js` + `overlay_runtime.js`; `apps/android/.../OverlaySatelliteWings.kt` + `GhostOverlayService.kt` | **100% Parity** |
| **Inline Floating Type UI (`TalkBar` / `OverlayTalkPanel` + IME Focus)** | `talk_bar.js`, `OverlayTalkPanel.kt` (`FLAG_NOT_FOCUSABLE` toggle, photo pill, Mic, Send/Stop) | Desktop `shell_ui_wings.js` (Compact Pill + `440px` Whisper Card + `@`/`/` autocomplete + streaming + real media); Android `OverlaySatelliteWings.kt` + `OverlayHelperActivities.kt` (IME auto-focus, `24dp` photo chip, Send/Stop, Behavior Pill) | **100% Parity + Real Media Superset** |
| **Dedicated Multi-Turn Hub Chat Terminal** | `components/chat.js`, `InlineMinimalChatPanel.kt` | Rust `chat.get_history` / `chat.clear_history`, Desktop `views/chat_terminal.js`, Android `ui/ChatHistoryScreen.kt` | **100% Parity** |
| **Drag-to-Dismiss Magnetic Close Target** | `#dragCloseTarget` (`overlay_app.js`), `OverlayCloseTarget.kt` (`<48dp` snap + haptics) | Desktop `#dragCloseTarget` in `overlay.html` / `overlay_runtime.js`; Android `OverlayCloseTargetView` in `OverlaySatelliteWings.kt` + `GhostOverlayService.kt` | **100% Parity** |
| **Mascot-Tracking SpeechBubble, HeadBadge & SnoozePill** | `speech_bubble.js`, `OverlaySpeechBubble.kt`, `MascotHeadBadge.kt`, `MascotSnoozePill.kt` | Desktop 3-tier streaming `SpeechBubble` + head badge + snooze pill; Android multi-line beak `OverlaySpeechBubble` + head-anchored badge & wake pill | **100% Parity** |
| **Right-Click Context Menus & 15 Hotkeys + Long-Press Lighting** | `overlay_context_menu.js`, `dashboard_context_menu.js`, `dossier_modal.js`, `DashboardScreen.kt` | Desktop `shell_ui_wings.js` (`OverlayContextMenu` + `F,G,E,C,W,K,J,Z,P,L,R,T,V,S,Del`) + `wardrobe_store.js` (`DashboardContextMenu`); Android `WardrobeStoreScreen.kt` long-press menu | **100% Parity** |
| **System Tray, 8-Edge Frameless Resizer & Themes (`GOOGLE_LIGHT` + Pastels)** | `main.js` Tray, `window_resizer.js`, `data.js` `PASTEL_CARD_THEMES` | `apps/desktop/main.js` (5-item Tray), `window_resizer.js`, `tokens.css` (8 themes incl. `google_light`, `catppuccin`, `dark_glass` + pastel cards), Android `LiquidGlassTheme.kt` (8 themes) | **100% Parity** |
| **Living Light Motes, Floor Pool & Per-Shell Overrides** | `companion_lighting.js`, `CompanionLighting.kt`, `MascotLightLayer.kt` | `SettingsCascade::per_shell_lighting_overrides`, Desktop `.shimeji-motes` + floor pool, Android `ShellOverlayView.kt` 4-point starlight motes + dual footprints | **100% Parity** |
| **HD2D Stage (13 Presets + Wallpaper), Tickle, NUX, Governor & Crash Modal** | `HD2DBackgroundEngine.kt`, `MinimalTutorialAnimatedSvg.kt`, `FeatureEligibilityGovernor.kt`, `CrashHandler.kt` | Android `HD2DStageCanvas.kt`, `StageObserverScreen.kt`, `OnboardingScreen.kt`, `FeatureEligibilityGovernor.kt`, `LabStudioScreen.kt` (`COPY LOG` + Crash modal) | **100% Parity** |
| **v2 Net-New Architecture (Preserved 100%)** | N/A in v1 | 9-Crate Rust Core, 256-Shell Zero-Copy FFI Swarm, 4-Ring Foveated Regex Rules, Multi-Provider `AtomicBudgetEngine`, Local Gemma GGUF/LiteRT, 4-Step Sprite Slicer Studio, `<0.2ms` WyHash GenUI, Inbound/Outbound MCP & `<25ms` Antigravity `--hook` | **v2 Superset** |

---

## 7. Complete File-by-File & Section-by-Section Reference Appendix

### 7.1 All 31 Desktop Electron Source Files (+ 7 Visual QA Snapshots = 38 Non-Asset Files)

| # | `desktop_electron/` Path | v1 Role & Verified Capabilities | `GhostNShell 2.0/` 1:1 Counterpart |
|---|---|---|---|
| 1 | `main.js` | Main process, frameless Hub & transparent click-through Overlay windows, 5-item System Tray, Win32 taskbar tracker, 20+ CLI visual QA capture flags, `desktop_settings.json` persistence | `apps/desktop/main.js`, `apps/desktop/platform_hal.js` |
| 2 | `package.json` | Electron package manifest, scripts, and runtime metadata | `apps/desktop/package.json` |
| 3 | `preload.js` | `contextBridge` `window.ghostShellApi` IPC surface (windowing, fleet deploy/recall, `shell-transformed`, vision capture, cross-window bus) | `apps/desktop/preload.js` (`window.ghostHost`) |
| 4 | `renderer/css/overlay.css` | Transparent overlay styles, `.sprite-strip-24fps` (`steps(24, end)`), Living Light shadows/auras/motes, ActionDock, TalkBar, SpeechBubble, `#dragCloseTarget` | `apps/desktop/renderer/css/overlay.css` |
| 5 | `renderer/css/style.css` | Control Hub Liquid-Glass design tokens, 8 themes + 73 pastel card palettes, zero-border elevated cards, `.ambient-orb` aurora blobs | `apps/desktop/renderer/css/tokens.css`, `components.css`, `views.css` |
| 6 | `renderer/frame_viewer.html` | Standalone 24fps cel strip inspector (`24/12/6/2 FPS`, frame step, onion-skin ghosting, `y=248` floor line, IoU/bleed metrics) | `apps/desktop/renderer/frame_viewer.html` |
| 7 | `renderer/index.html` | Control Hub root shell (drag header, left navigation rail, Stage, Wardrobe, Chat, Settings, Labs, Dossier containers) | `apps/desktop/renderer/index.html` |
| 8 | `renderer/js/ai/true_ai_engine.js` | Adaptive `5s–60s` OODA vision loop, 5-sector perceptual screen digest (clock/cursor masked), 4 circuit breakers (`3m` AFK, rate/token/error caps) | `crates/ghostnshell-ai/`, `apps/desktop/renderer/js/multimodal_ooda.js` |
| 9 | `renderer/js/app.js` | Control Hub bootstrapper, IPC state hydration, theme switcher, and cross-view event router | `apps/desktop/renderer/js/app.js` |
| 10 | `renderer/js/components/action_dock.js` | Lateral 3-icon rail (`Chat/Vision/Settings`) + `360px` expanded Companion Controls wing (`Center, Pin, Snooze, Theme, Chill, Lighting`, Pace, Item Drops, FPS) | `apps/desktop/renderer/js/shell_ui_wings.js` (`ActionDockWing`) |
| 11 | `renderer/js/components/chat.js` | Multi-turn Hub conversational terminal (`35ms`/word stream, prompt chips, `+` attach flyout, `@mention` & `/slash` autocomplete, model picker, Stop button) | `apps/desktop/renderer/js/views/chat_terminal.js`, `crates/ghostnshell-persistence/` |
| 12 | `renderer/js/components/dashboard_context_menu.js` | 5-item right-click menu on Wardrobe cards & Stage mascot (Deploy/Recall, `L` Shell Lighting, Dossier, Active Mascot, Open Chat) | `apps/desktop/renderer/js/views/wardrobe_store.js` |
| 13 | `renderer/js/components/dossier_modal.js` | Character biography modal with archetype stats, signature action trigger, and Foraging/Scuffle W/L record | `apps/desktop/renderer/js/views/wardrobe_store.js` (Dossier modal) |
| 14 | `renderer/js/components/header.js` | Frameless `-webkit-app-region: drag` top bar with live status pills, lighting/theme toggles, `DEPLOY/RECALL`, and `− / □ / ✕` controls | `apps/desktop/renderer/index.html`, `apps/desktop/renderer/js/app.js` |
| 15 | `renderer/js/components/labs.js` | Experimental diagnostics, bounding boxes, telemetry readout, OODA cadence controls, and swarm sandbox | `apps/desktop/renderer/js/views/lab_studio.js`, `swarm_studio.js` |
| 16 | `renderer/js/components/nav.js` |  Hub view navigation controller (Stage, Wardrobe, Chat, Settings, Labs) | `apps/desktop/renderer/js/app.js` (8-view router) |
| 17 | `renderer/js/components/overlay_context_menu.js` | 17-item right-click overlay mascot menu + 15 single-key hotkeys (`F,G,E,C,W,K,J,Z,P,L,R,T,V,S,Del`) | `apps/desktop/renderer/js/shell_ui_wings.js` (`OverlayContextMenu`) |
| 18 | `renderer/js/components/settings.js` | Categorized Settings deck with Primary & Partner Size sliders (`1%–250%`), Live Scale & Lighting Preview, Pace, Gravity, Bounce, Friction, and Sky-Drop sliders | `apps/desktop/renderer/js/views/settings_cascade.js` |
| 19 | `renderer/js/components/speech_bubble.js` | 3-tier mascot-tracking speech bubble (`COMPACT_BADGE`, `SHORT_REPLY`, `STREAMING_BUBBLE`) with hover-pause and `✕` close | `apps/desktop/renderer/js/shell_ui_wings.js`, `overlay_runtime.js` |
| 20 | `renderer/js/components/stage.js` | Home Stage pedestal with greeting pools, tap-to-tickle hop/spin, `<`/`>` shell cycling, state preview selector, and Duo partner slot | `apps/desktop/renderer/js/overlay_runtime.js`, `wardrobe_store.js` |
| 21 | `renderer/js/components/talk_bar.js` | Compact `[Talk | Active | Bal | Chill | Mute]` pill + `440px` floating Whisper card (`@` & `/slash`, Screen Perception chip, Mic waveform, Send/Stop) | `apps/desktop/renderer/js/shell_ui_wings.js` (`OverlayTalkBar`) |
| 22 | `renderer/js/components/wardrobe.js` | Searchable category-tabbed Wardrobe grid with pastel cards, `24FPS` badges, Multi-Shell Swarm Fleet bar, and quick deploy | `apps/desktop/renderer/js/views/wardrobe_store.js` |
| 23 | `renderer/js/components/window_resizer.js` | Custom 8-edge (`n,s,e,w,ne,nw,se,sw`) frameless window resize handles enforcing `800×520` minimum bounds | `apps/desktop/renderer/js/window_resizer.js` |
| 24 | `renderer/js/data.js` | 48 desktop character definitions, aliases, `PASTEL_CARD_THEMES`, bespoke actions, and default quotes | `crates/ghostnshell-catalog/src/registry.rs`, `apps/desktop/platform_hal.js` |
| 25 | `renderer/js/items/item_spawner.js` | Collectible `Coin/Meat/Treat` sky-drops, star-bobbing idle glow, foraging dash acquisition, and contested `<48px` scuffles | `crates/ghostnshell-spatial/`, `crates/ghostnshell-swarm/`, `host_runtime.rs` |
| 26 | `renderer/js/lighting/companion_lighting.js` | Living Light rig: inverse-height dual umbra/penumbra shadow, screen-blended floor pool, `SquashSpring`, 17 `LightProfile`s, rising starlight motes | `crates/ghostnshell-anim/`, `apps/desktop/renderer/js/overlay_runtime.js` |
| 27 | `renderer/js/overlay_app.js` | Multi-shell overlay loop, pointer grab/fling, Gear 5 live morph (`L778–865`), quadrant-aware wing positioning (`calculateAttachedDockPosition`), `#dragCloseTarget` | `apps/desktop/renderer/js/overlay_runtime.js`, `shell_ui_wings.js` |
| 28 | `renderer/js/physics/behavior_archetypes.js` | Per-character locomotion weights, Harry/Draco 8 couple stages + 17 wand spells, Straw Hat crew synergy, and banter pools | `crates/ghostnshell-core/`, `crates/ghostnshell-swarm/` |
| 29 | `renderer/js/physics/shimeji_action_schema.js` | 60+ Shimeji-ee `ACTION_DEFINITIONS` (`Stand, Walk, Run, Dash, ClimbWall, ClimbCeiling, Jump, Fall, Bounce, ThrowIe`, etc.) | `crates/ghostnshell-core/`, `crates/ghostnshell-anim/` |
| 30 | `renderer/js/physics/shimeji_engine.js` | 60–120Hz kinematic integrator, wall/ceiling/taskbar-elevator collision, pointer pinch/resist/fling, and 24fps strip / `shime1..48` sequencer | `crates/ghostnshell-core/`, `crates/ghostnshell-ffi/src/host_runtime.rs` |
| 31 | `renderer/overlay.html` | Click-through desktop overlay DOM host (`#overlayStage`, `#dragCloseTarget`, floating wings, context menu) | `apps/desktop/renderer/overlay.html` |

- **Plus 7 Deterministic Visual QA Reference PNGs in `desktop_electron/`**: `snapshot_custom_dropdown_catppuccin.png`, `snapshot_dashboard_menu.png`, `snapshot_overlay_menu.png`, `test_snap.png`, `test_snap_1180.png`, `test_snap_800.png`, `test_snap_800_actual.png` (superseded in `GhostNShell 2.0/` by non-mocked `apps/desktop/smoke_test.js` + `tests/test_v1_full_parity_e2e.py`).

### 7.2 All 112 Android Kotlin Source Files (`app/src/main/java/com/example/`)

| # | `app/src/main/java/` Path | v1 Role & Verified Capabilities | `GhostNShell 2.0/` 1:1 Counterpart |
|---|---|---|---|
| 1 | `com/example/CrashHandler.kt` | Uncaught exception handler persisting stack trace for startup clipboard modal | `apps/android/.../ui/CrashDiagnosticStore.kt`, `LabStudioScreen.kt` |
| 2 | `com/example/MainActivity.kt` | Single-activity Compose host, overlay launch orchestration, theme & Room wiring | `apps/android/.../ui/MainActivity.kt` |
| 3 | `com/example/data/CompanionDao.kt` | Room SQLite DAO, entities (`ChatMessageEntity`, settings/telemetry), and repository | `crates/ghostnshell-persistence/`, `apps/android/.../engine/AndroidPersistence.kt` |
| 4 | `com/example/data/CompanionDatabase.kt` | Room SQLite DAO, entities (`ChatMessageEntity`, settings/telemetry), and repository | `crates/ghostnshell-persistence/`, `apps/android/.../engine/AndroidPersistence.kt` |
| 5 | `com/example/data/CompanionEntities.kt` | Room SQLite DAO, entities (`ChatMessageEntity`, settings/telemetry), and repository | `crates/ghostnshell-persistence/`, `apps/android/.../engine/AndroidPersistence.kt` |
| 6 | `com/example/data/CompanionRepository.kt` | Room SQLite DAO, entities (`ChatMessageEntity`, settings/telemetry), and repository | `crates/ghostnshell-persistence/`, `apps/android/.../engine/AndroidPersistence.kt` |
| 7 | `com/example/network/GeminiApiService.kt` | Multimodal Gemini REST/streaming client with vision Base64 attachments | `crates/ghostnshell-ai/`, `apps/android/.../engine/AiProviderHttpHelper.kt` |
| 8 | `com/example/tinyavatar/CustomServiceLifecycleOwner.kt` | `LifecycleOwner` + `SavedStateRegistryOwner` + `ViewModelStoreOwner` for overlay `ComposeView` windows | `apps/android/.../overlay/GhostOverlayService.kt` |
| 9 | `com/example/tinyavatar/FeatureEligibilityGovernor.kt` | Hardware/thermal/RAM/Battery-Saver governor gating 5 heavy optional features (`CONTINUOUS_VISION`, `CONTINUOUS_VOICE`, `LOCAL_OCR_ANALYSIS`, `AUTONOMOUS_TOOLS`, `STREAMING_SPEECH`) | `apps/android/.../ui/FeatureEligibilityGovernor.kt` |
| 10 | `com/example/tinyavatar/ImageAttachmentManager.kt` | Downscales picked gallery photos to `<=1024px` JPEG 75% Base64 + `120px` UI thumbnail | `apps/android/.../overlay/OverlayHelperActivities.kt`, `AndroidSensoryController.kt` |
| 11 | `com/example/tinyavatar/ImagePickerHelperActivity.kt` | Translucent `noHistory` `PickVisualMedia` helper activity for inline overlay photo attach | `apps/android/.../overlay/OverlayHelperActivities.kt` (`OverlayImagePickerActivity`) |
| 12 | `com/example/tinyavatar/ImageStorageManager.kt` | Auto-pruned `50`-file / `7`-day local attachment cache | `apps/android/.../sensory/AndroidSensoryController.kt` |
| 13 | `com/example/tinyavatar/InternalInsetsHelper.kt` | Reflection `OnComputeInternalInsetsListener` (`TOUCHABLE_INSETS_REGION`) carving exact mascot touch mask | `apps/android/.../overlay/GhostOverlayService.kt`, `ShellOverlayView.kt` |
| 14 | `com/example/tinyavatar/LocalScreenAnalyzer.kt` | Offline ML Kit OCR v2 + `20×20` luminance/saturation grid classifying 8 foreground app contexts | `apps/android/.../sensory/AndroidSensoryController.kt` |
| 15 | `com/example/tinyavatar/MultiShellCoordinator.kt` | Secondary Duo companion window, `setSecondaryScale(0.01f..2.50f)`, `<95dp` Playful Toss / High-Five / Banter / Harry-Draco duels | `crates/ghostnshell-swarm/`, `apps/android/.../engine/SwarmSimEngine.kt` |
| 16 | `com/example/tinyavatar/PerformanceMode.kt` | `ECO / BALANCED / TURBO / ULTRA` frame-rate, physics-Hz, and GPU boost definitions | `crates/ghostnshell-core/`, `apps/android/.../engine/AndroidHostRuntime.kt` |
| 17 | `com/example/tinyavatar/PermissionRequestActivity.kt` | Translucent runtime permission request bridge from background service | `apps/android/.../overlay/OverlayHelperActivities.kt` |
| 18 | `com/example/tinyavatar/ScreenCaptureEngine.kt` | `MediaProjection` `VirtualDisplay` + `ImageReader` RGBA frame capture | `apps/android/.../sensory/AndroidSensoryController.kt` |
| 19 | `com/example/tinyavatar/ScreenshotHelperActivity.kt` | Translucent `MediaProjection` consent + Android 14+ runtime `mediaProjection` FGS promotion | `apps/android/.../overlay/OverlayHelperActivities.kt` (`OverlayMediaProjectionActivity`) |
| 20 | `com/example/tinyavatar/SpeechSettingsModels.kt` | Cadence (`ACTIVE/BALANCED/CHILL/MUTE`) and speech bubble presentation models | `crates/ghostnshell-ui/`, `crates/ghostnshell-persistence/` |
| 21 | `com/example/tinyavatar/TinyAvatar.kt` | 6-window `TYPE_APPLICATION_OVERLAY` orchestrator, dynamic `FLAG_NOT_FOCUSABLE` IME toggle, 20s wing auto-hide, `<48dp` close target | `apps/android/.../overlay/GhostOverlayService.kt` |
| 22 | `com/example/tinyavatar/TinyAvatarActionCache.kt` | Decoded sprite frame LRU cache with memory-pressure eviction | `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 23 | `com/example/tinyavatar/TinyAvatarAnimationPipeline.kt` | `42ms` 24fps strip (`_strip_part1..3.png`) + classic Shimeji frame sequencer | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 24 | `com/example/tinyavatar/TinyAvatarBehaviorEngine.kt` | Autonomous state machine (walk, climb, ceiling, jump, sit, snooze, ambient quotes) | `crates/ghostnshell-core/`, `apps/android/.../engine/SwarmSimEngine.kt` |
| 25 | `com/example/tinyavatar/TinyAvatarConstants.kt` | Physics constants, default `90dp` avatar metrics, magnetic `48dp` dismiss radius, timers | `crates/ghostnshell-core/`, `apps/android/.../overlay/GhostOverlayService.kt` |
| 26 | `com/example/tinyavatar/TinyAvatarLocationStream.kt` | Live `(x, y, vx, vy, state)` state flow shared between mascot and satellite wings | `crates/ghostnshell-ffi/` (`DirectByteBuffer` 64B snapshots), `ShellOverlayView.kt` |
| 27 | `com/example/tinyavatar/TinyAvatarNotificationManager.kt` | Persistent foreground service notification with Android 14 FGS type switching | `apps/android/.../overlay/GhostOverlayService.kt` |
| 28 | `com/example/tinyavatar/TinyAvatarSpeechManager.kt` | Word-streamed companion speech queue, unread head-badge counter, and `MUTE` suppression | `crates/ghostnshell-ui/`, `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 29 | `com/example/tinyavatar/TinyAvatarTelemetry.kt` | 3,600-slot ring buffer tracking FPS, heap MB, OODA latency, and clipboard log export | `crates/ghostnshell-lab/`, `apps/android/.../ui/LabStudioScreen.kt` |
| 30 | `com/example/tinyavatar/TinyAvatarUiExtensions.kt` | Borderless `.liquidGlass` blur modifiers and `.debugBounds` telemetry wireframes | `apps/android/.../ui/GhostTheme.kt`, `ShellOverlayView.kt` |
| 31 | `com/example/tinyavatar/TinyAvatarVelocityTracker.kt` | Pointer fling velocity estimator for ballistic throws and wall/floor restitution | `crates/ghostnshell-ui/`, `apps/android/.../overlay/ShellOverlayView.kt` |
| 32 | `com/example/tinyavatar/TinyAvatarVisionManager.kt` | Two-tier OODA screen perception coordinator (local OCR digest -> cloud multimodal) | `crates/ghostnshell-ai/`, `apps/android/.../sensory/AndroidSensoryController.kt` |
| 33 | `com/example/tinyavatar/TinyAvatarWindowManager.kt` | Safe `WindowManager` add/update/remove wrapper clamping satellite wings to screen bounds | `apps/android/.../overlay/GhostOverlayService.kt` |
| 34 | `com/example/tinyavatar/VoiceCommandEngine.kt` | Continuous `SpeechRecognizer` parser for 16 locomotor/action voice commands + dictation | `apps/android/.../sensory/AndroidSensoryController.kt` |
| 35 | `com/example/tinyavatar/VoiceInputHelperActivity.kt` | Translucent `RecognizerIntent` voice prompt fallback activity | `apps/android/.../overlay/OverlayHelperActivities.kt` (`OverlayVoiceInputActivity`) |
| 36 | `com/example/ui/components/AntigravityFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Antigravity` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 37 | `com/example/ui/components/AntigravityTaFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `AntigravityTa` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 38 | `com/example/ui/components/AvatarSprite.kt` | Composable multi-format character sprite renderer (`3×8` 24fps strips, `1×N` strips, `6×6` atlas, `shime1..48`, procedural vector) | `apps/android/.../overlay/SpriteAssetRenderer.kt`, `VectorRigCanvas.kt` |
| 39 | `com/example/ui/components/BrookFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Brook` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 40 | `com/example/ui/components/ChopperFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Chopper` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 41 | `com/example/ui/components/CompanionActionRegistry.kt` | Per-shell action catalog (`idle, walk, run, jump, climb`, signature moves, couple stages) | `crates/ghostnshell-catalog/src/registry.rs`, `ShellCatalogData.kt` |
| 42 | `com/example/ui/components/CompanionShellRegistry.kt` | Canonical 50-shell metadata registry (names, categories, deploy counts, lighting profiles, aliases) | `crates/ghostnshell-catalog/src/registry.rs`, `ShellCatalogData.kt` |
| 43 | `com/example/ui/components/CompanionShells.kt` | Procedural Canvas/Vector shell renderers (`cosmic_singularity`, `custom_holo_core`, `knight`, `orbi_*`) | `crates/ghostnshell-anim/`, `apps/android/.../overlay/VectorRigCanvas.kt` |
| 44 | `com/example/ui/components/CyraFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Cyra` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 45 | `com/example/ui/components/DeveloperOverlayHUD.kt` | Floating top-right `{usedMemMb}MB` pill & expandable telemetry HUD with `COPY LOG` | `apps/android/.../overlay/OverlaySatelliteWings.kt`, `LabStudioScreen.kt` |
| 46 | `com/example/ui/components/DracoFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Draco` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 47 | `com/example/ui/components/FrankyFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Franky` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 48 | `com/example/ui/components/GojoFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Gojo` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 49 | `com/example/ui/components/HD2DBackgroundEngine.kt` | 13 procedural HD2D volumetric stage presets (nebulae, 4 light shafts, 15 dust motes) + `WallpaperManager` export | `apps/android/.../ui/HD2DStageCanvas.kt`, `StageObserverScreen.kt` |
| 50 | `com/example/ui/components/HarryFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Harry` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 51 | `com/example/ui/components/HinataFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Hinata` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 52 | `com/example/ui/components/IgnisFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Ignis` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 53 | `com/example/ui/components/JennieFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Jennie` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 54 | `com/example/ui/components/JinbeFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Jinbe` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 55 | `com/example/ui/components/KaoriFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Kaori` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 56 | `com/example/ui/components/KorraFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Korra` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 57 | `com/example/ui/components/LawFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Law` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 58 | `com/example/ui/components/LisaFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Lisa` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 59 | `com/example/ui/components/LuffyFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Luffy` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 60 | `com/example/ui/components/LuffyGear524FpsFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `LuffyGear524Fps` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 61 | `com/example/ui/components/MinimalActionButton.kt` | Borderless translucent pill action button with subtle spring press feedback | `apps/android/.../ui/GhostTheme.kt` |
| 62 | `com/example/ui/components/MinimalTutorialAnimatedSvg.kt` | 7-phase animated vector first-run onboarding walkthrough (`NUX`) | `apps/android/.../ui/OnboardingScreen.kt` |
| 63 | `com/example/ui/components/NamiFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Nami` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 64 | `com/example/ui/components/NezukoFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Nezuko` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 65 | `com/example/ui/components/PipFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Pip` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 66 | `com/example/ui/components/ReiAyanami24FpsFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `ReiAyanami24Fps` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 67 | `com/example/ui/components/RobinFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Robin` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 68 | `com/example/ui/components/GhostShellFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `GhostShell` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 69 | `com/example/ui/components/GhostShellGhostFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `GhostShellGhost` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 70 | `com/example/ui/components/AntigravityWitch24FpsFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `AntigravityWitch24Fps` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 71 | `com/example/ui/components/RozFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Roz` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 72 | `com/example/ui/components/SanjiFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Sanji` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 73 | `com/example/ui/components/SimpleScrollbar.kt` | Minimal auto-fading scroll indicator for Wardrobe, Chat, and Settings lists | `apps/android/.../ui/GhostTheme.kt` |
| 74 | `com/example/ui/components/SoraFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Sora` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 75 | `com/example/ui/components/SpriteAtlasCache.kt` | GPU-safe `<4096px` `BitmapRegionDecoder` / `3×8` `2048×256` strip segment loader & LRU cache | `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 76 | `com/example/ui/components/TerminalChatBubble.kt` | Borderless Liquid-Glass chat message card with inline Base64/URI image preview and `HH:mm` timestamp | `apps/android/.../ui/ChatHistoryScreen.kt` |
| 77 | `com/example/ui/components/UsoppFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Usopp` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 78 | `com/example/ui/components/VesperFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Vesper` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 79 | `com/example/ui/components/ViperFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `Viper` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 80 | `com/example/ui/components/ZeroTwoFrameMapper.kt` | Per-state sprite sheet / `3×8` 24fps strip / atlas frame coordinate mapper for `ZeroTwo` | `crates/ghostnshell-anim/`, `apps/android/.../overlay/SpriteAssetRenderer.kt` |
| 81 | `com/example/ui/components/icons/CompanionIcons.kt` | Custom vector `ImageVector` icon glyphs (zero raw Unicode emojis) | `apps/android/.../ui/GhostIcons.kt` |
| 82 | `com/example/ui/components/overlay/CompanionLighting.kt` | 17 character `LightProfile`s, inverse-height dual shadow math, `SquashSpring`, rising motes | `apps/android/.../overlay/ShellOverlayView.kt` |
| 83 | `com/example/ui/components/overlay/CompanionTheme.kt` | Overlay wing Liquid-Glass color tokens across light/dark/neon/pastel palettes | `apps/android/.../ui/LiquidGlassTheme.kt`, `OverlaySatelliteWings.kt` |
| 84 | `com/example/ui/components/overlay/MascotActionDockWing.kt` | Collapsed 4-icon vertical rail + expandable 2-column 9-tile Companion Controls wing | `apps/android/.../overlay/OverlaySatelliteWings.kt`, `OverlayTrayBuilder.kt` |
| 85 | `com/example/ui/components/overlay/MascotAvatarBox.kt` | Primary/secondary sprite canvas with scale (`0.01f..2.50f`), flip, squash-spring, and debug bounds | `apps/android/.../overlay/ShellOverlayView.kt`, `SpriteAssetRenderer.kt` |
| 86 | `com/example/ui/components/overlay/MascotDialogWing.kt` | Overhead/below satellite dialog container hosting `TALK`, `VISION`, `PERF`, or `SpeechBubble` | `apps/android/.../overlay/OverlaySatelliteWings.kt`, `OverlayInteractionPanels.kt` |
| 87 | `com/example/ui/components/overlay/MascotHeadBadge.kt` | Head-anchored unread message badge pill (`unreadCount > 0`) | `apps/android/.../overlay/ShellOverlayView.kt`, `OverlaySatelliteWings.kt` |
| 88 | `com/example/ui/components/overlay/MascotLightLayer.kt` | Composable/Canvas contact shadow, floor light pool, aura glow, and 4-point starlight motes | `apps/android/.../overlay/ShellOverlayView.kt` |
| 89 | `com/example/ui/components/overlay/MascotSnoozePill.kt` | Head-anchored `Zzz · Tap to wake` snooze indicator pill | `apps/android/.../overlay/ShellOverlayView.kt`, `OverlaySatelliteWings.kt` |
| 90 | `com/example/ui/components/overlay/OverlayActionsPanel.kt` | Quick emote/signature action trigger sheet in overlay | `apps/android/.../overlay/OverlayTrayBuilder.kt`, `OverlaySatelliteWings.kt` |
| 91 | `com/example/ui/components/overlay/OverlayCloseTarget.kt` | Bottom-center `160×160dp` magnetic (`<48dp`) red morphing `'X'` dismiss target with haptics | `apps/android/.../overlay/OverlaySatelliteWings.kt` (`OverlayCloseTargetView`) |
| 92 | `com/example/ui/components/overlay/OverlayFloatingPanel.kt` | Borderless `24.dp`-blurred elevated card container for satellite wings | `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 93 | `com/example/ui/components/overlay/OverlayGeometry.kt` | Quadrant-flip (`isTrayOnRight`) & viewport clamping geometry solver | `apps/android/.../overlay/GhostOverlayService.kt`, `OverlaySatelliteWings.kt` |
| 94 | `com/example/ui/components/overlay/OverlayIconButton.kt` | Circular glass icon button with `"Hover on Appear"` micro-label support | `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 95 | `com/example/ui/components/overlay/OverlayMenuPillButton.kt` | Compact status/toggle tile inside the 2-column expanded settings wing | `apps/android/.../overlay/OverlayTrayBuilder.kt` |
| 96 | `com/example/ui/components/overlay/OverlayPerformancePanel.kt` | In-overlay `15–120Hz` physics clock slider, `Eco/Balanced/Turbo/Ultra` chips, and `GPU Boost` toggle | `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 97 | `com/example/ui/components/overlay/OverlaySpeechBubble.kt` | Adaptive multi-line speech bubble with pointer beak, streaming text, and `✕` close | `apps/android/.../overlay/OverlaySatelliteWings.kt`, `OverlayInteractionPanels.kt` |
| 98 | `com/example/ui/components/overlay/OverlayStatusPanel.kt` | Live companion mood, archetype, coordinates, and active AI model status card | `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 99 | `com/example/ui/components/overlay/OverlayTalkPanel.kt` | `52dp` multimodal inline Talk pill (`24dp` photo chip, Attach, `ImeAction.Send` input, Mic, Send/Stop, `[Talk|Active|Bal|Chill|Mute]`) | `apps/android/.../overlay/OverlaySatelliteWings.kt`, `GhostOverlayService.kt` |
| 100 | `com/example/ui/components/overlay/OverlayVisionPanel.kt` | Live screen perception preview, `Capture Now`, and OODA cadence selector | `apps/android/.../overlay/OverlaySatelliteWings.kt` |
| 101 | `com/example/ui/components/overlay/ShellUiRenderer.kt` | Top-level coordinator binding Mascot, ActionDockWing, DialogWing, CloseTarget, and Telemetry windows | `apps/android/.../overlay/GhostOverlayService.kt`, `OverlaySatelliteWings.kt` |
| 102 | `com/example/ui/screens/DashboardScreen.kt` | 4-tab Hub (`HOME/WARDROBE/CHAT/LABS`), Pedestal Tap-to-Tickle, 50-shell Wardrobe + pastel cards + long-press lighting, Duo partner slot, 7-phase NUX | `apps/android/.../ui/StageObserverScreen.kt`, `WardrobeStoreScreen.kt` |
| 103 | `com/example/ui/screens/FeatureLabDemoPanel.kt` | Interactive physics, item sky-drop, duel/couple vignette, and voice/vision test triggers | `apps/android/.../ui/SwarmBehaviorScreen.kt`, `LabStudioScreen.kt` |
| 104 | `com/example/ui/screens/FullScreenGhostShellSettingsPage.kt` | Full-screen Settings deck: Primary & Partner Size sliders (`1%–250%`), Live Scale & Lighting Preview, 8 Themes, 13 HD2D stage presets + Wallpaper export | `apps/android/.../ui/SettingsCascadeScreen.kt` |
| 105 | `com/example/ui/screens/InlineActionTestPanel.kt` | Per-character bespoke action & `24fps` strip playback tester | `apps/android/.../ui/StageObserverScreen.kt`, `WardrobeStoreScreen.kt` |
| 106 | `com/example/ui/screens/InlineLabsPanel.kt` | Labs tab hosting FeatureEligibilityGovernor status, debug wireframes, OODA cadence, and experiments | `apps/android/.../ui/LabStudioScreen.kt` |
| 107 | `com/example/ui/screens/InlineMinimalChatPanel.kt` | Room-backed scrollable multi-turn `CHAT` tab with inline photos, `HH:mm` timestamps, Mic, Clear, and Send/Stop | `apps/android/.../ui/ChatHistoryScreen.kt` |
| 108 | `com/example/ui/screens/InlineTelemetryPanel.kt` | Real-time FPS/heap/ring-buffer diagnostics with `COPY LOG` and CrashHandler trace viewer | `apps/android/.../ui/LabStudioScreen.kt` |
| 109 | `com/example/ui/theme/Color.kt` | Liquid-Glass Compose typography, palettes, and borderless surface tokens | `apps/android/.../ui/GhostTheme.kt`, `LiquidGlassTheme.kt` (8 themes) |
| 110 | `com/example/ui/theme/Theme.kt` | Liquid-Glass Compose typography, palettes, and borderless surface tokens | `apps/android/.../ui/GhostTheme.kt`, `LiquidGlassTheme.kt` (8 themes) |
| 111 | `com/example/ui/theme/Type.kt` | Liquid-Glass Compose typography, palettes, and borderless surface tokens | `apps/android/.../ui/GhostTheme.kt`, `LiquidGlassTheme.kt` (8 themes) |
| 112 | `com/example/util/PermissionUtil.kt` | `SYSTEM_ALERT_WINDOW`, `RECORD_AUDIO`, and notification permission checks | `apps/android/.../overlay/OverlayHelperActivities.kt`, `MainActivity.kt` |

### 7.3 All 50 Canonical Companion Shells (`48` Asset Directories + `2` Procedural Vector Shells)

| # | Canonical ID | Category | Supported v1 / Shimeji Aliases | Sprite / Rig Pipeline | Signature Action / Special Parity |
|---|---|---|---|---|---|
| 1 | `antigravity` | Mascots & Cyber | `antigravity_shimeji` | Multi-pose + Quantum float | Quantum Assist |
| 2 | `antigravity_ta_24fps` | Mascots & Cyber | `antigravity_ta_24fps_shimeji` | 34×24fps `1×24` & `3×8` strips (System 68) | Cyberpunk 77 Smear Slash |
| 3 | `aria` | Anime Legends | `toko_shimeji`, `aria_shimeji` | Shimeji 48-frame + strips | Starlight Twirl |
| 4 | `brook` | Straw Hat Pirates | `brook_shimeji` | Shimeji + `1×N` strips | Soul Solid Violin (`45°` Lean) |
| 5 | `caitlyn` | Mascots & Cyber | `caitlyn_shimeji` | Chibi Arcane strips | Hextech Rifle Overwatch |
| 6 | `chopper` | Straw Hat Pirates | `chopper_shimeji` | 36-frame + `1×N` strips | Cotton Candy Guard Point |
| 7 | `cyra` | Mascots & Cyber | `cyra_shimeji` | 36-frame + `1×N` strips | Neon Cyber Blade |
| 8 | `draco` | Anime Legends | `draco_shimeji`, `draco_female`, `slytherin_heiress` | Solo + Harry Duo strips (System 57) | Serpensortia Duel |
| 9 | `draco_24fps` | Anime Legends | `draco_24fps_shimeji` | 46×24fps solo & 8 couple stages (System 66) | 24fps Patronus / Couple Waltz |
| 10 | `ekko` | Mascots & Cyber | `ekko_shimeji` | Chibi Arcane strips (System 112) | Z-Drive Rewind Dash |
| 11 | `franky` | Straw Hat Pirates | `franky_shimeji` | Shimeji + `1×N` strips | SUPER! Radical Beam |
| 12 | `gojo` | Anime Legends | `gojo_shimeji` | 36-frame + `1×N` strips | Hollow Purple / Infinity Float |
| 13 | `harry` | Anime Legends | `harry_shimeji` | Solo + 17 spells + 8 Draco couple stages | Expecto Patronum Duel |
| 14 | `hinata` | Anime Legends | `hinata_shimeji` | The Last Era multi-pose strips | Twin Lion Fists |
| 15 | `hot_ta` | Mascots & Cyber | `hot_ta_shimeji` | Vector-synthesized strips (System 111) | Code Review Laser Pointer |
| 16 | `ignis` | Mascots & Cyber | `ignis_shimeji` | Solar Ember strips (System 56) | Solar Flare Nova |
| 17 | `jennie` | Chibi & Idol | `jennie_shimeji` | 36-frame + `walk/run_strip.png` | Idol Stage Wink |
| 18 | `jinbe` | Straw Hat Pirates | `jinbe_shimeji` | Shimeji + `1×N` strips | Fish-Man Karate Brick Fist |
| 19 | `jinx` | Mascots & Cyber | `jinx_shimeji` | Chibi Arcane + `walk/run_strip.png` | Fishbones Super Mega Rocket |
| 20 | `kaori` | Anime Legends | `kaori_shimeji` | 14 solo vignettes + strips (System 62) | Ember Koi Lantern Dance |
| 21 | `knight` | Anime Legends | `knight_shimeji`, `retro_knight` | 2x-supersampled 24fps vector strips (System 67) | Aegis Shield Bash |
| 22 | `korra` | Anime Legends | `korra_shimeji` | 30×24fps Avatar State strips (System 63) | Four-Element Avatar Bending |
| 23 | `law` | Anime Legends | `law_shimeji` | Multi-pose + hypersonic dash strips | ROOM · Shambles |
| 24 | `lisa` | Chibi & Idol | `lisa_shimeji` | 36-frame + `walk/run_strip.png` | Lalisa Spotlight Dance |
| 25 | `luffy` | Straw Hat Pirates | `luffy_shimeji` | Classic Shimeji + Gum-Gum balloon fall | Gum-Gum Meat Feast |
| 26 | `luffy_24fps` | Straw Hat Pirates | `luffy_24fps_shimeji` | 29×24fps `1×24` & `3×8` strips (System 69) | Live `gear_5_transform` -> `luffy_gear5_24fps` |
| 27 | `luffy_gear5_24fps` | Straw Hat Pirates | `luffy_gear5_24fps_shimeji`, `luffy_gear5`, `sun_god_nika` | 29×24fps `1×24` & `3×8` strips (System 69) | Bajrang Dawn Punch + Revert `gear_5_transform` |
| 28 | `mel` | Mascots & Cyber | `mel_shimeji` | Chibi Arcane golden strips | Golden Sovereign Shield |
| 29 | `menhera` | Chibi & Idol | `menhera_shimeji` | `6×6` 36-frame packed atlas | Pocky Heart Cheer |
| 30 | `nami` | Straw Hat Pirates | `nami_shimeji` | Shimeji + `1×N` strips | Clima-Tact Zeus Tempo |
| 31 | `nezuko` | Anime Legends | `nezuko_shimeji` | Chibi bamboo-muzzle run/box strips | Box Shrink & Blood Demon Spark |
| 32 | `orbi_navy` | Mascots & Cyber | `orbi_navy_shimeji` | Dual-platform orb rig + strips | Deep-Space Pulse |
| 33 | `orbi_pink` | Mascots & Cyber | `orbi_pink_shimeji` | Dual-platform orb rig + strips | Sakura Halo Bounce |
| 34 | `pip` | Mascots & Cyber | `pip_shimeji` | Unit P-109 36-frame + strips | Antenna Heart Beep |
| 35 | `rei_ayanami_24fps` | Anime Legends | `rei_ayanami_24fps_shimeji`, `rei_ayanami`, `rei` | 29×24fps Evangelion `1×24` & `3×8` strips (System 70) | Entry Plug Boarding & AT-Field |
| 36 | `robin` | Straw Hat Pirates | `robin_shimeji` | Arcane-style 2.0 multi-pose strips | Mil Fleur Gigantesco Mano |
| 37 | `ghostshell` | Mascots & Cyber | `ghostshell_shimeji` | 24fps Sovereign Mech strips | Thermoptic Stealth |
| 38 | `ghostshell_ghost` | Mascots & Cyber | `ghostshell_ghost_shimeji` | 24fps Spirit Pilot strips | Spirit Dive |
| 39 | `antigravity_witch_24fps` | Mascots & Cyber | `antigravity_witch_24fps_shimeji` | 24fps Arcane Witch strips | Arcane Spell |
| 40 | `roz` | Mascots & Cyber | `roz_shimeji` | Wild Robot 36-frame + strips | Forest Butterfly Perch |
| 41 | `sanji` | Straw Hat Pirates | `sanji_shimeji` | Shimeji + `1×N` strips | Diable Jambe Flambage Shot |
| 42 | `sora` | Anime Legends | `sora_shimeji` | 36-frame + calibrated walk strips | Skyblade Gale Slash |
| 43 | `usopp` | Straw Hat Pirates | `usopp_shimeji` | Shimeji + `1×N` strips | Kabuto Firebird Star |
| 44 | `vesper` | Mascots & Cyber | `vesper_shimeji` | Astral Starlight strips (System 53/55) | Astral Constellation Cast |
| 45 | `vi` | Mascots & Cyber | `vi_shimeji` | Chibi Arcane Atlas-gauntlet strips | Atlas Gauntlet Vault Breaker |
| 46 | `viper` | Mascots & Cyber | `viper_shimeji` | 36-frame + calibrated walk strips | Venom Fang Dash |
| 47 | `zerotwo` | Anime Legends | `zerotwo_shimeji` | 36-frame Darling atlas + strips | Honey Lollipop Spin |
| 48 | `zoro` | Straw Hat Pirates | `zoro_shimeji` | Full-body Santoryu multi-pose strips | Three-Sword Onigiri |
| 49 | `cosmic_singularity` | Procedural Vector | `cosmic_singularity_shimeji` | Parametric `VectorRig` (`rig.json` accretion halo) | Event Horizon Pulse |
| 50 | `custom_holo_core` | Procedural Vector | `custom_holo_core_shimeji` | Parametric `VectorRig` + 4-Step Studio Slicer | Holographic Prism Spin |

### 7.4 Complete Root `dataflow.md` Section-by-Section Index (`9,184` Lines, `152` H2 Headings, Sections `1–150` / Systems `1–70`)

| Line | Root `dataflow.md` Heading | `GhostNShell 2.0/` Architectural Mapping |
|---|---|---|
| `L3` | `1. System Vision & Metaphor` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L11` | `2. End-to-End System Dataflow` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L60` | `3. High-Performance Rendering Pipeline Decomposition` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L82` | `4. Key Architectural Optimizations in the Rendering Pipeline` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L102` | `5. UI/UX Design System Compliance` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L231` | `6. Adaptive Performance Modes & Dynamic Resource Allocation` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L279` | `6. Cognitive Chatpace & Dialogue Presentation Dataflow` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L319` | `7. Spatial Insets & Geometry Synchronization Invariants` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L345` | `8. Elevated Minimal UI Architecture & Settings Deck` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L392` | `9. Performance Eligibility Governor & Dynamic Feature Throttling Architecture` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L432` | `10. Voice Command & Mascot Locomotor Pipeline` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L504` | `11. Decoupled Multi-Window Overlay Architecture (Zero Root UI Box Jitter)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L542` | `12. Continuous Voice Session & Action Execution Dataflow` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L582` | `13. Two-Tier Intelligent Screen Vision Pipeline & Multimodal Comprehension` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L646` | `14. Brand Architecture: Symmetrical Pixel Art Logo & Launcher Asset Pipeline` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L684` | `15. Minimal Shell Icon Tray & Satellite Window Stability Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L735` | `16. Two-Tier Contextual Vision & Multimodal Perception Architecture` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L796` | `17. Settings Page Layout Architecture: Symmetry, Borderless Paper Elevation & Precision Buffers` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L833` | `18. Labs UI Architecture: Bounded 2×2 Cadence Grid, Zero-Border Paper Surfaces & Safe Bottom Insets` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L857` | `19. Architecture Audit & System Optimization Implementations` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L890` | `20. Companion Shell Architecture & Kurumi Nanase (Menhera-chan) Integration` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L980` | `21. AI Sprite Animation Pipeline & Quality Arbiter System` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1114` | `22. Roronoa Zoro Full-Body Companion Shell Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1148` | `23. Nico Robin Arcane Fortiche Companion Shell Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1181` | `24. Dynamic Companion Animation State Preview & Pacing Engine` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1231` | `25. Universal Companion Placeholder Alignment & Toko Purge` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1248` | `26. Decoupled Multi-Grid Geometry & State-to-Cell Frame Mapping Protocol (`LuffyFrameMapper`)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1299` | `27. Multi-Shell Coordination, Inter-Shell Play & Hardened Voice Pipeline` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L1349` | `28. Zero Two (Darling in the Franxx) Character Architecture & 36-Frame Atlas` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1402` | `29. Dual Custom Shells Architecture: Antigravity (AI Assistant) & Satoru Gojo (Jujutsu Kaisen)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1484` | `30. Roz (Arcane / Wild Robot), Jennie (BLACKPINK), and Lalisa (Lisa) 36-Frame Shimeji Parity` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1551` | `31. Pip (Unit P-109) - Endearing Pocket Robot Companion & Nano Banana 2 Pipeline` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1630` | `32. Tony Tony Chopper - Cotton Candy Reindeer Doctor & Nano Banana 2 Pipeline` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1697` | `33. Companion Locomotion Transition & Pure Side-Stride Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1722` | `34. Duo Companion System & Twin Slot Control Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1766` | `35. Voice Command Multi-Shell Dispatch, Pure Lateral Locomotion & Ambient Speech Cycles` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L1823` | `36. Dynamic Companion Pedestal Departure & Reappearance Lifecycle` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L1894` | `37. Multi-Shell Drag Decoupling, Close Target Precision, and Head Badge Presentation Synchronization` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L1932` | `38. Sora, Cyra & Viper Companion Architecture & Walk Cycle Calibration` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2000` | `39. Multi-Stage Chroma-Key Pipeline (Full-Body & Portrait)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2055` | `40. Sovereign Shell Integration (`ghostshell` & `ghostshell_ghost`)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2103` | `41. Decoupled Pedestal Z-Order Architecture & Full-Body Sprite Restoration` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2165` | `42. Deployed Empty Pedestal Clean-Up & Gemini Veo Live-Action Video Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2222` | `43. Character Animation Creation Pipeline (Nano Banana 2) & Straw Hat Pirates Crew Integration` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2290` | `44. Hinata Hyūga (22yo / The Last Era) Council-Voted Animation Pipeline & Companion Integration` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2370` | `45. Unified Character Library Architecture (`tools/sprite_pipeline/characters`)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2411` | `46. Connected-Component Sprite Extraction & Zero-Bleed Animation Engine` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2491` | `47. Complete GhostShell Character Roster Generation, Straw Hat Bleed Remediation & Nico Robin 2.0 Redesign` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2548` | `48. Companion Animation Quality Status & Remediation Backlog (TODOs)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2602` | `49. Android Architectural Refactor, Multi-Model Council OODA, and Liquid Paper Design System` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L2682` | `49. Android Architectural Refactor, Multi-Model Council OODA, and Liquid Paper Design System` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L2775` | `50. GhostShell Windows Desktop Architecture & Dual-Platform Dataflow` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L2891` | `51. GhostShell Desktop Dashboard Architecture & Shortcut Launcher Pipeline` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L2996` | `52. Single-Instance IPC, Bilateral Overlay Synchronization & Asynchronous AI Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L3059` | `53. GhostShell Desktop Multi-Shell Swarm Coordinator & Quad-Tab Execution Pipeline` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L3172` | `54. Desktop Floating Elements UI & Pipeline Parity Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L3206` | `55. Complete Android UI & Animation Pipeline Parity Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L3275` | `56. Electron Desktop & Multi-Companion Swarm Parity Architecture` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L3427` | `57. Cumulative Project Token Accounting & Reporting Engine` | Workspace `AGENTS.md` / `tools/token_counter.py` invariant |
| `L3467` | `58. Shimeji-ee XML Action & Autonomous Behavior Pipeline (Electron & Android Parity)` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L3569` | `59. Dynamic Attached Floating UI Architecture & Drag Kinematics (Electron & Android Parity)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L3649` | `60. Companion Scale Factor Architecture & Micro-Scale Kinematics (1% to 250%)` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L3730` | `61. Companion Tap-to-Toggle Floating Satellite UI Architecture (Disappear / Reappear 1:1 Android Parity)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L3783` | `62. Real-Time Companion Scale Architecture & Multi-Surface Synchronization (System 17)` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L3828` | `63. Dual Shell Asset Isolation & Zero-Morph Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L3858` | `64. Horizontal Action Dock Tray, Kinematic Deceleration & Full Android Settings Parity` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L3911` | `65. Behavior Archetypes, Swarm Desynchronization & Anti-Crowding Engine` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L3977` | `66. Multi-Character Interactions, Zen Sanctuary Mode, Liquid-Glass Custom Menus & Themes` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L4024` | `67. Floating Shell UI Progressive Reveal & Multi-Shell Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4137` | `68. Advanced Floating Shell UI Progressive Reveal, Dual-Pinched Collision Avoidance & Mood Telemetry` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4190` | `69. Floating UI Deep Robustness, Lifecycle Harmonization & Edge-Case Protection` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4232` | `70. Vertical Minimal 4-Option Action Dock, Expander & Mutual Exclusivity Arbitration (System 26)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4343` | `71. Action Dock 3-Option Settings Toggle Rail, Rich Filled Controls Panel & Dual Chat Display Modes` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L4401` | `72. Desktop App Header Ergonomics & Window Controls Placement (System 27)` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L4447` | `73. Character-Specific Falling Animation Dynamics (Luffy Balloon Float - System 28)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L4514` | `74. Section 74: Chill Setting, Kinematic Speed Control & Anti-Jitter Lateral Deadband Architecture (System 29)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L4567` | `75. Section 75: Drag-to-Close Target, Speech Bubble Close Button, Theme Glow Removal & True AI Mode Engine (System 30)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4641` | `76. Section 76: Modern Shell UI Chat Input Bar Architecture (Gemini 3.8 Flash Interface) (System 31)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4722` | `77. Section 77: Elevated True AI Mode Architecture (Multi-Region Saliency, Adaptive Cadence & Swarm Orchestration) (System 32)` | `crates/ghostnshell-ai/`, `multimodal_ooda.js`, `AndroidSensoryController.kt`, `FeatureEligibilityGovernor.kt` |
| `L4864` | `78. Companion Behaviour Modes & Snooze Auto-Dismiss Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L4923` | `79. Borderless Liquid-Glass Dropdowns & Universal Minimal Scrollbars Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L4961` | `80. Windows Taskbar Interaction & Auto-Hide Screen Landing/Raising Architecture` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L5047` | `81. Desktop Companion Picker & Wardrobe Asset Transparency Parity (Satoru Gojo)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5068` | `82. Desktop Shell UI Chat Messages Close Button & Luffy Falling Balloon Animation (System 34)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5106` | `83. Desktop App Window Resizing, Responsive Layout & Bounds Persistence (System 35)` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L5187` | `84. Desktop Companion Direction Change Instant Flip (Zero Transition Animation)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5209` | `85. Desktop Companion Falling Animation Parity: Antigravity (Quantum) & Non-Luffy Airborne Kinematics` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5252` | `86. Desktop App Header Ergonomics: Rigid Top-Right Control Ordering & Flex-Shrink Pinning` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L5298` | `87. Root Desktop Launch Architecture & Unified `launch.bat` Launcher` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L5314` | `88. Unified Button Tray Dismissal, Elevated Hover Card Stacking & 3-Tier Spacious Talk Bar Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5403` | `89. Companion Animation Asset Architecture & Comprehensive Multi-Character Audit (344 Actions across 26 Companions)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5466` | `90. Companion Animation Audit Verification & Kinetic Engine Hardening` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5504` | `91. Snooze & Sleep "Zzz" Bubble Auto-Dismissal & Tray Tap Dismissal Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5559` | `92. Chat Notification Bubble & Speech Bubble Hover Card Modal Suppression Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5622` | `93. Minimal Single-Row Liquid-Glass Hover Card Pill & Progressive Disclosure Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5661` | `94. System-Wide Multi-Frame Locomotion Gait Synthesis & Animation Audit Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5726` | `95. Seamless In-Between Passing Frame Synthesis & Unified Sequence Scaling Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L5755` | `96. Streamlined Minimal Icon-First Vertical Action Dock & Row Reduction Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5797` | `97. Snooze & Sleep "Zzz" Auto-Dismissal & Hover Card Collision Suppression Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5889` | `98. Chat Notification Bubble & Snooze "Zzz" Bubble Mutual Exclusivity Architecture` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L5992` | `99. Desktop Shell Deployment Sky Drop & Luffy Balloon-to-Fall Descent Kinematics` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6042` | `100. Mascot Status on Hover Mutual Exclusivity Architecture (System 45)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6134` | `101. Action Dock Deployment Hidden State & 3-Button Tray Shell Tap Architecture (System 46)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L6186` | `102. Left-Justified Chat Messages & Elevated Speech Bubble Architecture (System 47)` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L6250` | `103. Two New Companions (Law & Nezuko) & Multi-Turn Animation Creation Pipeline` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6351` | `104. True Multi-Pose Biomechanical Synthesizer & Zero-Clipping Headroom Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6403` | `105. Strict Left-Facing Parity, Bipedal Alternating Stride Synthesizer & Comprehensive 25-Character Locomotion Audit` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6439` | `106. Kinematic Refinement & Authentic Sprite Purity: Law Stoic Idle, Hypersonic Dash & Pristine Nezuko Run` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6474` | `107. Arcane Animation Pipeline & Dual Companion Architecture: Councilor Mel Medarda & Sheriff Caitlyn Kiramman` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6539` | `108. Chibi Arcane Animation Pipeline: Jinx & Vi` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6582` | `109. Locomotion Animation Pipeline Enhancement & Chibi Arcane Companions: Councilor Mel Medarda & Sheriff Caitlyn Kiramman` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6688` | `110. Orbi Companion Architecture & Dual-Platform Pipeline: Orbi Pink & Orbi Navy` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6781` | `111. World-Class Vector Rig Character & Animation Pipeline: Chibi Hot TA (Code Mentor)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6863` | `112. Chibi Arcane Sprite Creation Pipeline: Ekko (The Boy Who Shattered Time)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L6920` | `113. Ekko Kinematic Perfection & Chibi Jinx Procedural Vector Rig Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7017` | `114. Chibi Jinx Shimeji Chroma-Key Sprite Pipeline (1:1 Ekko Architecture Parity)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7059` | `115. Precision Kinematic Leg-Switching Stride Engine for Locomotion (Walk Cycles)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7101` | `116. Full Bipedal Leg Alternation Mandate & Frame Creation Directives` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7130` | `117. Complete Holistic Frame Architecture & Elimination of Lower-Half Slicing` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7163` | `118. Sequential Chained Delta Generation & Seamless Non-Bouncing Locomotion Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7213` | `119. Mathematical Leg-Swap Verification & Forensic Stride Inversion Protocol` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7245` | `120. Arcane Walk Frame 0 vs Frame 2 True Bipedal Leg Alternation Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7290` | `121. Creation Pipeline Automated Left Foot / Right Foot Alternation Verification Architecture` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7365` | `122. Global Character Walk Animation Alternation Gate Audit & Gait Defect Analysis` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7423` | `123. Multi-Character True Bipedal Locomotion Engine & Master Walk Cycle Calibration (21/21 Fixed to EXCELLENT)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7463` | `124. Pristine Biomechanical Walk Cycle Synthesis & Gait Alternation Engine` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7548` | `125. Alternative Single Horizontal Row Frame Sheet Pipeline (1xN Strip Architecture & Base Idle Identity Anchor)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7665` | `126. System 49: Desktop Shell Selection Non-Deployment & Clean Author Badge Pill` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7695` | `127. Strip Locomotion Pipeline: Walk & Run for Lisa, Jennie, Jinx` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7776` | `128. System 51: Pedestal Synchronization & Universal Chat Notification Bubble Mode Enforcement` | `crates/ghostnshell-ui/`, `shell_ui_wings.js`, `chat_terminal.js`, `OverlaySatelliteWings.kt`, `ChatHistoryScreen.kt` |
| `L7839` | `129. System 52: Mute (Silent) Mode Enforcement & Total Notification Bubble Suppression` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L7901` | `130. Deployment Sky-Drop Completion, Luffy Visibility, Strip Locomotion Playback & Real-Time Physics Settings (System 52)` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L7936` | `131. System 53: Vesper (Astral Starlight Sorceress) Creation via Shimeji Sprite Creation Pipeline & Pipeline Overhaul` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L7992` | `132. Desktop Electron Liquid-Glass Background Blur, 5-Theme Wardrobe Parity, IPC Robustness & Overlay Performance` | `apps/desktop/main.js`, `platform_hal.js` (`Win32TaskbarTracker`), `window_resizer.js` |
| `L8022` | `133. System 54: Living Light — Floor Contact Shadow, Squash/Stretch & Signature Aura` | `SettingsCascade::per_shell_lighting_overrides`, `overlay_runtime.js`, `ShellOverlayView.kt` |
| `L8079` | `134. System 55: Vesper Character Integration & Cross-Platform Deployment` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L8120` | `135. System 56: Ignis (Solar Ember Spirit) Sprite Pipeline Synthesis & Cross-Platform Deployment` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L8161` | `136. System 57: Female Draco Malfoy & Harry Potter Sprite Pipeline Synthesis & Cross-Platform Deployment` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L8229` | `137. System 58: Toggleable Living Light & Contact Shadows Setting` | `SettingsCascade::per_shell_lighting_overrides`, `overlay_runtime.js`, `ShellOverlayView.kt` |
| `L8279` | `138. System 59: Categorized Settings UI & Swarm Fleet Manager` | `crates/ghostnshell-persistence/src/settings_cascade.rs`, `settings_cascade.js`, `SettingsCascadeScreen.kt` |
| `L8397` | `139. System 60: Autonomous AI Behaviors, Wall Climb & Jump-Off into Balloon Kinematics, and Harry & Draco Malfoy Co-Triggering` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L8588` | `140. System 61: Interactive Desktop Item Spawner, Competitive Swarm Scuffles & Persistent Stats (Milestone 3 / R3)` | `crates/ghostnshell-spatial/`, `crates/ghostnshell-swarm/`, `engine.spawn_item` / `swarm.drop_item` |
| `L8681` | `141. System 62: Kaori (Ember Koi Mystic) Shimeji Sprite Pipeline Synthesis & Cross-Platform Deployment` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L8751` | `142. System 63: Avatar Korra 24-Frame Shimeji Sprite Pipeline Synthesis & Cross-Platform Deployment` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L8810` | `143. Promo Video Pipeline: "This video won't behave" (Deterministic HTML Stage → MP4)` | `crates/ghostnshell-{core,anim,catalog,swarm}/`, `pipelines/ghostnshell_pipeline/`, Desktop & Android 1:1 Hosts |
| `L8845` | `144. Desktop Vertical-Scroll Settings & Labs Architecture, Prominent Lighting Sync & Minimal Star-Bobbing Collectibles (System 64)` | `SettingsCascade::per_shell_lighting_overrides`, `overlay_runtime.js`, `ShellOverlayView.kt` |
| `L8902` | `145. Unified Shell & Item Lighting Settings + Per-Shell Right-Click Overrides (System 65 — Desktop & Android 1:1 Parity)` | `SettingsCascade::per_shell_lighting_overrides`, `overlay_runtime.js`, `ShellOverlayView.kt` |
| `L8951` | `146. Female Draco Malfoy 24fps (`draco_24fps_shimeji` / `draco_24fps`) — 46-Action @ 24.00 FPS Suite & Harry Potter Duo Synergy (System 66)` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L9009` | `147. Vector Knight (`knight_shimeji` / `retro_knight`) — 2x-Supersampled 24.00 FPS Procedural Vector Suite & 1:1 Cross-Platform Parity (System 67)` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L9039` | `148. Antigravity Cyber TA 24fps (`antigravity_ta_24fps_shimeji` / `antigravity_ta_24fps`) — 34-Action Cyberpunk 77 Smear-Frame Suite, `3×8` + `1×24` Strip Pipeline & Deterministic QA Frame Viewer (System 68)` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L9112` | `149. System 69: 24.00 FPS Sequential Strip Straw Hat Luffy (`luffy_24fps_shimeji`) & Sun God Nika Gear 5 (`luffy_gear5_24fps_shimeji`) with Live Runtime Metamorphosis` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
| `L9159` | `150. System 70: Luffy/Gear 5 Right-Edge Unclipping & Flat-Wall Validator Guard, Wardrobe/Chat 24fps Discoverability, and Chibi Rei Ayanami 24fps (`rei_ayanami_24fps_shimeji`) Evangelion Pipeline` | `crates/ghostnshell-catalog/`, `crates/ghostnshell-anim/`, `host_runtime.rs` (`transform_gear5`), `SpriteAssetRenderer.kt` |
