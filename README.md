<div align="center">

<img src="apps/android/runtime/app/src/main/res/drawable/ic_ghostshell_logo.png" width="96" alt="GhostShell logo" />

# GhostShell

**Physics-driven desktop & mobile AI companions ("shimeji") with Living Light, swarms, snacks, scuffles, and an embodied MCP brain.**

**Windows · macOS · Android · iOS coming soon**

[Install and compile](docs/install-companions.md) · [Give your agent a companion](docs/install-companions.md#give-your-coding-agent-its-own-shell) · [Download the apps](https://github.com/Set0ri/GhostShell-OSS/releases/latest)

[Product scope](docs/companion-clients.md) · [How companions move](docs/physical-behavior.md) · [Shared runtime plan](docs/shared-runtime-plan.md) · [Build the iOS preview](apps/ios/README.md)

**[Browse all 81 shells](docs/shells.md) · [Get 68 more shells in ShellDex](https://github.com/Set0ri/Shelldex#readme)**

<a href="docs/shells.md"><img src="https://raw.githubusercontent.com/Set0ri/Shelldex/e95fd9ca577a4be1be1949afe827f73fda393967/shelldex.png" width="880" alt="Illustrated ShellDex with 13 included shells, 22 HD editions and 46 classic packs"></a>

[Built in](docs/shells.md#built-in) · [HD packs](docs/shells.md#hd-packs) · [Classic packs](docs/shells.md#classic-packs)

<details>
<summary>Original poster and live swarm</summary>

<br />

<img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/ghostshell_promo_poster.png" width="760" alt="GhostShell promotional poster" />

<br />

<img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_multi_shell_squad.gif" width="760" alt="GhostShell multi-shell squad foraging live animation" />

</details>

</div>

---

## Paste into a local coding agent

> Set up GhostShell from https://github.com/Set0ri/GhostShell-OSS in a new folder or my existing checkout. Keep my edits. Use Node 22 or 24 LTS and run `node scripts/setup-agent.cjs` in the repo root. Merge the printed ghostshell stdio entry into this client's local MCP configuration, preserving other servers. Reload tools if supported. Call shell_list, deploy ghostshell, play cheer and say hello. Verify with shell_status. Use your own model and leave my other shells alone. No keys or screen access. If you run remotely or need a restart, give me the exact local step.

A local graphical desktop is required for the agent window. See [setup and removal](docs/install-companions.md) for manual configuration, mobile builds and provider options.

| Platform | Getting started |
| --- | --- |
| macOS and Windows | Install Node.js with npm and [Rust](https://rustup.rs). Run `rustup target add wasm32-unknown-unknown` once, then run `npm ci --prefix apps/desktop` and `npm start --prefix apps/desktop`. |
| Android | [Install the Compose client](apps/android/runtime/ANDROID.md) with its native runtime. |
| iPhone and iPad | **Coming soon.** [Build the iOS preview yourself](apps/ios/README.md) on a Mac. |

---

## Install and run

The 13 built-in shells work offline after setup. Downloads and remote AI features need a network connection. You can use the companions without an API key.

### Option A: 1-Click Launch on Windows (Recommended)

1. Clone the repository:
   ```powershell
   git clone --depth 1 https://github.com/Set0ri/GhostShell-OSS.git
   cd GhostShell-OSS
   ```
   > **ShellDex** has [68 optional packs](https://github.com/Set0ri/Shelldex). Install individual downloads in the desktop store.
2. **Double-click [`Start-GhostShell.bat`](Start-GhostShell.bat)** in Windows Explorer (or run it from PowerShell / Command Prompt):
   ```powershell
   .\Start-GhostShell.bat                # Interactive menu
   .\Start-GhostShell.bat -Mode desktop  # Install dependencies, build the runtime and launch GhostShell
   .\Start-GhostShell.bat -Mode rig      # Launches the Interactive 2.0 Shell UI Rig (Desktop + Mobile Portrait/IME preview)
   .\Start-GhostShell.bat -Mode doctor   # Verifies your local Node, Rust, Python & Android ADB setup
   ```
   > Source builds require Node.js, npm and Rust with the platform linker. Install the motion target once with `rustup target add wasm32-unknown-unknown`. The portable app includes the runtime.

### Option B: 1-Command Install to Your Android Phone or Emulator

Plug in an Android phone with **USB Debugging** enabled (or open an Android Studio Emulator) and run:

```powershell
# Using the Windows launcher:
.\Start-GhostShell.bat -Mode android      # Install on a connected Android device

# Or using the cross-platform developer CLI:
python scripts/dev.py android --action install
```

Once opened on Android, tap **Deploy** (and grant the one-time *Display over other apps* permission) so your companions walk and climb directly over any mobile app!

### Option C: Unified Cross-Platform Developer CLI (`scripts/dev.py`)

[`scripts/dev.py`](scripts/dev.py) provides a single typed CLI for setup, diagnostics, running apps, testing, and regenerating screenshots:

```bash
python scripts/dev.py doctor                      # Check Node, Electron, Cargo, Python & Android toolchains
python scripts/dev.py install --with-rust         # Install desktop dependencies and build the runtime
python scripts/dev.py run                         # Launch GhostShell Desktop
python scripts/dev.py run --target rig            # Launch Standalone 2.0 Shell UI Rig Workbench
python scripts/dev.py serve --port 4173           # Launch Progressive Live Component Workbench (http://127.0.0.1:4173/?workbench=1)
python scripts/dev.py check                       # Run strict OSS hygiene, Zero-Border lint & Cargo checks
python scripts/dev.py test --scope all            # Run Rust + desktop and compatibility tests + Rig + Python UAP/v2 + Visual tests
python scripts/dev.py screenshots --update        # Re-capture Retina WebP & GIF gallery from live apps
```

### Create a shell

Open **Shell Atelier** from the desktop rail. [Design and review a shell](docs/shell-studio.md), prepare its drawings with [ShellLoom](docs/shellloom.md), then [submit the finished pack to ShellDex](docs/shelldex.md). The app includes the core artwork and a public catalog snapshot. Optional packs stay in your library across desktop upgrades.


Open **Desktop → Labs → Create shell**. Try the sample or add your own artwork. Review the idle, walk and run loops before deploying. Everything stays local.

The [ShellLoom HD guide](docs/create-shell.md) covers the drawing layouts and CLI. From the project root, run

```sh
python scripts/dev.py shell plan
python scripts/dev.py shell create Clover --from ./art
python scripts/dev.py shell deploy loom_clover
```

### Optional Cloud & Local AI Configuration

To enable live LLM dialogue, `@mention` swarm routing, or `/vision` screen understanding:
- On desktop, open Settings and search for Gemini. Alternatively, launch with GEMINI_API_KEY or OPENROUTER_API_KEY set locally. See [connecting an AI](docs/install-companions.md#create-deploy-and-connect-an-ai) for agent and Android options.

---

## Visual Tour & Live Component Showcase

Every screenshot and GIF below is captured directly from the live **GhostShell** Electron & Android Jetpack Compose (`Roborazzi` Pixel 8) runtimes and verified in CI by [`tests/integration/test_visual_gallery.py`](tests/integration/test_visual_gallery.py).

### 1. Live Companion Interactions ( Tray → Input → Chat & Multi-Shell Swarms )

| Tray, Whisper Input & Chat Bubble Flow | Multi-Shell Squad, Snacks & Unread Badges |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_tray_input_chat_flow.gif" width="410" alt="Animated flow from hover glance to closed tray, open satellite tray, whisper input, and chat reply" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_multi_shell_squad.gif" width="450" alt="Animated multi-shell squad walking, cheering, and foraging dropped snacks on desktop floor" /> |
| *Hover Glance → Closed 3-Button Spine → Outward Satellite Tray → Whisper Input → Speech Reply* | *5-companion squad roaming the desktop floor with Living Light contact shadows & dropped treats* |

### 1a. Desktop Mode Multi-Shell Group Behaviors (Original IP Shells)

| Companion Tower Stack (`ghostshell` + Orbi Twins + `ghostshell_ghost`) | Taskbar Sprint Race (`ghostshell`, `cyber_ta`, `ignis`, `starlight_witch`) |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_group_stack_tower.gif" width="430" alt="Animated 4-shell Companion Tower Stack marching across the Windows desktop taskbar with orbi_pink, orbi_navy, and ghostshell_ghost stacked atop ghostshell before dismounting" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_group_sprint_race.gif" width="430" alt="Animated 4-shell taskbar sprint race featuring ghostshell, cyber_ta, ignis, and starlight_witch racing to the finish line podium" /> |
| *4-shell **Stack Tower** assembly, coordinated taskbar parade march, and parabolic dismounts (`/stack`)* | *Multi-lane **Sprint Race** across the Windows taskbar ending with live podium celebration (`/race`)* |

| Alternating Leapfrog Relay (`ghostshell`, `vesper`, `kaori`) | Orbi Twins Synchronized Play (`orbi_pink` + `orbi_navy`) |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_group_leapfrog.gif" width="430" alt="Animated 3-shell alternating parabolic leapfrog relay with ghostshell, vesper, and kaori vaulting cleanly over crouching teammates on the desktop taskbar" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/live_orbi_twins_group.gif" width="430" alt="Animated Orbi Pink and Orbi Navy twins performing synchronized Snow Day Flurry, Binary Orbit Dance, and Raincloud Comfort behaviors on desktop" /> |
| *3-shell **Leapfrog Relay** with synchronized crouch poses, parabolic arcs, and finish cheer (`/leapfrog`)* | ***Orbi Twins** synchronized 3-stage showcase: Snow Day Flurry, Binary Orbit Dance, and Raincloud Comfort* |

### 1b. GhostShell 2.0 Core Architecture Demos (M6 1080p60 Showcase)

Generated deterministically by [`tools/demo_video/`](tools/demo_video/) directly from the GhostShell `2.0` Rust physics, 160px spatial hash, Liquid-Glass compositor, and Studio animation pipeline (always keeping raw unmodified Base Zero-Motion visible alongside transformed animation):

| 1. Single-Shell Core Lifecycle | 2. Multi-Shell Swarm & Social Dynamics | 3. Base Zero-Motion vs 5-Zone Secondary Motion |
| :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/demos/video1_single_shell_lifecycle.gif" width="290" alt="GhostShell 2.0 single-shell awakening, window title-bar perch, borderless Liquid-Glass tray and inline Whisper chat" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/demos/video2_multi_shell_swarm.gif" width="290" alt="GhostShell 2.0 multi-shell swarm 160px spatial hash locomotion, foraging scuffles, rival emotes and parade" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/demos/video3_base_vs_transformed_animation.gif" width="290" alt="GhostShell 2.0 mandatory side-by-side raw unmodified Base Zero-Motion with SHA-256 verification badge vs 5-zone Secondary Motion" /> |
| *Awakening, window title-bar perch, borderless Liquid-Glass tray & inline Whisper chat.* | *`160px` spatial hash locomotion, treat foraging scuffles, rival emotes & synchronized parade.* | *Mandatory raw unmodified base animation (`SHA-256` verified) side-by-side with 5-zone harmonic secondary motion.* |

---

### 2. Companion Overlay Components (1 Shell, Multiple Shells, Trays, Input & Chat Bubble)

GhostShell's floating chrome follows a strict **Zero Borders (`border: none !important;`), Liquid-Glass (`backdrop-filter: blur(24px)`)** design language with solver-positioned collision avoidance:

| **1 Shell + Hover Glance Pill** | **Closed Tray (`46×126px` 3-Button Spine)** | **Open Tray (Outward Satellite Wing)** |
| :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_single_shell_glance.webp" width="280" alt="Single GhostShell companion on desktop floor with minimal hover glance status pill" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_tray_closed.webp" width="280" alt="Closed 3-button vertical spine tray beside GhostShell companion with Talk micro-tooltip" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_tray_open.webp" width="280" alt="Open two-tone outward-expanding 3x3 satellite tray wing with Drop Meat tooltip" /> |
| *Minimal status & presence pill appears gently on pointer dwell without blocking your cursor.* | *Clicking a companion reveals the compact 3-button spine (`Talk`, `Screen Vision`, `Controls`).* | *Expanding `Controls` unfurls the outward `3×3` frosted action wing while keeping the spine anchored.* |

| **Whisper / Chat Input Composer** | **Chat Speech Bubble + Unread Wave Badge** |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_whisper_input.webp" width="420" alt="Borderless pill-shaped Whisper Input composer bar with @mention and /slash actions above GhostShell" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_chat_bubble_and_unread.webp" width="460" alt="Companion speech bubble with tracking beak and hover Reply pill alongside a second companion with unread notification badge" /> |
| *`308px` translucent composer supporting `@companion` routing, `/slash` actions, attachments & voice.* | *Tracking SVG beak speech bubble with hover-reveal `↩` reply action + `28×27px` unread notification badge.* |

<div align="center">

#### Multiple Shells Deployed Together (5-Companion Desktop Squad)

<img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/comp_multi_shell_squad.webp" width="840" alt="Five original GhostShell companions deployed simultaneously on the Obsidian desktop stage" />

</div>

---

### 3. Desktop Control Hub, Settings Cascade, AI Budget & 1.0 Collectible Casings

| **GhostShell 2.0 Control Hub (`Home / Wardrobe`)** | **4-Tier Settings Cascade & Swarm Presets** |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/desktop_v2_hub_home.webp" width="440" alt="GhostShell 2.0 Desktop Control Hub Home and Companion Wardrobe" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/desktop_v2_settings_cascade.webp" width="440" alt="GhostShell 2.0 Settings Cascade showing Behavior, Living Light, Privacy Guard, and One-Click Swarm Squad Presets" /> |
| *Live preview stage, pose switcher, instant search & 1-click deploy across shipped original companions.* | *150ms auto-saved 4-tier cascade (`Global → Main → Other → Individual`), Living Light & squad presets.* |

| **AI Models & Atomic Hard USD Spend Cap** | **GhostShell 1.0 Collectible Casings & Build Studio** |
| :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/desktop_v2_ai_and_budget.webp" width="440" alt="GhostShell 2.0 AI and Models screen with Nano-USD Protected Spend Envelope and Antigravity MCP lease controls" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/desktop_v1_casings_and_studio.webp" width="440" alt="GhostShell 1.0 Desktop Hub showcasing Cybernetic Holo-Chamber casing and 16 shipped companions" /> |
| *Zero-overshoot Nano-USD escrow (`S + R + C_max <= B`), automatic offline fallback & MCP lease controls.* | *5 bespoke display casings (`Holo-Chamber`, `Sanctuary Alcove`, `Liquid-Pearl`, `Monolith`, `Prism`) + Build Studio.* |

---

### 4. Native Android Mobile App (`1.0` & `2.0`) + Mobile IME Safe-Bottom Overlay

Captured at native **Google Pixel 8** resolution via `Roborazzi` + `Robolectric` native graphics and the responsive Mobile Portrait stage:

| **Android 2.0 Wardrobe & Stage** | **Android 2.0 Floating Overlay & Wing** | **Android 2.0 Chat & USD Spend Ring** | **Android 2.0 Settings Cascade** |
| :---: | :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v2_hub_wardrobe.webp" width="210" alt="Android 2.0 Mobile Companion Studio Wardrobe screen on Pixel 8" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v2_overlay_tray.webp" width="210" alt="Android 2.0 system pass-through overlay with two-tone settings wing, speech bubble, unread badge, and composer" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v2_chat_and_budget.webp" width="210" alt="Android 2.0 Companion Dialogue with @ghostshell quick chips and Atomic Hard USD Spend Cap ring" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v2_settings.webp" width="210" alt="Android 2.0 Settings Cascade with Local Gemma, GPU Render Boost, and Sensory Sandbox toggles" /> |

| **Android 1.0 Companion Cards** | **Android 1.0 Floating Chat & Input** | **Android 1.0 Physics & Light Settings** | **Mobile Soft-Keyboard (IME) Safe-Lift** |
| :---: | :---: | :---: | :---: |
| <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v1_companion_cards.webp" width="210" alt="Android 1.0 Companion Wardrobe 2x2 cards for GhostShell, Vesper, Kaori, and Orbi Pink" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v1_chat_and_input.webp" width="210" alt="Android 1.0 Floating Mobile Overlay speech bubble, GhostShell sprite, Whisper Input bar, and cadence pills" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_v1_settings.webp" width="210" alt="Android 1.0 full-screen settings for body size, surface climbing, 60-120 FPS kinematics, and Living Light" /> | <img src="https://raw.githubusercontent.com/Set0ri/GhostShell-OSS/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media/screenshots/mobile_stage_ime_overlay.webp" width="260" alt="Mobile stage automatically lifting companions and Whisper Input bar above the open QWERTY soft keyboard" /> |

---

## Architecture & Quality-of-Life Highlights

| Pillar | Engineering Highlight |
| :--- | :--- |
| **🦀 Modular 10-Crate Rust 2.0 Engine** | Strict **5-crate runtime dependency ceiling** (`serde`, `serde_json`, `bytemuck`, `parking_lot`, `rayon` + optional `ureq`). `ghostnshell-ffi` is cleanly partitioned into domain modules (`host_runtime/{mod,persistence,assets,rpc_onboarding_catalog,rpc_ai_budget,rpc_swarm,rpc_settings_lab,rpc_overlay_ui}.rs`) with typed `RpcErrorCode` envelopes and atomic `.tmp` + `.corrupt.bak` quarantine recovery. |
| **⚡ Strongly Typed Modular Desktop UI** | `jsconfig.json` (`checkJs: true`), shared JSDoc RPC contracts (`renderer/js/types/rpc_contracts.js`), schema-validated CRUD stores with automatic corruption backup (`crud_store.js` & `storage_crud.js`), and decomposed overlay modules (`speech_sanitizer`, `speech_and_badges`, `tray_chrome`, `talk_composer`). |
| **📱 1:1 Desktop & Android Parity** | Identical Zero-Border Liquid-Glass tokens, 16-state Shimeji physics (`ThrowIe`, wall climb, ceiling crawl, anti-moonwalk reconciliation), outward-expanding two-tone trays, and 4-tier settings cascade across Electron (`Windows`) and Jetpack Compose (`Android`). |
| **🎨 5-Format Animation & UAP** | Supports `GIF89a`, `1×N Strip`, `24fps Cel` (`[4,4,4,4,4,5]cs`), `6×6 Atlas`, and procedural `VectorRig`, backed by the 37-action Universal Animation Pipeline (`tools/uap/`). |
| **🔌 15-Tool Embodied MCP Bridge** | Official `/agy-customizations` plugin (`integrations/mcp/plugins/ghostnshell-agy-bridge/`) with `< 50ms` native Rust lifecycle hooks and priority-leased agent puppeteering (`Autonomous < Scheduled < Antigravity(TTL) < UserGrab`). |

---

## Verification & Automated Test Suites

Run the commands from the repository root. The Python end-to-end tests require the release host, FFmpeg, FFprobe and the demo files produced below.

```bash
rustup target add wasm32-unknown-unknown
cargo build --manifest-path engine/Cargo.toml --release --bin host_bridge
cargo test --manifest-path engine/Cargo.toml --workspace
npm --prefix apps/desktop test
npm --prefix apps/desktop/alternate test
node apps/desktop/shell_ui_rig/test_rig.mjs
./gradlew :app:testDebugUnitTest :app:assembleDebug
(cd apps/android/runtime && ./gradlew :app:testDebugUnitTest :app:assembleDebug)
python -m pip install pytest numpy pillow pyyaml opencv-python-headless scipy jsonschema
python scripts/visual/restore_gallery.py
python tools/demo_video/generate_demo_videos.py
python -m pytest tools/uap tests/integration
python scripts/oss/verify_hygiene.py --strict
python scripts/oss/test_oss_release.py --target . --strict --run-builds
```

---

## Building from source

[Source layout and verification](docs/repository-migration.md) describes the app entry points and how to reproduce a release checkout.
Run `npm --prefix apps/desktop run setup` to install desktop dependencies and verify the eight hatch paintings from the pinned public history.
A shallow clone fetches the same paintings from GitHub.

Mobile builds restore 94 original Oden and Milk clips from two public ShellDex releases on first use. Allow about 1.9 GB of downloads.
For an offline build, run `python3 tools/catalog/restore_growth.py --packs /path/to/zips` with both complete ZIPs first.
The script verifies the packs and each extracted file. Later builds reuse the verified clips and preserve local changes.

## Repository Layout

```text
Start-GhostShell.bat              1-click Windows & Android interactive launcher
install-and-run.ps1               PowerShell auto-installer, Rust/Node bootstrapper & ADB phone installer
scripts/
  dev.py                          Unified cross-platform CLI (doctor, install, run, android, check, test, screenshots)
  visual/                         Headless Electron Retina 2x capture runner & WebP/GIF gallery optimizer
  oss/                            Strict hygiene scanner, reproducible Rust builder & 4-tier OSS release verifier
assets/
  characters/                     13 shipped original companion sprite & 24fps strip bundles
  textures/                       Materiality maps (#1 Thermoptic Weave & #4 Satin Damascus)
  brand/                          Canonical vector mark (ghostshell-mark.svg) & exo-hood SVGs
  recipes/eat_popcorn/            Non-destructive prop overlay recipe assets
  PROVENANCE.json                 Machine-readable SHA-256 & CC-BY-4.0 asset provenance
packs/schema/                     JSON Schema for Bring-Your-Own (BYO) community character packs
apps/
  desktop/                        Electron host, alternate client and UI rig
  android/runtime/                Shipping Gradle app and JNI integration
  ios/                            SwiftUI preview, companion widgets and Apple bindings
apps/desktop/                 Shared renderer, local development scripts and parity tests
engine/                           Rust workspace, crates and host bridge
packages/                         Shared card, pack, catalog and agent interfaces
shared/                           Catalog snapshots, mobile data and behavior policies
tools/                            Atelier, catalog, developer and release tools
v2/
  plugins/ghostnshell-agy-bridge/ Official 15-tool MCP server & <50ms lifecycle hooks
  pipelines/                      Zero-dependency Python PNG/GIF89a/24fps/Atlas/VectorRig SDK
  tests/                          Live end-to-end Rust/RPC/MCP & visual gallery verification suites
tools/uap/                        37-action Universal Animation Pipeline & 16-invariant test suite
tools/demo_video/                 Deterministic M6 compositor producing 1080p60 MP4 + preview GIF demos
dataflow.md                       Authoritative dual-stack architecture & dataflow specification
```

---

## Shells and optional downloads

GhostShell includes 13 original shells. The desktop store reads a [catalog](packs/registry.json) of 68 optional downloads. The larger animations live in [Shelldex](https://github.com/Set0ri/Shelldex). Select a pack in the store to install it. Both desktop versions check its size, SHA-256 digest and shell ID before installation. Python 3 is required to unpack it. An existing installation is preserved.

For an offline install, put the matching ZIP in a sibling folder named `Shelldex/zips/`. Personal imports stay in `packs/local_imported/` and store downloads go to `packs/installed/`. Git ignores both directories. See the [pack guide](packs/README.md) for details.

The screenshots in the visual tour come from the [original media directory](https://github.com/Set0ri/GhostShell-OSS/tree/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media). They are optional documentation assets.

---

## Contributing & Security

- Please read [CONTRIBUTING.md](CONTRIBUTING.md) for development setup, architectural invariants (Zero Borders Policy, 5-crate Rust runtime ceiling, 1:1 Desktop/Android parity), and PR verification gates.
- Please review [SECURITY.md](SECURITY.md) for security invariants and private vulnerability disclosure.
- Community interactions are governed by our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License

- **Source Code**: Licensed under the [MIT License](LICENSE) © 2026 Set0ri.
- **Original Artwork, Sprites & Brand Assets**: Licensed under [CC-BY-4.0](LICENSE-ASSETS.md) © 2026 Set0ri (see [`assets/PROVENANCE.json`](assets/PROVENANCE.json)).
