# Project: GhostNShell 2.0

## Architecture
GhostNShell 2.0 is a ground-up, ultra-performant, cross-platform embodied AI companion engine and application targeting Windows and Android (with clean platform abstraction boundaries ready for macOS and iOS). It is powered by a shared native Rust core engine compiled to native C-ABI, Node-API (`napi-rs`), Android JNI (`DirectByteBuffer`), and SIMD WebAssembly.

### System Subsystems & Dataflow
1. **Core Runtime (`ghostnshell-core`, `ghostnshell-spatial`)**: Fixed-timestep (15–500 Hz) kinematic integration, 16-state locomotion machine, zero-copy 64-byte `CompanionStateSnapshot` struct, and uniform 160px foveated spatial hash grid ($<2\ \mu\text{s}$ neighbor queries).
2. **Multi-Pipeline Animation Engine (`ghostnshell-anim`)**: Unified sequencer supporting GIFs as first-class format, 1xN horizontal strips ($Y=236$ ground anchor), 24fps discrete cels, 6x6 UV atlases, and procedural vector rigs. Living Light Action Hook API for shadows, springs, auras, and motes.
3. **44-Companion Catalog & Composable Store (`ghostnshell-catalog`, `ghostnshell-store`)**: All 44 audited shells with dates, download counts (8.4k–340k), theme color tokens, and canonical personality prompts. Client-side search and multi-field sorting. Composable Store for Shell Recipes, Behavior Packs, Character Cards, and Generic Action Recipes (*eat popcorn*).
4. **AI Model Hub & Budget Engine (`ghostnshell-ai`)**: 100% all-local key storage for Gemini, Claude, OpenRouter, and ChatGPT with dynamic per-key `/models` discovery. Opt-in local quantized Gemma 2 2B (`Q4_K_M`, ~1.5 GB) with unchecked-by-default onboarding toggle, disk indicator, and streaming SHA-256 verification. Atomic Two-Phase Spend Reservation ($C_{\max}$ reserved, committed/refunded) guaranteeing zero paid token overshoot under concurrent queries with automatic graceful fallback.
5. **Swarm Behaviors & Macro Substitution (`ghostnshell-swarm`)**: Foveated spatial awareness (Contact, Near, Social, Peripheral), N-way subset interactions (Female Draco & Harry duels and 8 romance stages, Luffy + crewmates, full Straw Hat assembly, bump collisions, contested item foraging fights). Linear-time $O(N)$ safe macro substitution and AI-settable character names per `(ai_id, human_user_id)`.
6. **Floating Shell UI & UX State Machine (`ghostnshell-ui`)**: Zero-Border Policy (`border: none !important;` / zero Compose `Modifier.border`) and Liquid-Glass styling (`backdrop-filter: blur(24px)`). Deterministic grab vs click ordering, button tray collapse, direct-click-only chat notification bubble with exponential backoff snooze ($T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$) resetting on interaction. Multimodal sensory port (mic, attachments, screenshots, recordings, screenshare).
7. **Settings Cascade, Telemetry Lab & GhostNShell 2+ Hooks (`ghostnshell-lab`)**: 3-tier settings cascade (System $\to$ Main Shell $\to$ Other Shells) with 150ms debounced auto-save. Telemetry Lab (bounding boxes, structured error views, resource telemetry), progressive-reveal Character Creation Studio, $<0.2\text{ms}$ Hybrid Wyhash + Quantized Vector UI Lookup Engine ($\le 0.080\text{ms}$ verified), and MCP Client Bridge (Google Tasks, Browser Control, Email).

---

## Feature Inventory
Every single requirement from R1 through R7 and the survey reports is catalogued below with its assigned milestone.

