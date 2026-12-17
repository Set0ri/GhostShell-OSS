# GhostShell OSS Architecture Map

> Windows and macOS run `desktop_electron/`. Android runs `v2/apps/android/` and the iOS preview lives in `ios/`. All three call the [Rust body director](../v2/crates/ghostnshell-ffi/src/host_runtime/body.rs). The older Electron target in `v2/apps/desktop/` is a development harness. See [the runtime plan](shared-runtime-plan.md) for the remaining work on simulation, saves and provider routing.

## 1. Repository Topology

```
GhostShell-OSS/
|-- v2/                                # Rust workspace and Android client
|   |-- Cargo.toml                     # Workspace root (10 crates, warnings = "deny")
|   |-- crates/
|   |   |-- ghostnshell-ai/            # Live HTTPS provider hub, BYOK routing, budget tracking, slash commands
|   |   |-- ghostnshell-anim/          # 5 asset formats, 18-joint Chamfer EDT PoseMapper, MLS + C1 smoothstep 5-zone motion, DualTrackShowcase
|   |   |-- ghostnshell-catalog/       # Canonical 50+ shell catalog, archetypes, recipes, Studio metadata
|   |   |-- ghostnshell-core/          # 64-byte POD CompanionStateSnapshot, 17-state LocomotionState (0..16), SpringDynamics, KinematicIntegrator, FeatureEligibilityGovernor
|   |   |-- ghostnshell-ffi/           # SharedGhostEngine, JSON-RPC HostRuntime (host_bridge), JNI bindings, anti-moonwalk & RPC contracts
|   |   |-- ghostnshell-lab/           # Telemetry HUD, 4-tier settings cascade, <0.2ms GenUI lookup, MCP client bridge, Character Studio wizard
|   |   |-- ghostnshell-persistence/   # Durable local state persistence & checkpoint recovery
|   |   |-- ghostnshell-spatial/       # World items (coins/meat/food), foraging & spatial collision geometry
|   |   |-- ghostnshell-swarm/         # Multi-agent coordination, 4-tier foveated perception (48/160/320/640px), social/duel/scuffle behavior rules
|   |   `-- ghostnshell-ui/            # <5.0px click-vs-drag FSM, exponential bubble snooze (min(300s, 5s * 2^k)), tray chrome & sensory ports
|   |-- apps/
|   |   |-- desktop/                   # Compatibility tests and native integration harness
|   |   `-- android/                   # Android release, Compose + Rust via JNI with Kotlin fallback
|   `-- tests/                         # Python integration & UI parity tests (run_all_tests.py)
|-- scripts/oss/                       # OSS release verification & hygiene gates (verify_hygiene.py, test_oss_release.py)
|-- tools/uap/                         # Unified Asset Pipeline (UAP) character validation & packing
|-- desktop_electron/                  # Windows and macOS app, Rust child process, Shell Atelier
|-- ios/                               # SwiftUI preview and local Swift stage
|-- shared/shelldex/                   # Generated public registry snapshot for all clients
|-- assets/characters/                 # Bundled offline artwork
|-- app/                               # Legacy v1 Android module reference
`-- dataflow.md                        # Live engineering ledger & protocol reference
```

---

## 2. Canonical `LocomotionState` Contract (`0..16`)

All layers—Rust `ghostnshell-core`, `ghostnshell-ffi` JSON-RPC, Desktop 2.0 (`LOCOMOTION_STATE`), and Android 2.0 (`SwarmSimEngine` / `ShellOverlayView` / `SpriteAssetRenderer`)—share the exact 17-state ordinal mapping serialized inside the 64-byte `#[repr(C, align(64))]` `CompanionStateSnapshot`:

