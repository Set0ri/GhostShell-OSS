<div align="center">

<img src="apps/android/app/src/main/res/drawable/ic_ghostshell_logo.png" width="96" alt="GhostShell logo" />

# GhostShell

**Physics-driven desktop & mobile AI companions ("shimeji") with Living Light, swarms, snacks, scuffles, and an embodied MCP brain.**

**Windows · macOS · Android · iOS coming soon**

[Install and compile](docs/install-companions.md) · [Give your agent a companion](docs/install-companions.md#give-your-coding-agent-its-own-shell) · [Download the apps](https://github.com/Set0ri/GhostShell-OSS/releases/latest)

[Product scope](docs/companion-clients.md) · [How companions move](docs/physical-behavior.md) · [Architecture](docs/ARCHITECTURE.md) · [Build the iOS preview](apps/ios/README.md)

**[Browse all 100 shells](docs/shells.md) · [Get 87 community shells in ShellDex](https://github.com/Set0ri/Shelldex#readme)**

<a href="docs/shells.md"><img src="https://raw.githubusercontent.com/Set0ri/Shelldex/03f6db7b7dbb3d20236fb64e060a70c2b8e79fc9/shelldex.png" width="880" alt="Illustrated ShellDex with 13 offline exclusives and 87 community shells"></a>

[Built in](docs/shells.md#built-in) · [Community](docs/shells.md#community) · [Installation and review](docs/shelldex.md)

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
| Android | [Install the Compose client](apps/android/README.md) with its native runtime. |
| iPhone and iPad | **Coming soon.** [Build the iOS preview yourself](apps/ios/README.md) on a Mac. |

---

## Install and run

The 15 built-in shells work offline after setup. You can use them without an API key. Source builds fetch and verify 94 MB of Mother and Kaajal artwork on first use. [Prepare it offline](packs/README.md#offline-starter-artwork) if needed.

- **Windows** users can open [Start-GhostShell.bat](Start-GhostShell.bat) after [desktop setup](docs/install-companions.md#windows-and-macos).
- **Android** users can connect an authorized phone or start an emulator, then run `python3 scripts/dev.py android --action install` after [Android setup](docs/install-companions.md#android). Deploy asks for overlay access.
- **Contributors** can check a fresh clone with `node --test tests/repository-layout.test.cjs`. The [contributor guide](CONTRIBUTING.md) lists one starting point for each app, the engine and Atelier.

### Create a shell

Open **Shell Atelier** from the desktop rail. [Design and review a shell](docs/shell-studio.md), prepare its drawings with [ShellLoom](docs/shellloom.md), then [submit the finished pack to ShellDex](docs/shelldex.md). The app includes the core artwork and a public catalog snapshot. Optional packs stay in your library across desktop upgrades.


Open **Desktop → Labs → Create shell**. Try the sample or add your own artwork. Review the idle, walk and run loops before deploying. Everything stays local.

For a longer action, [preview 2–7 seconds of motion](docs/keyframe-video.md) from an approved turnaround and eight reviewed key drawings. Video generation is optional.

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

## Building from source

Follow the [platform setup guide](docs/install-companions.md) to build just the app you need. On macOS and Windows, `npm ci --prefix apps/desktop` installs the matching Electron dependencies and restores eight verified hatch paintings. A shallow clone fetches these paintings from GitHub.

Mobile builds restore 94 original Oden and Milk clips from two public ShellDex releases on first use. Allow about 1.9 GB of downloads.
For an offline build, run `python3 tools/catalog/restore_growth.py --packs /path/to/zips` with both complete ZIPs first.
The script verifies the packs and each extracted file. Later builds reuse the verified clips and preserve local changes.

## Repository layout

| If you want to change | Start in |
| --- | --- |
| The desktop, Android or iOS experience | [apps](apps/) |
| Shared motion and native bindings | [engine](engine/) |
| Shell design, animation, review or export | [atelier](atelier/) |
| Cards, scenes, behavior or pack formats | [shared](shared/) |
| MCP or Chrome | [integrations](integrations/) |
| Shipped art and distribution | [assets](assets/) and [packs](packs/) |
| Build commands and checks | [tools](tools/) and [tests](tests/) |

See the [architecture map](docs/ARCHITECTURE.md) for ownership and the [migration guide](docs/repository-migration.md) for compatibility and recovery.

---

## Shells and optional downloads

GhostShell includes 15 offline shells, including Mother and Kaajal. The [shared catalog](shared/shelldex/registry.json) lists 87 downloads, including HD upgrades for those two, from [ShellDex](https://github.com/Set0ri/Shelldex). In the desktop app, open **Shelldex → Browse packs**, choose a shell and select **Install**. Installed starters appear in **Starters** once their required actions are available. The desktop app checks its size, SHA-256 digest and shell ID before installation. Python 3 is required to unpack it. An existing installation is preserved.

For an offline install, put the matching ZIP in a sibling folder named `Shelldex/zips/`. Personal imports stay in `packs/local_imported/` and store downloads go to `packs/installed/`. Git ignores both directories. See the [pack guide](packs/README.md) for details.

The screenshots in the visual tour come from the [original media directory](https://github.com/Set0ri/GhostShell-OSS/tree/2fa6bea8a086a6669d30dafe180585e9f818e46c/docs/media). They are optional documentation assets.

---

## Contributing & Security

- See [Contributing](CONTRIBUTING.md) for setup and tests by component.
- Please review [SECURITY.md](SECURITY.md) for security invariants and private vulnerability disclosure.
- Community interactions are governed by our [Code of Conduct](CODE_OF_CONDUCT.md).

---

## License

- **Source Code**: Licensed under the [MIT License](LICENSE) © 2026 Set0ri.
- **Original Artwork, Sprites & Brand Assets**: Licensed under [CC-BY-4.0](LICENSE-ASSETS.md) © 2026 Set0ri (see [`assets/PROVENANCE.json`](assets/PROVENANCE.json)).