| # | Feature | Description | Milestone | Source |
|---|---------|-------------|-----------|--------|
| 1 | Modular Rust Workspace | 5-crate layout (`core`, `spatial`, `anim`, `persistence`, `ffi`) | M1 | R1 |
| 2 | Fixed-Timestep Kinematics & States | 16-state locomotion, semi-implicit Euler/Verlet, speed jitter ($\pm 8\%$) | M1 | R1 |
| 3 | Zero-Copy 64-Byte Snapshot | Cache-line aligned struct for 0-heap-allocation per frame transfer | M1 | R1 |
| 4 | Performance Modes | Highest Performance, Balanced, Highest Quality, Custom (15–240 FPS) | M1 | R1 |
| 5 | Cross-Platform Host Bindings | C-ABI, Node-API (`napi-rs`), Android JNI (`DirectByteBuffer`), SIMD Wasm | M1 | R1 |
| 6 | Strict Dependency Hygiene | Minimal 5 approved safe crates (`serde`, `bytemuck`, `parking_lot`, `rayon`, `napi`/`jni`/`wasm-bindgen`) | M1 | R1 |
| 7 | Dataflow & Node Migration Map | `dataflow.md` and complete v1-to-v2 `MIGRATION_MAP.md` | M1 | R1 |
| 8 | 5-Format Animation Engine | First-class GIFs, 1xN strips ($Y=236$), 24fps cels, 6x6 atlases, vector rigs | M2 | R2 |
| 9 | Living Light Action Hook API | Shadows, squash spring, aura states, particle motes, audio/shader hooks | M2 | R2 |
| 10 | 44-Companion Shell Catalog | All 44 audited shells with dates, download counts, theme tokens, prompts | M2 | R2 |
| 11 | Instant Search & Multi-Field Sort | Client-side search and sorting by Date, Download Count, Theme, Name | M2 | R2 |
| 12 | Composable Local Store | Shell Recipes, Behavior Packs, Character Cards, Generic Action Recipes (*eat popcorn*) | M2 | R2 |
| 13 | Modular Pipeline SDK | `ghostnshell-pipeline-sdk` consolidating background extraction and anchoring | M2 | R2 |
| 14 | Multi-Provider AI Model Hub | Local key storage for Gemini, Claude, OpenRouter, ChatGPT | M3 | R3 |
| 15 | Dynamic Model Picker | Per-key `/models` listing, capabilities, 24h caching | M3 | R3 |
| 16 | Opt-in Local Gemma (~1.5 GB Q4_K_M) | Unchecked-by-default onboarding toggle, disk indicator, SHA-256 verification | M3 | R3 |
| 17 | Gemma Desktop & Mobile Runtimes | GGUF runtime for Desktop; Android/iOS runtime path; Settings manager | M3 | R3 |
| 18 | Atomic Hard USD Budget Mode | Two-phase spend reservation ($C_{\max}$ lock) guaranteeing zero paid token overshoot | M3 | R3 |
| 19 | Dual Token Pricing & Provider Usage | Real-time token pricing table + provider usage/credits query integration | M3 | R3 |
| 20 | Graceful Budget Fallback | Automatic fallback to local Gemma or character phrases when budget cap hit | M3 | R3 |
| 21 | Foveated Spatial Awareness | 4 distance tiers (Contact, Near, Social, Peripheral) in $160\text{px}$ spatial hash grid | M4 | R4 |
| 22 | Harry & Draco Co-Triggered Duels | Paired synchronized reactions and duels (`expelliarmus` $\leftrightarrow$ `serpensortia`, etc.) | M4 | R2, R4 |
| 23 | Harry & Draco 8 Couple Stages | Autonomous & manual convergence (`couple_bump` through `couple_kiss`) | M4 | R2, R4 |
| 24 | N-Way Character Subsets | Luffy with individual companions; all 10 Straw Hats assembling together | M4 | R4 |
| 25 | Mid-Walk Bump Collisions | Natural companion bump reactions with spring recoil | M4 | R4 |
| 26 | Competitive Item Foraging & Scuffles | Spawning coins/meat/food, multi-companion dash, scuffles, and win/loss stats | M4 | R4 |
| 27 | Linear-Time Safe Macro Substitution | Single-pass $O(N)$ safe regex/macro engine (zero ReDoS vulnerability) | M4 | R4 |
| 28 | Persisted AI-Settable Names | Scoped per `(ai_id, human_user_id)` without cloud reliance | M4 | R4 |
| 29 | Custom Behavior Creator | Interactive behavior creation assignable to 1, subset, or all characters | M4 | R4 |
| 30 | Zero-Border & Liquid-Glass UX | Strict `border: none !important;` and `backdrop-filter: blur(24px)` | M4 | R6 |
| 31 | Shell Grab vs Click Ordering | Grabbing moves shell without toggling trays; click with open trays closes them | M4 | R6 |
| 32 | Chat Notification Bubble Backoff | Disappears at 0 messages, direct-click-only expansion, exponential snooze ($T_k = \min(300\text{s}, 5\text{s} \cdot 2^k)$) | M4 | R6 |
| 33 | Multimodal Sensory Port | Mic voice commands, attachments, screenshots, recordings, screenshare | M4 | R6 |
| 34 | Settings Cascade Architecture | 3-tier cascade (System $\to$ Main Shell $\to$ Other Shells) with 150ms auto-save | M5 | R5 |
| 35 | Chat AI Settings Modes | Smart defaults (`Static`, `Generative`, `API`) + `Custom` mode triggers | M5 | R5 |
| 36 | Speech Behavior Cadence | `Default`, `None`, `Idle`, `Chill`, `Zen`, `Active`, `Emotional` | M5 | R5 |
| 37 | Physical Behavior Profiles | `Default`, `Idle`, `Zen`, `Chill`, `Balanced`, `Active`, `Emotional`, `Random` | M5 | R5 |
| 38 | Telemetry Lab HUD | Bounding-box toggles, structured error views, resource telemetry (CPU/GPU/RAM) | M5 | R7 |
| 39 | Progressive Character Creation Studio | Reference images upload, text description, target animation pipeline selector | M5 | R7 |
| 40 | <0.2ms GenUI Lookup Engine | Hybrid Wyhash + Quantized Vector search for 1,000 components ($\le 0.080\text{ms}$) | M5 | R7 |
| 41 | MCP Client Bridge | JSON-RPC 2.0 tool contracts for Google Tasks, Browser Control, and Email | M5 | R7 |
| 42 | Antigravity AI Backend Mode | First-class `Antigravity` mode in Chat AI Settings & AI Backend Hub | M5 | R8 |
| 43 | Deterministic Control Lease | `Autonomous < Scheduled < AGY(TTL) < UserGrab` preemption hierarchy | M4 | R8 |
| 44 | Inbound MCP Shell Control | `shell_get_state`, `shell_speak`, `shell_act`/`shell_move`, `shell_takeover`/`shell_release` | M5 | R8 |
| 45 | Antigravity Plugin Bundle | Spec-compliant plugin in `GhostNShell 2.0/.agents/plugins/ghostnshell-agy-bridge/` | M5 | R8 |
| 46 | Checksummed Checkpoint & WAL | `PROGRESS_CHECKPOINT.json`, `checkpoint.wal`, `CHECKPOINT_RECOVERY.md` & `CheckpointWal` | M1 | R9 |
| 47 | Scoped Milestone Git Commits | Strictly scoped `git add -- "GhostNShell 2.0"` post-milestone commits | M1-M6 | R9 |
| 48 | Full Acceptance Verification & Tests | 100% automated test suite pass (Tiers 1-4) + Tier 5 adversarial hardening | M6 | Acceptance |