| Ordinal | Enum Variant (`ghostnshell-core`) | Wire Name (`state_name`) | Asset Action Key | Notes |
| :---: | :--- | :--- | :--- | :--- |
| `0` | `Idle` | `IDLE` | `stand` | Grounded rest dwell (`4.0..15.0s` pacing) |
| `1` | `Walk` | `WALK` | `walk` | Grounded steady patrol |
| `2` | `Run` | `RUN` | `run` | Fast dash / patrol |
| `3` | `Jump` | `JUMP` | `jump` | Airborne ballistic impulse (`safe_dt` integrated) |
| `4` | `Fall` | `FALL` | `fall` | Gravity descent -> `Land` on floor contact |
| `5` | `Land` | `LAND` | `land` | Ground impact recovery (`>= 1.50s` settle) |
| `6` | `ClimbingWall` | `CLIMBING_WALL` | `climb` | Snapped flush to `min_x` or `max_x`; facing matches wall side |
| `7` | `CeilingCrawl` | `CEILING_CRAWL` | `ceiling_crawl` | Clinging to `min_y` (`is_climbing = true`) |
| `8` | `Sitting` | `SITTING` | `sit` | Grounded seated posture |
| `9` | `Sleeping` | `SLEEPING` | `sleep` | Snooze / rest posture (`Zzz` indicator) |
| `10` | `Balloon` | `BALLOON` | `balloon` | Buoyant parachute float down (`is_climbing = false`) |
| `11` | `MeatFeast` | `MEAT_FEAST` | `cheer` / `meat_feast` | Recovery / feast animation |
| `12` | `Cheer` | `CHEER` | `cheer` | Celebratory jump/cheer |
| `13` | `DuelCasting` | `DUEL_CASTING` | `attack` / `cast` | Autonomous duel stance |
| `14` | `CoupleConverge` | `COUPLE_CONVERGE` | `walk` | Social convergence toward partner |
| `15` | `ForagingDash` | `FORAGING_DASH` | `run` | High-speed foraging dash toward cursor/target |
| `16` | `FloorCrawl` | `FLOOR_CRAWL` | `floor_crawl` | Grounded low-profile crawl across floor |

### Sprite Facing & Anti-Moonwalk Convention

All bundled Shimeji/24fps sprite sheets are authored facing **LEFT** (`dx < 0`).
- Moving left (`vx < 0`) or clinging to the left wall (`x == min_x`) sets `facing_left = true` -> rendered **unflipped** (`scaleX(+1)`).
- Moving right (`vx > 0`) or clinging to the right wall (`x == max_x`) sets `facing_left = false` -> rendered **horizontally mirrored** (`scaleX(-1)`).
- `rotation` in `CompanionStateSnapshot` is stored in **radians** (e.g. slight flight/fall banking) and converted to **degrees** (`rad * 180 / Math.PI`) in Desktop `overlay_runtime.js`.

---

## 3. Animation & Behavior Pipeline (`end-to-end`)

```mermaid
flowchart LR
    subgraph Physics["ghostnshell-core (120Hz / 60Hz Fixed Step)"]
        K["KinematicIntegrator"] --> S["CompanionStateSnapshot (64B POD)"]
        S -->|floor/wall/ceiling bounds| K
    end
    subgraph Anim["ghostnshell-anim (Studio / Dual-Track)"]
        F["AssetFormat Detector (Gif, Strip1xN, Cel24fps, Atlas6x6, VectorRig)"]
        F --> PM["PoseMapper (18-joint Chamfer EDT + Sole Centroid + Prop Mask)"]
        PM --> SM["SecondaryMotion (MLS Prior + C1 Smoothstep 5-Zone + Zero Sole Drift)"]
        F -->|Unmodified Base Frames| DT["DualTrackShowcase (Raw Base + Motion Overlay + SHA-256)"]
        SM --> DT
    end
    subgraph Runtime["ghostnshell-ffi (HostBridge JSON-RPC)"]
        E["SharedGhostEngine::tick() + Anti-Moonwalk Reconcile + Frame Stepper"]
        R["rpc_overlay_ui (serialize_companions + ui.companion_control set_action)"]
        K --> E --> R
    end
    subgraph Clients["1:1 Cross-Platform Clients"]
        D["Desktop 2.0 (Electron + sprite_strip_stepper.js + QA Lab)"]
        A["Android 2.0 (SwarmSimEngine + ShellOverlayView + SpriteAssetRenderer)"]
        R -->|JSON-RPC| D
        R -->|JNI / Mirror State| A
    end
```

### Mandatory Dual-Track Base-Animation Rule

Whenever animations are previewed or compared (in Rust `DualTrackShowcase` or Desktop `lab_studio.js` QA Lab), the **Raw Base Animation** track (`scale(1,1)`, zero warps/transforms, exact SHA-256 verified source frames) is always rendered **side-by-side** alongside any live physics/secondary-motion transformed preview.

---

## 4. Verification & OSS Release Gates

1. **Rust Workspace**: `cargo test --workspace` across all 10 crates (`adversarial_kinematics`, `adversarial_pacing_dwell`, `anti_moonwalk`, `rpc_overlay_ui`, `ghostnshell-anim` unit tests).
2. **Release Binary**: `cargo build --release --bin host_bridge` + `cargo build --bin host_bridge`.
3. **Desktop 2.0 & Python Parity**: `node v2/apps/desktop/smoke_test.js` + `python v2/tests/run_all_tests.py` (or targeted `pytest v2/tests/`).
4. **OSS Hygiene & Release Gates**: `python scripts/oss/verify_hygiene.py --strict` + `python scripts/oss/test_oss_release.py`.