*Feature Inventory cross-check*: 48 features catalogued, all 48 assigned to Milestones M1–M6. Zero unassigned features.

---

## Milestones

| # | Name | Scope | Dependencies | Status |
|---|------|-------|-------------|--------|
| M1 | Rust Shared Engine & Performance Modes | R1 & R9 (Modular crates, kinematics, 64-byte snapshot, performance modes, FFI, CheckpointWal, checkpoint.wal, scoped commits) | none | DONE |
| M2 | 44-Shell Catalog, Animation Engine & Store | R2 & R4 part (5 format pillars, Action Hook API, 44 shells catalog & assets, search/sort, Store recipes, pipeline SDK) | M1 | DONE |
| M3 | AI Model Hub, Local Gemma & Budget Mode | R3 (Multi-provider key storage, dynamic model picker, opt-in local Gemma ~1.5GB, atomic hard USD budget mode, fallback) | M1 | DONE |
| M4 | Swarm Behaviors, Floating UI UX & Multimodal | R4 part, R6 & R8 part (Foveated awareness, N-way subsets, duo duels, couple stages, item fights, safe macros, UI state machine, Control Lease preemption, backoff bubble, multimodal) | M1, M2 | DONE |
| M5 | Settings Cascade, Telemetry Lab, AGY Bridge & v2+ Hooks | R5, R7 & R8 (3-tier cascade, Chat/Speech/Physical profiles, Telemetry Lab, Character Studio, Antigravity AI mode, MCP tools, AGY plugin bundle, <0.2ms GenUI lookup, MCP client bridge) | M1, M3, M4 | DONE |
| M6 | Final Acceptance Verification & Hardening | Acceptance Criteria (Pass 100% of E2E Tiers 1-4 tests including R8 & R9 suites, followed by Tier 5 adversarial coverage hardening) | M1, M2, M3, M4, M5, E2E Test Suite | DONE |

### Parallel Track: E2E Testing Track
- **Scope**: Requirement-driven, opaque-box test suites (Tiers 1–4) covering all 42 features in Feature Inventory; publishes `TEST_INFRA.md` and `TEST_READY.md`.
- **Dependencies**: none (derived from `ORIGINAL_REQUEST.md`).
- **Status**: DONE.

---

## Interface Contracts

### 1. `ghostnshell-core` $\leftrightarrow$ Host FFI / UI (`ghostnshell-ffi`)
```rust
#[repr(C, align(64))]
#[derive(Clone, Copy, Debug, bytemuck::Pod, bytemuck::Zeroable)]
pub struct CompanionStateSnapshot {
    pub companion_id: u32,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub scale_x: f32,
    pub scale_y: f32,
    pub rotation: f32,
    pub state_flags: u32,
    pub locomotion_state: u8,
    pub facing_left: bool,
    pub is_dragging: bool,
    pub is_grounded: bool,
    pub is_climbing: bool,
    pub current_action_id: u8,
    pub current_frame: u16,
    pub total_frames: u16,
    pub screen_width: i16,
    pub screen_height: i16,
    pub _pad_u8: [u8; 2],
    pub aura_intensity: f32,
    pub contact_shadow_y: f32,
    pub contact_shadow_opacity: f32,
}

pub trait EngineHostBindings {
    fn tick(&mut self, dt_seconds: f32) -> &[CompanionStateSnapshot];
    fn set_performance_mode(&mut self, mode: PerformanceMode);
    fn handle_drag(&mut self, id: u32, x: f32, y: f32);
    fn release_drag(&mut self, id: u32, vx: f32, vy: f32);
}
```

### 2. `ghostnshell-anim` $\leftrightarrow$ Catalog / Store
```rust
pub trait AnimationSource: Send + Sync {
    fn decode_frame(&self, frame_index: usize) -> FrameData;
    fn frame_count(&self) -> usize;
    fn frame_duration_ms(&self, frame_index: usize) -> u32;
    fn format_type(&self) -> AnimationFormat;
}

pub struct ShellManifest {
    pub id: String,
    pub name: String,
    pub date: String,
    pub download_count: u64,
    pub theme: ThemePalette,
    pub bio: String,
    pub quote: String,
    pub personality_prompt: String,
    pub actions: HashMap<String, ActionMetadata>,
}
```

### 3. `ghostnshell-ai` $\leftrightarrow$ Budget Engine
```rust
pub struct SpendReservation {
    pub reservation_id: u64,
    pub reserved_usd: f64,
    pub provider: String,
    pub model: String,
}

pub trait BudgetManager {
    fn reserve_spend(&self, estimated_usd: f64) -> Result<SpendReservation, BudgetExceededError>;
    fn commit_spend(&self, reservation: SpendReservation, actual_usd: f64);
    fn refund_reservation(&self, reservation: SpendReservation);
    fn current_spend_usd(&self) -> f64;
    fn hard_budget_cap_usd(&self) -> f64;
}
```

### 4. `ghostnshell-lab` $\leftrightarrow$ GenUI Lookup Engine
```rust
pub struct GenUiComponentLookup {
    pub hash_index: WyHashMap<u64, ComponentMetadata>,
    pub pq_embeddings: ProductQuantizerTable,
}

impl GenUiComponentLookup {
    pub fn query_component(&self, query_id_hash: u64, query_vector: &[f32; 128]) -> Option<&ComponentMetadata>;
}
// Latency guarantee: <= 0.080 ms on 1,000 items
```

---

## Code Layout
Target Directory: `.\GhostNShell 2.0`

```
GhostNShell 2.0/
├── Cargo.toml                      # Root Rust workspace manifest
├── dataflow.md                     # Live architectural dataflow specifications
├── docs/
│   └── MIGRATION_MAP.md            # v1-to-v2 component migration matrix
├── crates/
│   ├── ghostnshell-core/           # Kinematics, states, 64-byte snapshot, SPMC ring buffer
│   ├── ghostnshell-spatial/        # Spatial hash grid, boundary detection, collision resolution
│   ├── ghostnshell-anim/           # Multi-pipeline animation sequencer, Action Hook API
│   ├── ghostnshell-catalog/        # 44-shell catalog, sorting, search, store recipes
│   ├── ghostnshell-ai/             # Multi-provider AI hub, local Gemma, atomic budget engine
│   ├── ghostnshell-swarm/          # N-way subset interactions, duels, couple stages, safe macros
│   ├── ghostnshell-ui/             # UX state machine, backoff bubble, multimodal port
│   ├── ghostnshell-lab/            # Telemetry lab, GenUI lookup engine, MCP client bridge
│   ├── ghostnshell-ffi/            # C-ABI, Node-API (`napi-rs`), Android JNI, Wasm
│   └── ghostnshell-pipeline-sdk/   # Sprite and rig asset processing pipeline CLI
├── desktop/                        # Desktop Electron / Chromium Liquid-Glass frontend
│   ├── package.json
│   ├── src/
│   │   ├── main/
│   │   └── renderer/
│   │       ├── css/style.css       # Zero-border, liquid-glass styles
│   │       └── js/
└── android/                        # Android Jetpack Compose Liquid-Glass frontend
    ├── build.gradle.kts
    └── src/main/java/com/ghostnshell/
        └── ui/                     # Zero-border Compose cards & liquid-glass overlays
```

---

## Design Invariants
1. **Zero-Border Policy**: Strictly `border: none !important;` in all CSS, and zero Compose `Modifier.border` across all cards, modals, dropdowns, and overlays.
2. **Liquid-Glass Surfaces**: Elevated translucent paper/card styling with `backdrop-filter: blur(24px)` and soft ambient drop shadows.
3. **Pristine v1 Isolation**: Legacy files outside `GhostNShell 2.0` remain completely untouched.
