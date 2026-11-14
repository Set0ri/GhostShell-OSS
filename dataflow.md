# GhostShell — Dual-Stack Architecture & Working Dataflow Reference

This authoritative architecture document specifies the end-to-end dataflow, state machines, dual-stack host topologies, memory layouts, JSON-RPC 2.0 contracts, multimodal sensory hooks, animation pipelines, and shared canonical asset hierarchies across the GhostShell dual-stack repository:
- **GhostShell 1.0 Stack**: Production-hardened Electron desktop (`desktop_electron/`) and native Android (`app/`) hosts powered by 5 bespoke casings, dual materiality maps, 4-view custom Build Studio, zero-loss GIF89a action synthesis, ML Kit on-device screen analytics, and a tight 60dp overlay footprint.
- **GhostShell 2.0 Stack**: High-concurrency Rust workspace (`v2/crates/`), 16-state kinematics, foveated spatial hash grid, Nano-USD AI model hub, live OODA sensory loop, official `/agy-customizations` MCP bridge (`v2/plugins/ghostnshell-agy-bridge/`), and synchronized 2.0 Electron (`v2/apps/desktop/`) and Android (`v2/apps/android/`) hosts.
- **Shared Canonical Asset Hierarchy**: Unified `/assets/` tree (`characters/`, `textures/`, `brand/`, `recipes/`) with CC-BY-4.0 provenance metadata and secure BYO character pack validation.

---

## 1. Dual-Stack Cross-Platform Topology

```mermaid
flowchart TB
    subgraph CanonicalAssets["Shared Canonical Asset Tree (/assets/ & /packs/)"]
        CHARS["assets/characters/ (18 Tier-A CC-BY-4.0 Core Shells)\nghostshell, ghostshell_ghost, aria, kaori, vesper, ignis,\norbi_pink/navy, pip, cyra, viper, mentor_ta, antigravity,\ncyber_ta, starlight_witch, knight, cosmic_singularity, custom_holo_core\n+ packs/local_imported/ (50 Tier-B Ported Shells)"]
        TEXTURES["textures/\n#1 Thermoptic Weave\n#4 Satin Damascus Titanium"]
        BRAND["brand/final_exo_hood/\nMaster SVGs & Colorways"]
        RECIPES["recipes/eat_popcorn/\nDynamic Prop Overlays"]
        PROV["PROVENANCE.json\nCC-BY-4.0 Attribution & Hashes"]
    end

    subgraph Workbench["Live Browser Workbench (http://127.0.0.1:4173)"]
        RIG_SERVER["v2/apps/shell_ui_rig/server.js\nProxy to host_bridge + Progressive M1-M6 Checkpoints"]
    end

    subgraph Stack1["GhostShell 1.0 Production Stack"]
        subgraph Electron1["1.0 Electron Desktop (desktop_electron/)"]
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

        subgraph AgyPlugin["Official /agy-customizations Bridge (v2/plugins/ghostnshell-agy-bridge/)"]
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

## 2. GhostShell 1.0 Electron Desktop Architecture

GhostShell 1.0 provides a production-hardened Electron desktop application (`desktop_electron/`) featuring an interactive spatial companion overlay, custom casing selection, procedural 4-view candidate design, client-side GIF89a action synthesis, and strict sandbox isolation.

### 2.1 Five Bespoke Casings (`wardrobe.js`, `GhostShellCasings.kt`)

The Wardrobe and Stage showcase companions within 5 bespoke architectural casing environments, designed to elevate digital mascots into tangible, collectible artifacts:

| Casing ID | Display Name | Android Enum | Signature Materiality & Visual Architecture |
|---|---|---|---|
| `casing-alcove` | **Sanctuary Alcove** | `SANCTUARY_ALCOVE` | Architectural niche with warm ambient backdrop, thermoptic weave texture, soft arched top, and downward spotlight cone. |
| `casing-bubble` | **Liquid-Pearl Bubble** | `LIQUID_PEARL_BUBBLE` | Spherical iridescent glass bubble with liquid surface tension, Fresnel rim reflection, and specular gloss catchlight. |
| `casing-monolith` | **Quantum Levitation Monolith** | `ANTIGRAV_DAIS` | Suspended plinth crafted from brushed dark titanium (#4 Satin Damascus), supported by dual electromagnetic cyan field rings. |
| `casing-holo` | **Cybernetic Holo-Chamber** | `HEX_STASIS_CHAMBER` | Hexagonal holographic force-field chamber with cyber-cyan scanlines, floating telemetry readouts, and wireframe floor grid. |
| `casing-crystal` | **Biomorphic Crystal Prism** | `HOLO_MATRIX_CRADLE` | Faceted geometric crystal prism refracting ambient chromatic flares, internal caustic glints, and translucent paper planes. |

#### Architectural Specifications & Visual Layout

1. **Sanctuary Alcove (`casing-alcove` / `SANCTUARY_ALCOVE`)**:
   - Represents an architectural monastery niche.
   - Surface Styling: `background: radial-gradient(circle at 50% 18%, rgba(255, 255, 255, 0.16) 0%, rgba(241, 245, 249, 0.04) 70%);` paired with `textures/thermoptic_weave.jpg` texture blending.
   - Spotlight Geometry: Downward 45-degree ambient cone with soft Gaussian blur (`filter: blur(12px)`).
   - Inset Highlights: Specular arch crown highlight (`box-shadow: inset 0 2px 4px rgba(255, 255, 255, 0.45)`).
2. **Liquid-Pearl Bubble (`casing-bubble` / `LIQUID_PEARL_BUBBLE`)**:
   - Represents a floating spherical liquid-glass membrane.
   - Surface Styling: Translucent sphere with layered specular catchlights (`radial-gradient(circle at 35% 25%, rgba(255, 255, 255, 0.55) 0%, rgba(255, 255, 255, 0.08) 42%, transparent 72%)`).
   - Liquid Surface Tension: Outer halo blur with subtle chromatic fringe (`box-shadow: 0 12px 32px rgba(56, 189, 248, 0.18)`).
3. **Quantum Levitation Monolith (`casing-monolith` / `ANTIGRAV_DAIS`)**:
   - Represents an advanced electromagnetic suspension plinth.
   - Surface Styling: Machined folded titanium plinth overlaid with `textures/satin_damascus.jpg` (`background-size: cover`).
   - Dual Electromagnetic Field Rings: Concentric cyan laser ring overlays (`#38BDF8` at 65% opacity) cast above and below the plinth.
   - Ground Shadow: Floating ambient contact shadow (`box-shadow: 0 24px 48px -12px rgba(15, 23, 42, 0.65)`).
4. **Cybernetic Holo-Chamber (`casing-holo` / `HEX_STASIS_CHAMBER`)**:
   - Represents a high-tech containment stasis unit.
   - Hexagonal Mesh: Procedural SVG telemetry wireframe displaying grid coordinates and live diagnostic readouts.
   - Scanline Animation: Horizontal animated scanline sweep (`linear-gradient(180deg, transparent 0%, rgba(45, 212, 191, 0.12) 50%, transparent 100%)`).
5. **Biomorphic Crystal Prism (`casing-crystal` / `HOLO_MATRIX_CRADLE`)**:
   - Represents a multifaceted mineral crystal prism.
   - Faceted Geometry: 8-facet polygonal clip path (`polygon(25% 0%, 75% 0%, 100% 25%, 100% 75%, 75% 100%, 25% 100%, 0% 75%, 0% 25%)`).
   - Internal Caustics: Dynamic chromatic aberration splitting white light into violet `#A855F7` and mint `#2DD4BF` flares.

#### Casing State Machine & Persistence Workflow

```mermaid
sequenceDiagram
    autonumber
    participant User as User Interaction
    participant Wardrobe as Wardrobe Component (wardrobe.js)
    participant DOM as Rendered Cards & Stage (#stageMascot)
    participant Preload as Preload Bridge (preload.js)
    participant Settings as Settings Store (desktop_settings.json)

    User->>Wardrobe: Click #btnCasingSelector Toolbar Button
    Wardrobe->>Wardrobe: Cycle to Next Casing in CASING_VARIANTS (modulo 5)
    Wardrobe->>DOM: Remove Old Casing Class & Add New Casing Class
    Wardrobe->>DOM: Update #stageMascot Pedestal Surface
    Wardrobe->>DOM: Update Button aria-label & Tooltip
    Wardrobe->>Preload: window.ghostShellApi.saveSettings({ active_casing_id: casingId })
    Preload->>Settings: Atomic Flush to disk (desktop_settings.json)
    Settings-->>User: Visual Casing State Preserved Across Restarts
```

- **Theme-Adaptive Fallback (`THEME_ADAPTIVE`)**:
  - When `active_casing_id` is set to `theme_adaptive` (or unset), the runtime evaluates the active theme palette:
    - Light Theme (`GOOGLE_LIGHT`): Automatically activates `SANCTUARY_ALCOVE`.
    - Dark Theme (`GOOGLE_DARK`, `NEON_COSMOS`, `OBSIDIAN`): Automatically activates `LIQUID_PEARL_BUBBLE`.
- **Android Parity Implementation**:
  - In Android `GhostShellProfileAndCardPanels.kt`, `GhostShellAdaptiveShellCasing` maps `active_shell_casing_variant` directly to Compose components: `SanctuaryAlcoveDais`, `LiquidPearlBubbleDais`, `AntigravDaisPlinth`, `HexStasisChamberDais`, and `CrystalPrismDais`.

### 2.2 Dual Materiality Maps (#1 Twill & #4 Damascus)

To enforce tactile luxury without visual clutter, GhostShell 1.0 embeds dual bespoke physical texture maps across elevated surfaces:

1. **Material #1: Thermoptic Acoustic Twill (`/assets/textures/thermoptic_weave.jpg`)**:
   - High-density woven fabric texture with micro-perforations designed for acoustic absorption and warm diffused reflectivity.
   - Applied via `WorkspaceThermopticWeaveBackdrop` on Sanctuary Alcove backgrounds, drawer backdrops, and elevated dialog plates.
2. **Material #2: Satin Damascus Titanium (#4 Damascus) (`/assets/textures/satin_damascus.jpg`)**:
   - Acid-etched folded damascus titanium grain featuring undulating wavy pattern contours with dual acoustic hex resonators.
   - Applied via `SatinDamascusSurfaceOverlay` on left navigation rails, deck surfaces, structural cards, and Quantum Monolith plinths.
   - Paired with an overhead specular rim catchlight (`linear-gradient(180deg, rgba(255, 255, 255, 0.28) 0%, transparent 28%)`).
3. **Strict Zero Borders Policy (`border: none !important;`)**:
   - Strictly enforced across 100% of cards, dialogs, buttons, modals, and casings.
   - Separation of visual depth is achieved exclusively through optical backdrop blur (`backdrop-filter: blur(24px)`), ambient drop shadows, and subtle textural contrast—never through solid strokes or borders.

### 2.3 4-View Custom Shell Build Studio (`build_studio.js`)

The Custom Shell Build Studio provides an interactive 4-view turnaround designer allowing creators to draft, review, greenlight, and register bespoke companions:

```mermaid
stateDiagram-v2
    [*] --> IDLE
    IDLE --> DRAFTING: Open Studio (initDraft)
    DRAFTING --> VALIDATING: User Edits Parameters
    VALIDATING --> REVIEWED: Name >= 2 chars, Views Valid
    VALIDATING --> DRAFTING: Validation Fails (Error Displayed)
    REVIEWED --> GREENLIT: User Clicks Greenlight
    REVIEWED --> DRAFTING: User Clicks Revise / Edit
    GREENLIT --> ACTIONS_GENERATED: generateActions()
    ACTIONS_GENERATED --> REGISTERED: registerShell()
    REGISTERED --> [*]: Injected to Wardrobe & Stage
```

#### Canonical Views & Actions

- **4 Canonical Turnaround Views**:
  1. `perspective`: 3/4 isometric companion view for volumetric depth, lighting, and general silhouette assessment.
  2. `front`: Orthographic front view verifying facial expression, eye glints, and symmetric alignment.
  3. `side`: Orthographic profile view (left/right) checking depth, accessory protrusion, and posture.
  4. `back`: Orthographic rear view inspecting hair flow, cape/cowl drapery, and tail mechanics.
- **4 Canonical Procedural Actions**:
  1. `idle`: Subtle breathing bob, eye blink cadence, and ambient floating drift (4–8 frames).
  2. `walk`: Purposeful horizontal stride with ground contact squash and arm swing (4–8 frames).
  3. `jump`: Upward crouch launch, apex pause, and cushioned landing squash (4–8 frames).
  4. `special`: Signature ability, theme transformation, or interactive emote (6–12 frames).

#### Candidate Data Contract (`CandidateShellSpec`)

```typescript
interface CandidateShellSpec {
  name: string;               // Display name (min 2 chars, trimmed)
  archetype: string;          // CYBER_SHINOBI, CHIBI_SPIRIT, MECHA_COWL, KAWAII_FAMILIAR, HOODED_EXO
  baseColor: string;          // Hex color code (e.g. #38BDF8)
  accentColor: string;        // Secondary accent hex (e.g. #818CF8)
  hairStyle: string;          // spiky_cyber, twin_tails, sleek_bob, flowing_mane, hooded
  outfit: string;             // stealth_nanoweave, battle_kimono, pilot_suit, casual_overalls
  accessories: string;        // none, holo_visor, demon_horns, straw_hat, halo_disc, cat_ears, headband
  aura: string;               // Signature glow hex (e.g. #2DD4BF)
  views: {
    perspective: string;      // Base64 PNG data URI (256x256)
    front: string;            // Base64 PNG data URI (256x256)
    side: string;             // Base64 PNG data URI (256x256)
    back: string;             // Base64 PNG data URI (256x256)
  };
}
```

#### Generated Action Package Contract (`ActionDeliverablePackage`)

```typescript
interface ActionDeliverablePackage {
  idle: string;               // Base64 GIF89a URI (4-8 frames, 42ms/frame, looping)
  walk: string;               // Base64 GIF89a URI (6-8 frames, 42ms/frame, looping)
  jump: string;               // Base64 GIF89a URI (6 frames, 42ms/frame, non-looping hold)
  special: string;            // Base64 GIF89a URI (8-12 frames, 42ms/frame, one-shot)
  metadata: {
    canvasWidth: 256;
    canvasHeight: 256;
    colorCount: number;       // <= 256 colors
    hasTransparency: true;
    generatedAt: number;      // Unix epoch timestamp
  };
}
```

#### Registration & Wardrobe Injection Workflow

1. **Continuous Turntable Review**:
   - The review stage offers continuous 360-degree turntable rotation cycling through `perspective` -> `front` -> `side` -> `back` at 1.5s intervals, or manual view inspection via scrubber chips.
2. **Deterministic Custom Identifier Format**:
   - Registered custom companions receive a timestamped slug: `custom_<timestamp>_shimeji` (e.g. `custom_1731110400000_shimeji`).
3. **Live Inventory Hydration**:
   - Upon registration, `studio.registerShell()` appends the shell record to the active companion inventory, invokes persistence via `ghostShellApi.saveSettings`, refreshes the Wardrobe grid, and automatically stages the new mascot on the active pedestal.

### 2.4 Pure-JS GIF89a Action Animation Generator (`gif_encoder.js`)

To synthesize exportable companion animations without external binaries, GhostShell 1.0 includes an in-browser pure-JavaScript GIF89a encoder:

#### Binary GIF89a Stream Architecture

```
+-------------------------------------------------------------+
| Header: "GIF89a" (6 bytes: 0x47 0x49 0x46 0x38 0x39 0x61)   |
+-------------------------------------------------------------+
| Logical Screen Descriptor (7 bytes: Width, Height, GCT Flag)|
+-------------------------------------------------------------+
| Global Color Table (768 bytes: 256 RGB entries, idx 0 alpha)|
+-------------------------------------------------------------+
| Netscape 2.0 Loop Extension (19 bytes: Infinite Looping)     |
+-------------------------------------------------------------+
| REPEATED FOR EACH FRAME:                                    |
|   +-------------------------------------------------------+ |
|   | Graphic Control Extension (8 bytes: Disposal 2, Delay)| |
|   +-------------------------------------------------------+ |
|   | Image Descriptor (10 bytes: Left, Top, Width, Height) | |
|   +-------------------------------------------------------+ |
|   | Table-Based LZW Raster Data (Variable Sub-Blocks)     | |
|   +-------------------------------------------------------+ |
+-------------------------------------------------------------+
| Trailer: 0x3B (1 byte: End of Stream)                       |
+-------------------------------------------------------------+
```

1. **Logical Screen Descriptor**: Canvas dimensions ($W \times H$), packed fields (Global Color Table Flag = 1, Color Resolution = 8, Sort Flag = 0, GCT Size = 7 [256 colors]), background color index = 0, pixel aspect ratio = 0.
2. **Global Color Table (GCT)**: 768 bytes ($256 \times 3$ RGB). Color index 0 is strictly reserved for `#00000000` alpha transparency.
3. **Netscape 2.0 Looping Extension**: Application extension block enforcing infinite looping (`0x21 0xFF 0x0B NETSCAPE2.0 0x03 0x01 0x00 0x00 0x00`).
4. **Graphic Control Extension (GCE)**: 8-byte sub-block preceding each frame:
   - Disposal Method: `2` (`Restore to Background`), preventing frame trailing artifacts.
   - Transparent Color Flag: `1` (enabled).
   - Transparent Color Index: `0`.
   - Frame Delay: Specified in hundredths of a second ($10\text{ms}$ centiseconds), sanitized to a minimum of $2\text{cs}$ ($20\text{ms}$) to prevent browser CPU pegging.
5. **Table-Based LZW Raster Data**: Variable-length LZW code stream (2 to 12 bits) with Clear and End-of-Information markers.
6. **Trailer**: Terminating byte `0x3B`.

#### Face/Eye-Weighted Color Quantization Algorithm

- Evaluates 24-bit RGBA pixels and computes a spatial significance matrix.
- Pixels belonging to the upper-center quadrant (facial features, eye glints, signature aura motes) receive a $2.5\times$ variance penalty during median-cut color quantization.
- Guarantees that delicate eye highlights and skin tones are never washed out by broad clothing or background color clusters.

### 2.5 Sandboxed Electron IPC Allowlist & CSP Policy

To maintain zero-trust security across Desktop 1.0, Electron renderers run under strict isolation:

```
[Renderer Process: overlay_app.js / wardrobe.js / build_studio.js]
                          │
                          ▼ (contextBridge: window.ghostShellApi)
[Preload Boundary: desktop_electron/preload.js (contextIsolation: true, sandbox: true, channel allowlists)]
                          │
                          ▼ (ipcRenderer.send / ipcRenderer.invoke)
[Main Process: desktop_electron/main.js (Strict Channel Allowlist, validateSenderFrame & State Management)]
```

#### IPC Channel Allowlist

| Channel Name | Flow Type | Security Function & Access Scope |
|---|---|---|
| `window-minimize` | One-Way Send | Minimizes the active window |
| `window-maximize` | One-Way Send | Toggles window maximized state |
| `window-is-maximized` | Two-Way Invoke | Returns boolean maximization state |
| `window-set-bounds` | One-Way Send | Clamps and updates window bounds `{ x, y, width, height }` |
| `window-get-bounds` | Two-Way Invoke | Returns current display-relative window bounds |
| `get-display-topology`| Two-Way Invoke | Returns multi-monitor virtual workspace layout |
| `window-close` | One-Way Send | Safely closes active window and releases resources |
| `focus-dashboard` | One-Way Send | Restores and brings the main dashboard to foreground |
| `deploy-shell` | Two-Way Invoke | Spawns companion mascot by shell ID onto desktop overlay |
| `recall-shell` | Two-Way Invoke | Despawns active companion mascot from desktop overlay |
| `get-deployed-shells`| Two-Way Invoke | Returns list of currently active companion IDs |
| `save-settings` | Two-Way Invoke | Persists sanitized configuration to `desktop_settings.json` |
| `get-settings` | Two-Way Invoke | Returns cached configuration dictionary |
| `trigger-action` | Two-Way Invoke | Dispatches `{ shellId, action }` animation trigger |
| `send-chat-message` | Two-Way Invoke | Routes conversational prompt `{ shellId, text, model }` to AI hub |
| `capture-screen-thumbnail`| Two-Way Invoke| Captures desktop frame via `desktopCapturer` with clock masking |
| `sensory-get-permissions`| Two-Way Invoke | Returns microphone and screen capture permission status |
| `sensory-set-permission` | Two-Way Invoke | Updates permission state for specific sensory modality |
| `sensory-set-privacy-shield`| Two-Way Invoke| Pauses all outbound multimodal screen and voice streaming |
| `true-ai-query` | Two-Way Invoke | Dispatches structured OODA query to active intelligence backend |
| `set-ignore-mouse-events`| One-Way Send | Updates overlay click-through pass-through geometry |
| `broadcast-to-overlay`| One-Way Send | Relays state synchronization event to overlay window |
| `broadcast-to-dashboard`| One-Way Send | Relays state synchronization event to dashboard window |
| `overlay-message` | Main Event | Subscribes renderer to overlay broadcast messages |
| `dashboard-message` | Main Event | Subscribes renderer to dashboard broadcast messages |
| `state-update` | Main Event | Subscribes renderer to global companion snapshot broadcasts |

#### Virtual Desktop Multi-Monitor Topology Solver (`computeVirtualDesktopTopology`)

When calculating screen real estate across heterogeneous multi-monitor configurations, Desktop 1.0 reconciles arbitrary physical display bounds into a contiguous virtual plane:

$$\text{VirtualLeft} = \min_{d \in \text{Displays}}(d.\text{bounds.x}), \quad \text{VirtualTop} = \min_{d \in \text{Displays}}(d.\text{bounds.y})$$
$$\text{VirtualRight} = \max_{d \in \text{Displays}}(d.\text{bounds.x} + d.\text{bounds.width})$$
$$\text{VirtualBottom} = \max_{d \in \text{Displays}}(d.\text{bounds.y} + d.\text{bounds.height})$$

The overlay window spans the complete bounding box `[VirtualLeft, VirtualTop, VirtualRight - VirtualLeft, VirtualBottom - VirtualTop]` with transparent pass-through, while individual companion physics step against their current monitor's specific work-area floor line (`SPI_GETWORKAREA`).

#### Atomic Settings Persistence Implementation (`main.js`)

To prevent JSON corruption during abrupt system shutdowns or concurrent IPC writes, `main.js` implements atomic swap writes:

```javascript
ipcMain.handle('save-settings', async (_event, patch) => {
  if (!patch || typeof patch !== 'object') {
    throw new Error('Invalid settings payload: must be an object');
  }
  const current = loadSettings();
  const sanitized = {};
  for (const [k, v] of Object.entries(patch)) {
    if (k in DEFAULT_SETTINGS) {
      sanitized[k] = v;
    }
  }
  const merged = { ...current, ...sanitized };
  const tmpPath = `${settingsPath}.tmp.${Date.now()}`;
  fs.writeFileSync(tmpPath, JSON.stringify(merged, null, 2), 'utf8');
  fs.renameSync(tmpPath, settingsPath);
  cachedSettings = merged;
  if (overlayWindow && !overlayWindow.isDestroyed()) {
    overlayWindow.webContents.send('state-update', { settings: merged });
  }
  return { success: true, settings: merged };
});
```

#### Content Security Policy (CSP)

Desktop 1.0 headers enforce strict origin lockdown:
```http
Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self' https:; font-src 'self'; media-src 'self' data: blob:;
```
- Blocks remote script injection (`script-src 'self'`).
- Permits local base64/blob image and GIF rendering (`img-src 'self' data: blob:`).
- Restricts network calls exclusively to secure HTTPS AI endpoints (`connect-src 'self' https:`).

---

## 3. GhostShell 1.0 Android Architecture

GhostShell 1.0 provides a native Android implementation (`app/`) written in Kotlin and Jetpack Compose, featuring an on-device ML Kit screen comprehension pipeline and an exact mathematical overlay geometry solver.

### 3.1 Android ML Kit Screen Analyzer + Gemini Vision Pipeline (`LocalScreenAnalyzer.kt`)

`LocalScreenAnalyzer` delivers privacy-first, on-device contextual awareness by analyzing screen captures in under $150\text{ms}$ without sending raw pixels over the network:

```mermaid
flowchart TD
    BITMAP["Screen Capture Bitmap (ScreenCaptureEngine)"] --> METRICS["1. Pixel Metrics Analysis (calculateVisualMetrics)\n32x32 Sampling Grid, Mean Luminance, Theme, AMOLED"]
    BITMAP --> MLKIT["2. On-Device Text Recognition (recognizeTextFromBitmap)\nGoogle ML Kit Latin TextRecognizer (<2000ms Timeout)"]
    
    METRICS --> CLASSIFY["3. Content Classification (classifyScreenContent)\nApp Category, Headline Extraction, Keywords"]
    MLKIT --> CLASSIFY
    
    CLASSIFY --> SYNTHESIS["4. Persona Observation Synthesis (synthesizePersonaObservation)\nGoal-Aligned Companion Dialogue Generation"]
    
    SYNTHESIS --> INSIGHT["ScreenInsight Output\nappCategory, headline, isDarkMode, summary"]
    
    BITMAP -.->|If Online & High-Level Reasoning Requested| GEMINI["Gemini Vision Fallback Pipeline\nMultimodal Cloud Analysis"]
    GEMINI -.->|On Network Timeout / Failure| SYNTHESIS
```

#### 4-Stage Analysis Execution

1. **Stage 1: Pixel Metrics Extraction (`calculateVisualMetrics`)**:
   - Samples a uniform $32 \times 32$ point grid across the screen bitmap ($1,024$ sample points).
   - Computes ITU-R BT.601 perceptual luminance: $L = 0.299R + 0.587G + 0.114B$.
   - Determines theme mode: `isDarkMode = meanLuminance < 0.42f`.
   - Computes AMOLED black ratio: samples with $R < 12 \land G < 12 \land B < 12$; `isAmoledBlack = darkRatio > 0.65f`.
   - Determines orientation: `isPortrait = height >= width`.
   - Samples top 8% of the viewport to extract primary status bar / app header color signature.
2. **Stage 2: On-Device ML Kit Text Recognition (`recognizeTextFromBitmap`)**:
   - Feeds `InputImage.fromBitmap(bitmap, 0)` into `TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)`.
   - Wrapped in `withTimeoutOrNull(2000L)` coroutine guard to guarantee non-blocking UI execution.
   - Extracts bounding boxes and text strings structured into TextBlocks, lines, and words.
3. **Stage 3: Screen Content Classification (`classifyScreenContent`)**:
   - Matches recognized text against keyword taxonomies across 7 categories:
     - `Development`: IDE, terminal, git, build, debug, kotlin, rust, python, compiler, gradle, cargo.
     - `Browser / Reading`: search, wiki, article, documentation, stack overflow, news, blog, arxiv.
     - `Communication`: messages, chat, slack, discord, email, inbox, telegram, signal, whatsapp.
     - `Media / Entertainment`: video, youtube, music, spotify, streaming, twitch, podcast, movie.
     - `Social`: feed, timeline, twitter, reddit, instagram, profile, follower, thread.
     - `Productivity`: calendar, docs, sheets, notes, tasks, kanban, meeting, notion, obsidian.
     - `System / Home`: launcher, settings, battery, wifi, bluetooth, downloads, storage.
   - Extracts prominent headline from the largest and boldest text blocks near the upper half of the screen.
   - Extracts top keywords while stripping common stop words and personal identifiers.
4. **Stage 4: Persona Observation Synthesis (`synthesizePersonaObservation`)**:
   - Combines app category, headline, theme metrics, and keywords with the active companion profile (`CompanionProfile`).
   - Generates dynamic, contextual speech displayed above the mascot's head in the floating overlay.
5. **Gemini Vision Cloud Fallback**:
   - When online and detailed visual reasoning is requested, the screen capture is compressed and dispatched to Gemini 1.5/2.0 Flash.
   - If the cloud request experiences latency or errors, `LocalScreenAnalyzer` results are utilized seamlessly with zero dropped frames.

#### On-Device Visual Metric Calculation (`LocalScreenAnalyzer.kt`)

```kotlin
fun calculateVisualMetrics(bitmap: Bitmap): VisualMetrics {
    val width = bitmap.width
    val height = bitmap.height
    val isPortrait = height >= width

    var totalLuminance = 0.0
    var darkPixelCount = 0
    var sampleCount = 0

    val stepX = (width / 32).coerceAtLeast(1)
    val stepY = (height / 32).coerceAtLeast(1)

    for (y in 0 until height step stepY) {
        for (x in 0 until width step stepX) {
            val pixel = bitmap.getPixel(x, y)
            val r = Color.red(pixel) / 255.0
            val g = Color.green(pixel) / 255.0
            val b = Color.blue(pixel) / 255.0
            val lum = 0.299 * r + 0.587 * g + 0.114 * b
            totalLuminance += lum
            if (r < 0.05 && g < 0.05 && b < 0.05) darkPixelCount++
            sampleCount++
        }
    }
    val meanLuminance = (totalLuminance / sampleCount).toFloat()
    return VisualMetrics(
        isPortrait = isPortrait,
        meanLuminance = meanLuminance,
        isDarkMode = meanLuminance < 0.42f,
        isAmoledBlack = (darkPixelCount.toFloat() / sampleCount) > 0.65f,
        averageTopColor = bitmap.getPixel(width / 2, (height * 0.04).toInt().coerceAtMost(height - 1))
    )
}
```

### 3.2 Overlay Geometry Solver, Tight Footprint & 60dp Mascot Scaling (`OverlayGeometry.kt`)

`OverlayGeometry.kt` provides the authoritative mathematical spatial layout for the Android WindowManager floating overlay, maintaining 1:1 behavioral synchronization with Desktop:

#### Geometric Invariants & Sizing Equations

- **Mascot Scale & Proportions**:
  $$\text{MascotBaseSize} = 120\text{dp}, \quad \text{Default Scale} = 0.50f \quad \Longrightarrow \quad \text{MascotSize} = 60\text{dp}$$
  - Labeled as `"100%"` default in UI sliders.
  - Scale Presets: `75%` ($45\text{dp}$), `100%` ($60\text{dp}$), `145%` ($87\text{dp}$).
  - Senior-accessible minimum touch hit target: $\text{MinMascotHitTarget} = 48\text{dp}$.
- **Vertical Crown Headroom**:
  $$\text{MascotCrownHeadroom} = 36\text{dp}$$
  - Dedicated transparent headroom above mascot crown ensuring notification bubbles ($28 \times 27\text{dp}$), floating `Zzz` sleep waves, and hover pills never clip against the window edge.

#### Two-Tone Outward-Expanding 3-Button Tray Architecture

- **Locked Tray Height**: $\text{ActionTrayHeight} = 126\text{dp}$ across spine and outward drawers.
- **Corner Radius**: $\text{ActionTrayCornerRadius} = 23\text{dp}$ (pill squircle curve).
- **Spine Dimensions**: $\text{ActionDockWidth} = 46\text{dp}$ (darker matte-velvet surface housing Talk, Vision, and Settings icons).
- **Vision Drawer**: $\text{VisionTrayWidth} = 132\text{dp}$ ($2 \times 3$ action grid).
- **Settings Drawer**: $\text{SettingsTrayWidth} = 172\text{dp}$ ($3 \times 3$ action grid).

#### Mathematical Spatial Solver Equations

1. **Side Wing Placement (`solveSideWingPlacement`)**:
   $$\text{WingX}_{\text{left}} = \text{MascotX} - \text{ActionDockWidth} - \text{ElementGap}$$
   $$\text{WingX}_{\text{right}} = \text{MascotX} + \text{MascotSize} + \text{ElementGap}$$
   - Prefers `left-wing` on open stage so drawer expansions spread cleanly without covering the mascot's face.
2. **Speech Bubble Placement (`solveSpeechBubblePlacement`)**:
   - Side-by-Side Coexistence (Variant B):
     $$\text{Clearance}_{\text{lateral}} = |\text{BubbleCenterX} - \text{MascotCenterX}| \ge 18\text{dp} \quad (\text{VariantBLateralClearance})$$
   - Edge / Portrait Vertical Stack Fallback:
     $$\text{BubbleTop} = \min(\text{CrownY} - 15\text{dp}, \; \text{WingTop} - 12\text{dp}) - \text{BubbleHeight}$$
3. **Mode Switching FSM**:
   - Tapping companion with L5 Talk composer open closes both composer and paired message (preserving draft text) and opens 3-button tray (`SwitchedToTray`).
   - Tapping companion with tray open dismisses all chrome back to Pure Ambient Idle (`UiClosed`).
   - Snooze deep sleep displays floating $z \cdot z \cdot Z$ waves for $4,800\text{ms}$ (`SNOOZE_ZZZ_TOTAL_MS`) before fading away into complete silence. Companions wake on 1 tap.
4. **Pre-Snap Ballistic Fling Trajectory (`VelocityTracker`)**:
   - Android `ShellOverlayView.kt` samples historical touch events over rolling 100ms windows:
     $$v_x = \text{clamp}(v_{x,\text{tracker}}, -2500\text{dp/s}, 2500\text{dp/s}), \quad v_y = \text{clamp}(v_{y,\text{tracker}}, -2500\text{dp/s}, 2500\text{dp/s})$$
   - On finger lift (`ACTION_UP`), if $\sqrt{v_x^2 + v_y^2} \ge 120\text{dp/s}$, the companion enters an airborne ballistic arc with gravity damping $g = 980\text{dp/s}^2$ and floor restitution coefficient $e = 0.52$.

---

## 4. Shared Canonical Asset & Two-Tier BYO Pack Architecture

GhostShell eliminates redundant asset duplicates across Desktop and Android by establishing a single canonical `/assets/` directory at the repository root alongside a two-tier shell architecture:

- **Tier A (Public Repo `assets/characters/<clean_slug>/`)**: 18 verified first-party original/procedural CC-BY-4.0 shells (`antigravity`, `aria`, `cyber_ta`, `cyra`, `ghostshell`, `ghostshell_ghost`, `ignis`, `kaori`, `knight`, `mentor_ta`, `orbi_navy`, `orbi_pink`, `pip`, `starlight_witch`, `vesper`, `viper`, plus 2 procedural shells `cosmic_singularity`, `custom_holo_core`). Each has clean IDs, a `shell.toml` manifest, backward-compatibility alias in `normalize_shell_id`, and CC-BY-4.0 attribution in `PROVENANCE.json`.
- **Tier B (Local Migration CLI & Gitignored Runtime Pack)**: `tools/migrate_local_shells.py` ports all 50 remaining shells with 100% cleaned-up, IP-clean canonical names & `shell.toml` manifests (0 raw franchise names, 0 `_24fps`/`_12fps` suffixes) into the gitignored `packs/local_imported/` runtime pack mounted by `assets.rs`. All 68 cleaned shells run locally on Desktop & Android while `GhostShell-oss-release` Git stays 100% clean under `verify_hygiene.py --strict` (< 105 MB).

### 4.1 Canonical Root `/assets/` Directory Layout & Provenance

```
assets/
├── characters/                # 16 Physical Core First-Party CC-BY-4.0 Directories (+2 Procedural)
│   ├── ghostshell/            # Primary mech shell (strips, GIFs, 1K portrait, hook.json, shell.toml)
│   ├── ghostshell_ghost/      # Unbound spirit pilot companion (deploy/eject morph partner)
│   ├── aria/                  # Aria companion
│   ├── kaori/                 # Kaori companion
│   ├── vesper/                # Vesper companion
│   ├── ignis/                 # Ignis companion
│   ├── orbi_pink/             # Orbi Pink companion
│   ├── orbi_navy/             # Orbi Navy companion
│   ├── pip/                   # Pip companion
│   ├── cyra/                  # Cyra companion
│   ├── viper/                 # Viper companion
│   ├── mentor_ta/             # Mentor TA companion (cleaned from hot_ta)
│   ├── antigravity/           # Antigravity companion
│   ├── cyber_ta/              # Cyber TA companion (cleaned from antigravity_ta_24fps)
│   ├── starlight_witch/       # Starlight Witch companion (cleaned from antigravity_witch_24fps)
│   └── knight/                # Knight companion
├── textures/                  # Materiality Texture Maps
│   ├── satin_damascus.jpg     # Material #4 Satin Damascus Titanium map
│   └── thermoptic_weave.jpg   # Material #1 Thermoptic Acoustic Twill map
├── brand/                     # Official Brand Vectors & Assets
│   └── final_exo_hood/        # Master SVGs, mark colorways, and dossier
├── recipes/                   # Non-Destructive Action Recipes & Prop Layers
│   └── eat_popcorn/           # recipe.json + prop overlay sprite
└── PROVENANCE.json            # CC-BY-4.0 Licensing Manifest, Author Set0ri & SHA-256 Hashes
```

#### Core Companion Roster Specification (Tier-A CC-BY-4.0 Shells)

| Slug | Canonical Name | Behavioral Archetype | Delivery Formats | Visual Architecture & Persona |
|---|---|---|---|---|
| `ghostshell` | **GhostShell** | `MethodicalNavigator` | 24fps strips, GIFs, 1K portrait | Primary mechanized teal armor chassis with cockpit sync and radial sync pulse. |
| `ghostshell_ghost` | **Ghost Pilot** | `CosmicFloat` | 24fps strips, GIFs, 1K portrait | Pure-white ethereal spirit companion; unbound pilot of the GhostShell mech chassis. |
| `aria` | **Aria** | `AloofConfident` | Multi-pose PNGs, GIFs | Classic twin-tail companion with calm poise, tsundere quips, and teacup gestures. |
| `kaori` | **Kaori** | `ChibiCelebrator` | Multi-pose PNGs, GIFs | Cheerful festival spirit with cherry blossom floral motifs and rhythmic celebration claps. |
| `vesper` | **Vesper** | `DynamicRusher` | Multi-pose PNGs, GIFs | High-mobility nocturnal operative with violet shadow cloak and quick-evasion leaps. |
| `ignis` | **Ignis** | `Hyperactive` | Multi-pose PNGs, GIFs | Fiery energetic companion with solar flares, burst dash, and playful spark bursts. |
| `orbi_pink` | **Orbi Pink** | `CosmicFloat` | Multi-pose PNGs, GIFs | Cute pastel pink spherical drone companion with levitation ring and gentle bobbing. |
| `orbi_navy` | **Orbi Navy** | `StoicWanderer` | Multi-pose PNGs, GIFs | Tactical navy-blue reconnaissance sphere with sensor visor and deliberate scan patrols. |
| `pip` | **Pip** | `TimidCurious` | Multi-pose PNGs, GIFs | Petite wisp companion that peeks shyly from behind window borders and cowers on drag. |
| `cyra` | **Cyra** | `DynamicRusher` | Multi-pose PNGs, GIFs | Cyberpunk vanguard warrior woman with bronze skin, platinum braid, and cyan cyber-arm. |
| `viper` | **Viper** | `AloofConfident` | Multi-pose PNGs, GIFs | Tactical covert operative with venom-green optics, silenced sidearm, and stealth crawl. |
| `mentor_ta` | **Mentor TA** | `Hyperactive` | Multi-pose PNGs, GIFs | Academic mentor teaching assistant with glasses, clipboards, and grading stamps. |
| `antigravity` | **Antigravity** | `CosmicFloat` | 24fps strips, GIFs, 1K portrait | Zero-G floating companion with floating orbital halo and starlight particle mist. |
| `cyber_ta` | **Cyber TA** | `AloofConfident` | 34x24fps horizontal strips | True 24fps Cyberpunk teaching assistant in dark cargo overalls and cyber sneakers. |
| `starlight_witch` | **Starlight Witch** | `ChibiCelebrator` | 24fps horizontal strips | 24fps magical academia witch with floating star wand and spellbook floating glide. |
| `knight` | **Retro Knight** | `StoicWanderer` | Multi-pose PNGs, vector rig | Pixelated chivalric knight with silver plate armor, kite shield, and dignified salute. |
| `cosmic_singularity` | **Cosmic Core** | `CosmicFloat` | Procedural Vector Rig | Parametric procedural energy singularity with orbital accretion rings. |
| `custom_holo_core` | **Holo Core** | `MethodicalNavigator` | Procedural Vector Rig | Parametric holographic prism core with reactive vector nodes. |

- **Open Source Licensing**: Code is licensed under MIT; assets are licensed under CC-BY-4.0.
- **Provenance Manifest (`/assets/PROVENANCE.json`)**: Details asset origin, licensing, author (`Set0ri`), and cryptographic SHA-256 hashes across all tracked bitmaps, strips, and vector files.

### 4.2 Dynamic Symlink & Asset Resolution DAG (1.0 & 2.0 Parity)

```mermaid
flowchart TD
    ROOT["Canonical Root Assets (/assets/)"] --> CHARS["assets/characters/ (16 Core Directories)"]
    ROOT --> TEXTURES["assets/textures/ (Materiality Maps)"]
    ROOT --> BRAND["assets/brand/ (Brand Vectors)"]
    ROOT --> RECIPES["assets/recipes/ (Prop Recipes)"]

    CHARS --> ELEC1["Desktop 1.0 (desktop_electron/)\nRelative Path: ../../assets/characters"]
    CHARS --> AND1["Android 1.0 (app/)\nGradle: assets.srcDirs('../assets')"]
    CHARS --> ELEC2["Desktop 2.0 (v2/apps/desktop/)\nplatform_hal.js: assets/characters"]
    CHARS --> AND2["Android 2.0 (v2/apps/android/)\nGradle: assets.srcDirs('../../../../assets')"]
    CHARS --> RUST["Rust Engine (v2/crates/ghostnshell-catalog/)\nNative Path: assets/characters/"]

    subgraph ResolutionEngine["Bidirectional Reciprocal Candidate Resolution DAG"]
        BASE["Base Shell Query (e.g. 'antigravity', 'luffy')"] <-->|"Reciprocal Candidate Lookup"| STRIP["24fps Cinema Strip (e.g. 'antigravity_ta_24fps')"]
        ALIAS["Canonical Alias Normalization\ntoko -> aria, zero_two -> zerotwo, retro_knight -> knight"] --> CANON["Canonical Slug"]
        PROP["Action Recipe Layer (<div class='companion-prop-overlay'>)\nNon-Destructive Prop Overlay (eat_popcorn)"] --> RENDER["Composite Sprite Rendering"]
    end
```

- **Zero Asset Duplication**: Desktop and Android project trees mount the root `/assets/` directory directly during build and packaging, eliminating redundant multi-megabyte sprite copies.
- **Bidirectional Reciprocal Resolution**: The catalog automatically matches base character requests to high-fluidity 24fps cinema strips when available, with clean fallback to base assets when strips are not present.

### 4.3 BYO Character Pack Security & Schema Validation DAG (`ghostshell-pack.schema.json`)

To permit users to import custom characters ("Bring Your Own Pack") without risking host compromise, the catalog implements a strict security and schema validation pipeline:

```mermaid
flowchart TD
    ARCHIVE["Imported BYO Archive (.zip / .gspack)"] --> LIMITS["1. Resource Limit Checks\nArchive <= 50 MB, Files <= 500, Images <= 2048x2048"]
    LIMITS -->|Exceeded| ERR_LIMIT["PackImportError::ResourceLimitExceeded"]
    
    LIMITS --> PATH["2. Path Traversal & Zip Slip Guard\nValidate all entry paths: reject '..', leading '/', absolute paths"]
    PATH -->|Violation| ERR_PATH["PackImportError::PathTraversal"]
    
    PATH --> MANIFEST["3. Manifest Integrity & Checksum\nValidate manifest.json against SHA-256 archive checksums"]
    MANIFEST -->|Mismatch| ERR_HASH["PackImportError::ChecksumMismatch"]
    
    MANIFEST --> SCHEMA["4. Schema Version Compatibility\nVerify ghostshell-pack.schema.json SemVer (>= 1.0.0)"]
    SCHEMA -->|Unsupported| ERR_SCHEMA["PackImportError::SchemaUnsupported"]
    
    SCHEMA --> SANITIZE["5. Image & Metadata Sanitization\nVerify 32-bit RGBA / GIF89a format, sanitize custom slug"]
    SANITIZE -->|Collision / Malformed| ERR_ID["PackImportError::InvalidId"]
    
    SANITIZE --> SUCCESS["6. Catalog Ingestion & Live Inventory Hydration\nShell injected to active registry without restarting host"]
```

#### JSON Schema Definition (`ghostshell-pack.schema.json`)

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "GhostShellCharacterPack",
  "type": "object",
  "required": ["format_version", "id", "name", "author", "license", "sprites"],
  "properties": {
    "format_version": { "type": "string", "pattern": "^[0-9]+\\.[0-9]+\\.[0-9]+$" },
    "id": { "type": "string", "pattern": "^[a-z0-9_]{2,32}$" },
    "name": { "type": "string", "minLength": 2, "maxLength": 64 },
    "author": { "type": "string", "minLength": 1, "maxLength": 64 },
    "license": { "type": "string", "enum": ["MIT", "CC-BY-4.0", "CC0-1.0", "Custom"] },
    "description": { "type": "string", "maxLength": 512 },
    "archetype": {
      "type": "string",
      "enum": ["Hyperactive", "DynamicRusher", "ChibiCelebrator", "TimidCurious", "MethodicalNavigator", "AloofConfident", "CosmicFloat", "StoicWanderer"]
    },
    "sprites": {
      "type": "object",
      "required": ["idle"],
      "properties": {
        "idle": { "type": "string" },
        "walk": { "type": "string" },
        "jump": { "type": "string" },
        "special": { "type": "string" }
      }
    },
    "cinema_strips": {
      "type": "object",
      "properties": {
        "strip_24fps": { "type": "string" },
        "frame_width": { "type": "integer", "minimum": 16, "maximum": 512 },
        "frame_count": { "type": "integer", "minimum": 1, "maximum": 64 }
      }
    },
    "visual_hooks": {
      "type": "object",
      "properties": {
        "aura_color": { "type": "string", "pattern": "^#[0-9A-Fa-f]{6}$" },
        "contact_shadow_scale": { "type": "number", "minimum": 0.1, "maximum": 3.0 }
      }
    }
  }
}
```

#### Typed Error Hierarchy (`PackImportError` in `crates/ghostnshell-catalog/src/error.rs`)

```rust
pub enum PackImportError {
    InvalidId(String),
    PathTraversal(String),
    ResourceLimitExceeded(String),
    ChecksumMismatch { expected: String, actual: String },
    SchemaUnsupported(String),
    CorruptStore(String),
    Io(std::io::Error),
}
```
- **Path Traversal Protection**: Rejects any archive containing relative directory climbing (`../`, `..\\`) or absolute path roots, preventing arbitrary file writes outside the companion storage folder.
- **Resource Constraints**: Enforces a strict 50 MB uncompressed archive limit and 500 file cap to prevent zip-bomb denial of service attacks.
- **Checksum Verification**: Validates file integrity against computed SHA-256 hashes before unpacking.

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

## 7. Multi-Format Animation Engine, Living Light & Python Pipeline SDK

### 7.1 Five Unified Runtime Formats (`crates/ghostnshell-anim/` & `pipelines/ghostnshell_pipeline/`)
1. **`Gif` (`gif_pipeline.py`)**: Animated GIF89a with transparent disposal, float-preserving delay dithering, and `<stem>.hook.json` sidecar emission.
2. **`Strip1xN` (`strip_1xn_pipeline.py`)**: Horizontal sprite sheet ($N \times 256\text{px}$) with deterministic foot ground-anchor alignment at $Y = 236\text{px}$ and `<stem>.hook.json` sidecar emission.
3. **`Cel24Fps` (`cel_24fps_pipeline.py`)**: High-fluidity 24-frame cel animations (`cyber_ta`, `starlight_witch`, `mentor_ta`) with `<stem>_24fps.hook.json` sidecar emission.
   - **Exact `24.000 fps` GIF89a Error-Diffusion Dithering (`formats.py::dither_gif_delays_cs`)**: Because GIF89a stores frame delays in $10\text{ms}$ centiseconds, naive rounding of $41.667\text{ms}$ yields $4\text{cs}$ ($25.0\text{fps}$). `GifPipeline.save` preserves fractional float delays (`1000.0 / 24.0 = 41.6667ms`) and passes `delays_ms` into `dither_gif_delays_cs(delays_ms)`, emitting the repeating 6-frame cadence `[4, 4, 4, 4, 4, 5]cs` (`[40, 40, 40, 40, 40, 50]ms` = $250\text{ms}$ per 6 frames = **exact `24.000 fps`** with zero cumulative drift), while sub-millisecond strip metadata retains `[41, 42, 42]ms` ($125\text{ms}$ per 3 frames = `24.000 fps`).
4. **`Atlas6x6` (`atlas_6x6_pipeline.py`)**: $6 \times 6$ packed 36-frame grid with `visual_hook` metadata embedded in `<stem>.json`.
5. **`VectorRig` (`vector_rig_pipeline.py`)**: Zero-bitmap parametric `rig.json` skeletal/orbital/humanoid nodes rendered live on `<canvas class="companion-rig-canvas">` (`cosmic_singularity`, `custom_holo_core`, and humanoid `vector_knight` preset).

### 7.2 Studio Pipeline, Secondary Motion & Mandatory Base-Animation Rule (`ghostnshell-anim`)
GhostShell 2.0 incorporates the deterministic sprite synthesis core directly into `v2/crates/ghostnshell-anim/src/` (feature `studio-pipeline`, exposed via `studio.*` JSON-RPC):
1. **Calibration Grid & Prompt Synthesis (`prompt_builder.rs`)**:
   - Emits ComfyUI/LLM prompts featuring the `[4x4_GREEN_GRID_LOCK]` `#00FF00/#00BC00/#009800` RGBA boundary lock with 4-view turnaround generation and loopback endpoint protection (`LoopbackEndpointGuard` binding literal `127.0.0.1:<port>`, zero redirects, zero proxy traversal).
2. **18-Joint Pose Mapper (`pose_mapper.rs`)**:
   - 2-pass Chamfer/EDT medial-axis ridge + silhouette landmark solver constructing `SpriteSkeleton2D` (`Crown..AnkleR`) with independent planted-sole pins locked to `FLOOR_Y = 236`.
3. **Similarity MLS & 5-Zone Harmonic Secondary Motion (`secondary_motion.rs`)**:
   - Similarity Moving Least Squares (MLS) with 5-zone harmonic deformation:
     - *Zone 1 (Head)*: Pure SE(2) rigid rotation around Neck anchor (0% shear).
     - *Zone 2 (Thorax)*: Harmonic breathing lift and sternal compression.
     - *Zone 3 (Shoulders/Arms)*: Natural counter-pendulum angular swings.
     - *Zone 4 (Leg IK)*: Planted-sole locking with exactly `0.00px` floor drift.
     - *Zone 5 (Hair/Hem)*: Traveling wave harmonic ripple with rigid prop buoys.
   - Premultiplied alpha bilinear interpolation (`premul_remap_rgba`) prevents dark alpha edge fringes.
4. **Mandatory Base-Animation Rule (`DualTrackShowcase`)**:
   - In accordance with the AGENTS.md base-animation rule, whenever secondary-motion transforms are showcased, previewed, or compared in UI screens or demonstration videos, the raw base zero-motion animation MUST be displayed alongside the transformed version.
   - `DualTrackShowcase` cryptographically verifies SHA-256 bit-identity of `raw_base_cels` against unmodified input cels before rendering.

### 7.3 Dual-Directory 68-Shell Asset Resolution & Non-Destructive Prop Overlays
- `platform_hal.js` and `host_runtime.rs` resolve sprites across canonical `assets/characters/` (18 Tier-A clean shells) and user-installed `packs/local_imported/` (50 Tier-B shells), with reciprocal resolution for 1.0 and 2.0 hosts.
- **Bidirectional Reciprocal Candidate Lookups (`SpriteAssetRenderer.kt` & `rpc_client.js`)**:
   - Automatically maps queries (`cyber_ta`, `starlight_witch`, `mentor_ta`, `antigravity`) to their 24fps cinema strip directories and fallback poses.
   - Normalizes canonical aliases (`toko` / `toko_shimeji` -> `aria`, `retro_knight` -> `knight`, `antigravity_ta_24fps` -> `cyber_ta`, `antigravity_witch_24fps` -> `starlight_witch`, `hot_ta` -> `mentor_ta`).
- Generic action recipes such as `eat_popcorn` (`assets/recipes/eat_popcorn/`) render on a dedicated `<div class="companion-prop-overlay">` layer on top of the character's base sprite so installing/playing a generic prop recipe never overwrites the character's identity appearance.
- Every action carries an optional JSON-extensible **`ActionVisualHook`** (`action_id`, `aura_state`, `aura_color_override`, `spring_impulse`, `contact_shadow_scale`, `emit_particles`, `sound_tag`, `shader_preset`), persisted in `.hook.json` / `rig.json` / `recipe.json` and rendered as dynamic floor contact shadows (`scaleX(contact_shadow_scale)`), spring scale transforms, and ambient radial auras (`aura_color_override`) when `lighting_enabled === true`.

### 7.4 24fps Horizontal Strip Stepping Architecture (`overlay_runtime.js` & `tokens.css`)
- **Lossless Subpixel-Zero Stepping Math**:
  - Horizontal cinema strips consist of $N = 24$ square frames side-by-side ($6144 \times 256\text{px}$, aspect ratio $24:1$).
  - Containers enforce `aspect-ratio: 1 / 1;` with `object-fit: cover !important;`. The height is scaled to match the box height $W$, while width scales to $24W$.
  - The available horizontal overflow shift is $\Delta W = 24W - W = 23W$.
  - In CSS, an `object-position: P% 0%` property shifts the bitmap by $\text{Offset}(P) = -P \times 23W$.
  - To step discrete frame $k \in \{0, 1, \dots, 23\}$ at position $-k \times W$, the required position is $P_k = \frac{k}{23} \times 100\%$.
  - Under `animation: shimejiStrip24Fps 1s steps(24, end) infinite !important;`, the 24 discrete intervals step uniformly. To hold frame $k$ with interval step width $\frac{P_{\text{end}}}{24} = \frac{100\%}{23}$, the keyframe endpoint must be:
    $$P_{\text{end}} = \frac{24}{23} \times 100\% = 104.34782608695652\% \approx 104.347826\%$$
- **Elimination of `TRANSPARENT_PIXEL_URI`**:
  - Live companion strips render directly onto `node.sprite.src = targetSrc` (with `node.sprite.style.backgroundImage = 'none'`).
  - This ensures CSS `object-position` keyframes step real image pixels instead of an invisible transparent GIF, and enables native `<img>` `onerror` handling to safely recover to fallback SVG avatars without slicing them into 24 pieces.
- **Synchronous Keyframe Reset Phase Alternation (`sprite-strip-24fps-alt`)**:
  - On locomotion state transitions (e.g. from `walk_strip.png` to `run_strip.png`), `overlay_runtime.js` toggles `.sprite-strip-24fps-alt` (mapped to `@keyframes shimejiStrip24FpsAlt`).
  - The animation name change forces the browser compositor to synchronously restart animation progress from $t = 0$ (frame 0), eliminating phase desynchronization.

### 7.4 Elimination of Scale Compounding & Single-Pass Scale Parity
- **The Compounding Problem**:
  - Rust FFI `engine.rs` folds the user's `size_scale` multiplicatively into snapshot scales: $\text{snap.scale\_x} = s_{x,\text{impulse}} \times \text{size\_scale}$.
  - Desktop `overlay_runtime.js` sizes the root actor box via $\text{actorPx} = \text{computeCompanionPixelSize}(\text{effScale}) \approx 120\text{px} \times \text{effScale}$, with `.companion-sprite` taking $90\% \times 90\%$.
  - If `node.sprite.style.transform` directly applied `scale(comp.scale_x, comp.scale_y)`, the visual size scaled by $(\text{size\_scale})^2$ (at $200\%$ scale, rendering $400\%$ size).
- **Single-Pass Sizing Equation**:
  - Desktop normalizes `comp.scale_x` and `comp.scale_y` by the snapshot's base scale to isolate dynamic harmonic spring impulses:
    $$\text{baseSnapScale} = \begin{cases} \text{comp.size\_scale} & \text{if } \text{comp.size\_scale} > 0.001 \\ \text{effScale} & \text{otherwise} \end{cases}$$
    $$\text{impulseX} = \frac{\text{comp.scale\_x}}{\text{baseSnapScale}}, \quad \text{impulseY} = \frac{\text{comp.scale\_y}}{\text{baseSnapScale}}$$
    $$sx = \text{impulseX} \times \text{flip}, \quad sy = \text{impulseY}$$
  - `node.sprite.style.transform = scale(sx, sy)` and `node.rigCanvas.style.transform = scale(|impulseX|, impulseY)` apply strictly dynamic squash/stretch ($\sim 1.0$) and facing flip ($\pm 1$), restoring GhostShell 1.0 single-pass sizing parity across all scale sliders and presets.

---

## 8. Spatial Grid, Foveated Awareness (`48/160/320/640px`) & Swarm Engine

- **Uniform Spatial Hash Grid (`crates/ghostnshell-spatial/src/grid.rs`)**: $160\text{px}$ cell size (sanitized against non-positive/`NaN` inputs and `NaN` entity insertion) with compact `32 KB` `[[u16; 64]; 256]` bucket storage (fitting inside L1D), lazy `overflow_buckets` above `65,536` entities (`0` heap cost otherwise), empty-bucket short-circuit before 256-bit visited bitmask probing, and a contiguous `<= 3.2 KB` L1 sequential scan fast-path for `<= 160` companions on wide radii (`max_r >= 2.5 * cell_size` with zero bucket truncation) guaranteeing `< 2.0 µs` (`~0.18–0.44 µs` on 100 companions) Peripheral queries even under heavy L2/L3 cache pressure.
- **Unified Foveated Awareness Tiers (`crates/ghostnshell-swarm/src/foveated.rs`)**:
  | Tier | Radius Band | Engine & Swarm Semantics |
  |---|---|---|
  | `Immediate` | $0 - 48\text{px}$ | Mid-walk bump recoil (`collision.rs`), contested coin/meat scuffles (`foraging.rs`), melee touch |
  | `Near` | $48 - 160\text{px}$ | Paired choreography: Rival wand duels (`duels.rs`) + 8 converging romantic stages (`romance.rs`), social pair interactions |
  | `Mid` | $160 - 320\text{px}$ | Conversational greeting triggers, `{{char}}` / `{{user}}` / `{{target}}` macro dialogue, squad rally formation (`subsets.rs`) |
  | `Far` | $320 - 640\text{px}$ | Gaze tracking, item foraging dash acquisition, ambient awareness |
- **`SafeLinearRegex` & `SafeLinearRegexKt` (`crates/ghostnshell-swarm/src/macro_engine.rs` & `SwarmRulesAndMacros.kt`)**: Zero-backtracking $O(|P| \cdot |S|)$ Thompson NFA (`<= 512` byte pattern cap, `<= 1024` NFA states, empty-pattern rejection, `\b`/`\B` word boundaries, scoped `(?i)` case folding, precomputed 8-flag `u128` epsilon-closure bitsets `eps_u128` + 4-slot thread-local MRU front-cache in Rust, and matching JSON-RPC `-32602` invalid-pattern rejection across Rust and Kotlin) powering `RuleTarget::Pattern` (`scope: "pattern"`, exposed in both `swarm_studio.js` and `SwarmBehaviorScreen.kt`), `BehaviorTrigger::MessageMatches`, and `BehaviorTrigger::CompanionPatternNear` without ReDoS risk.
- **Mid-Walk Bump Collision & Facing Synchronization (`crates/ghostnshell-swarm/src/collision.rs`, `engine.rs`, `SwarmSimEngine.kt`)**:
  - **Native Left-Facing Sprite Orientation**: All sprite PNG/GIF assets are drawn natively facing **LEFT**. When moving left (`facing_left == true`), `flip = 1` retains native unmirrored orientation. When moving right (`facing_left == false`), `flip = -1` mirrors horizontally to face right (with procedural vector rigs maintaining their native right-facing transformation).
  - **Collision Recoil & Facing Sync**: Mid-walk head-on collisions invert velocities with spring recoil damping (`DEFAULT_RECOIL_DAMPING = 0.6`). Both companions immediately synchronize `facing_left = new_vx < 0.0` so kinematic updates do not overwrite velocities back toward each other on subsequent ticks. An atomic `300ms` pairwise cooldown (`bump_cooldowns: HashMap<(u32, u32), f32>` in Rust and `lastBumpSec` in Kotlin) prevents 60 Hz collision chatter.
- When `lab.toggle_bounding_boxes` is enabled, both `overlay_runtime.js` and View 7 visualize the actor hitbox and concentric `48px`, `160px`, `320px`, and `640px` foveated rings.

---

## 9. AI Model Hub, Nano-USD Budget, Multimodal Sensory & True AI OODA Loop

1. **4-Level Settings Cascade (`crates/ghostnshell-lab/src/settings_cascade.rs` & `ghostnshell-persistence`)**:
   - Auto-saves `System -> Character Programmed Defaults (50 canonical shells + shimeji aliases) -> Blanket other_shells_default (tier: "other_shells") -> Main Shell (tier: "main_shell") / Per-Shell other_shells[id] (tier: "other_shell")`, plus persisted `user_display_name` (normalizing blank strings to `"Explorer"` across `{{user}}` / `{{user_name}}` / `{user_name}` macros) and `PhysicalBehavior::Random(seed)` (`{"Random": seed}`).
   - **Chat AI Modes**: `Static`, `Generative` (Local Gemma `Q4_K_M`, including `onboarding.update` `verify_file` streaming SHA-256 verification -> `VerifiedReady` / `ChecksumMismatch` clearing `weights_path`), `API` (`Gemini`, `Claude`, `OpenRouter`, `ChatGPT`), `Antigravity`, or `Custom { initial, follow_up }`.
2. **Crash-Consistent Ping-Pong Nano-USD WAL & Two-Phase Settlement (`ghostnshell-ai`, `ghostnshell-persistence`)**:
   - Single `ledger_lock: parking_lot::Mutex<LedgerCore>` serializes admissions, terminal records, and non-destructive ping-pong epoch compaction:
     - `ckpt_0`/`wal_0` for even epochs ($2, 4, \dots$).
     - `ckpt_1`/`wal_1` for odd epochs ($1, 3, \dots$).
     - `b"GINV"` invalidation sentinel written to target epoch before compaction begins, finalized with atomic file sync.
     - Frame format: `24 + len` dual-CRC32 framing `[magic:4][seq:8][len:4][header_crc32:4][payload:len][payload_crc32:4]`.
   - Dynamic `/models` pricing table in integer **nano-USD** ($10^{-9}\text{ USD}$) with checked `u128` arithmetic (`div_ceil(1_000_000)`).
   - Pre-reserves worst-case `C_max` cost via atomic CAS before network dispatch; streams base64 vision payloads; settles actual provider token counts (`settled_usd`, clamped to hard cap).
   - Network timeouts and unlisted HTTP responses transition to **`PENDING_RECONCILIATION`**, holding reserved `C_max` against the budget cap until reconciled or user-cleared (never auto-refunding unconfirmed post-connect writes).
3. **Multimodal Sensory Pipeline (`multimodal_ooda.js` + `overlay_runtime.js` + `main.js` + `host_runtime.rs`)**:
   - **Voice Mic**: Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) reporting `ui.multimodal` (`mic_toggle`, `mic_set`, `mic_transcribed` | `mic_transcribe`) with word-boundary command routing (`jump`, `sit`, `dance`, `popcorn`, `center`, `sleep`, or freeform `ai.chat`).
   - **Visual & Recording Inputs**: Base64 photo/file attachment (`attach_file`), `desktopCapturer` full-screen screenshot via `ghostHost.captureScreenshot()` (`screenshot` | `capture_screenshot`), `MediaRecorder` WebM / Android 16px-aligned `MediaCodec` H.264 MP4 clip (`screen_recording` | `record_screen`), and live screen-share frame sampling (`live_screenshare` | `screenshare_frame`) — all synchronized into `MultimodalHub` and `ai.chat`.
4. **True AI OODA Background Controller (`v2/apps/desktop/renderer/js/multimodal_ooda.js`)**:
   - Runs an adaptive `5s – 60s` Observe-Orient-Decide-Act timer when enabled.
   - Captures via `ghostHost.captureScreenshot()` and computes a 64-bit difference hash (`dHash`) in `main.js` that **masks out the bottom-right system-tray clock corner** (`x >= 82%, y >= 90%`); suppresses inference when Hamming distance $< 4$ bits, backs off exponentially up to `60s` on static screens, enters **`afk_dormant`** after $\ge 180\text{s}$ (`3 min`) without user interaction, and surfaces live OODA commentary via `ui.push_message`.
5. **Win32 Auto-Hide Taskbar & Work-Area Floor Tracker (`v2/apps/desktop/platform_hal.js` + `main.js`)**:
   - `Win32TaskbarTracker` combines Electron `display-metrics-changed` / `display-added` / `display-removed` events with Win32 `SystemParametersInfo(SPI_GETWORKAREA)` + `SHAppBarMessage(ABM_GETSTATE | ABM_GETTASKBARPOS)` via `computeWin32WorkArea(raw, displayBounds)` (handling negative secondary-monitor coordinates and auto-hide docked edges) and dispatches `engine.resize` whenever work-area floor geometry shifts.

---

## 10. Official `/agy-customizations` Plugin & 15-Tool Live MCP Bridge

- **Manifest Synchronization**: `v2/plugins.json` and `v2/.agents/plugins.json` register `ghostnshell-agy-bridge`.
- **5 Fast Offline-Safe Hook Groups (`v2/plugins/ghostnshell-agy-bridge/hooks.json` & `bridge.js`)**:
  - `SessionStart`: Reads `checkpoint.wal` via native `host_bridge --hook SessionStart` (`< 10ms` Rust / `< 45ms` Node) and emits `injectSteps` when resuming interrupted work; posts non-blocking hook telemetry to `host_bridge` if live.
  - `PreToolUse`, `PostToolUse`, `PreInvocation`, `Stop`: Append durable WAL breadcrumbs and drive live companion reactions (`Code Review`, celebration, idle release) while strictly staying `< 150ms` offline/online (`benchmark_offline_hooks.py`: 0 violations).
- **15 Live MCP Tools (`v2/plugins/ghostnshell-agy-bridge/mcp_server.js` -> `host_runtime.rs` / `inbound_mcp_server.rs`)**:
  - Embodied Lifecycle & Lease: `shell_list`, `shell_spawn`, `shell_despawn`, `shell_takeover`, `shell_release`, `shell_get_state`
  - Embodied Puppeteering (requires active `AntigravitySession` lease matching `session_id`/`agent_id` — anonymous callers cannot bypass lease ownership; preempted immediately by `UserGrab` priority `3`; live rejections surface directly as `{ live_connected: true, success: false }` without silent fake offline fallback): `shell_act`, `shell_move`, `shell_speak`
  - Identity, GenUI & Durable Recovery: `shell_get_name` & `shell_set_name` (scoped by `(ai_id, human_user_id)`), `genui_predownload` (`component_ids` / `widget_ids` / `bundle_ids` / `queries` + optional `tag` filter, backed by `GenUiLookupEngine`'s $O(1)$ Wyhash + canonical/`widget_%04d` alias index, atomic `upsert_component` SoA sync, optional 128-D `query_vector`, and dense `8 KB` SoA `pq_codes_dense` L1D Asymmetric PQ scan `< 0.2ms`), `checkpoint_save`, `checkpoint_status`, `checkpoint_resume`

---

## 11. Complete JSON-RPC 2.0 Method Reference (`crates/ghostnshell-ffi/src/host_runtime.rs`)

| Domain | JSON-RPC Methods |
|---|---|
| Engine & Lifecycle | `engine.ping` (incl. top-level `theme`), `engine.status` (incl. `theme`, `performance_config`, `catalog_shells`), `engine.get_world_state` (companions, world items, boolean `bounding_boxes_enabled`, `theme`, `per_shell_lighting_overrides`), `engine.tick` (incl. boolean `bounding_boxes_enabled`, `theme`, `per_shell_lighting_overrides`, `performance_mode`), `engine.get_snapshots`, `engine.resize` (clamps active & pinned/snoozed companions + `contact_shadow_y` + syncs `DirectByteBuffer`), `engine.spawn_companion` (canonicalizes built-in aliases while preserving custom `_shimeji` Studio shells), `engine.despawn_companion`, `engine.spawn_item` / `swarm.drop_item`, `engine.set_performance_mode` (`Eco` `30 FPS/30 Hz/Aura Off`, `Balanced` `60/60`, `Turbo` `90/90`, `Ultra` `120/120`, `HighestPerformance` `120/120/Aura Off`, `HighestQuality` `120/120`, `Custom` + `lighting_enabled` / `max_concurrency` / `hardware_boost`), `theme.set` |
| View 1: Onboarding | `onboarding.get_state`, `onboarding.update` (`toggle_opt_in`, `start_download`, `cancel_download`, `verify_file`, `verify_ready`, `remove`) |
| View 2 & 3: Catalog & Store | `catalog.list_shells`, `catalog.resolve_asset`, `catalog.update_personality`, `catalog.get_store`, `catalog.apply_generic_action`, `catalog.apply_shell_recipe`, `catalog.apply_behavior_pack`, `catalog.apply_character_card` |
| View 4: AI Hub, Chat & Budget | `ai.get_hub_state`, `ai.set_key`, `ai.remove_key`, `ai.fetch_models`, `ai.select_model`, `ai.chat` / `talk_bar.send` (`@mention` & `/vision, /cheer, /snooze, /zen, /clear`), `chat.get_history`, `chat.clear_history`, `budget.set_hard_cap`, `budget.execute_query`, `budget.query_provider_usage` |
| View 5: Swarm & Custom Studio | `swarm.get_state` / `swarm.get_status` (incl. canonicalized `scuffle_leaderboard` & sorted `leaderboard` separating solo `items_foraged` from contested scuffle `wins`/`losses` with zero split alias keys), `swarm.trigger_duel`, `swarm.advance_couple_stage`, `swarm.trigger_bump`, `swarm.trigger_playful_toss`, `swarm.add_custom_rule` / `swarm.create_rule`, `swarm.remove_custom_rule`, `swarm.substitute_macro`, `swarm.set_character_name`, `swarm.get_character_name`, `swarm.set_personality` |
| View 6: Settings Cascade & Sliders | `settings.get_cascade`, `settings.update_cascade` / `settings.update` (`primary_size_scale` `0.01..2.50`, `secondary_size_scale` `0.01..2.50`, `per_shell_size_scales`, `shell_size_scale` + string/bool `reset_shell_size` with scoped instance-override invalidation & transient overlay `localScaleOverrides` auto-clearing, `pace_multiplier` `0.25..2.00`, `gravity_scale` `0.50..3.00`, `bounce_restitution` `0.10..0.95`, `floor_friction` `0.70..0.99`, `auto_item_spawn_enabled`, `item_spawn_interval_secs` `5..60`, `user_focus_priorities`, `per_shell_lighting_overrides`, `shell_lighting_id` + `shell_lighting_enabled` + string/bool `reset_shell_lighting`, `theme_id` across 8 Liquid-Glass themes, `hd2d_stage_preset`, `vision_mode`, `vision_hz`, `local_sandbox_capture`, `hardware_boost`) |
| Overlay UI & Multimodal | `ui.pointer_down`, `ui.pointer_move`, `ui.pointer_up` (including `"cancelled": true` zero-fling release), `ui.bubble_click`, `ui.push_message`, `ui.companion_control` (`set_action`, `set_scale` / `set_size`, `pin`, `snooze`, `wake`, `tickle`, `drop_item`, `toggle_lighting` / `toggle_shell_lighting`, `dismiss`, `center`), `ui.multimodal` |
| View 7: Lab, GenUI, Studio & MCP | `lab.get_telemetry`, `lab.toggle_bounding_boxes` (supports optional idempotent `"enabled": bool` + returns boolean `bounding_boxes_enabled` & structured `bounding_boxes`), `lab.log_error`, `genui.query`, `genui.predownload`, `mcp.client_call`, `mcp.inbound_call`, `studio.build_prompt`, `studio.map_pose`, `studio.preview_secondary_motion`, `studio.get_state`, `studio.reset`, `studio.step1` .. `studio.step4`, `studio.compile`, `checkpoint.save`, `checkpoint.status`, `checkpoint.resume` |

> Exhaustive GhostShell v1-to-v2 feature inventory (Systems 1–70): see [V1_COMPLETE_FEATURE_MAP_AND_PARITY.md](v2/docs/V1_COMPLETE_FEATURE_MAP_AND_PARITY.md).

---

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

## 17. Broadcast-Grade Demonstration Video Compositor Architecture (`tools/demo_video/`)

GhostShell 2.0 includes a deterministic, broadcast-quality video rendering suite (`tools/demo_video/`) generating 1080p60 `.mp4` and `.gif` captures:
- **Dynamic FFmpeg Discovery**: Zero hardcoded paths; dynamically searches `PATH`, WinGet LocalAppData packages, and standard installation roots via `ffmpeg_utils.py`.
- **Pure NumPy/SciPy Audio DSP**: `audio_synth.py` synthesizes 48kHz stereo electronic soundtrack (supersaw chords, sub-bass, FM bells, UI foley clicks) with soft-limiting.
- **Elevated Liquid-Glass Compositor**: `liquid_glass.py` renders zero-border 24dp Gaussian blur surfaces, ambient drop shadows, radial blooms, and contact shadows using Pillow + NumPy.
- **Three Canonical Demonstration Captures (gitignored `demo_output/*.mp4` + tracked compact previews in `docs/media/demos/*.gif`)**:
  1. *Video 1: Single-Shell Core Lifecycle* (16.0s, 960 frames): Awakening, window title-bar sitting with harmonic spring physics, zero-border vertical pill tray (`LIVE · SHARED WITH YOUR SHELL`), inline Whisper chat, snooze drift.
  2. *Video 2: Multi-Shell Swarm & Social Dynamics* (20.0s, 1200 frames): Multi-spawn, 160px spatial hash locomotion, treat foraging dash, pair emotes (wand duel, hex kiss), 16-shell synchronized parade.
  3. *Video 3: Side-by-Side Base vs Transformed Animation* (16.0s, 960 frames): Strictly enforces AGENTS.md Rule 3 / Plan v3.5 invariant by displaying unmodified raw base zero-motion animation (with cryptographic SHA-256 verification badge) directly alongside 5-zone secondary-motion transformed animation.

---

## 18. GhostShell 2.0 Mobile UI Overhaul (Council Loop Architecture)

- **Unified Navigation (`GhostMobileShellScaffold.kt` & `GhostOverlayService.kt`)**: Consolidates 8 tabs into a 5-tab `FloatingBottomDock` (`Stage`, `Wardrobe`, `Chat`, `Lab`, `Hub`) backed by `HubSubSection`, hiding automatically via `WindowInsets.ime.getBottom(density) > 48.dp`. Tracks deployment through `OverlayPhase` with a `5_000ms` timeout watchdog, `ON_RESUME` reconciliation, `BackHandler` stack navigation, single-owner edge-to-edge insets (`enableEdgeToEdge()`), and reactive `GhostOverlayService.activeFlow`.
- **WCAG Typography & Formatters (`MobileUiFormatters.kt`, `LiquidGlassTheme.kt`)**: Replaces raw slugs and `_24fps` suffixes with curated companion titles, compact download tiers, and humanized settings labels (`Unread Badge`, `Speech Cloud`, `Silent`, `Max FPS`, `Max Visuals`), validated across all 8 themes and API 29 opacity fallbacks (`effectiveCardColor`, `RadialAuraBackdrop` `0.14f` cap, `>= 4.5:1` contrast).
- **Bento Wardrobe, Chat & Unified Lab (`WardrobeStoreScreen.kt`, `ChatHistoryScreen.kt`, `LabScreen.kt`, `LabStudioScreen.kt`, `SettingsCascadeScreen.kt`, `DualTrackPreviewCard.kt`)**: Eliminates nested vertical scrolling via a single `LazyVerticalGrid(2)` (`ActiveSquadRibbon`, 1-tap `engine.despawn_companion` recall, inline dossier), adds a two-row Spend Comfort Ring header (`ai.get_hub_state`, `onOpenBudget`) and `44dp+` targets in Chat, embeds `LabScreen(scrollable = false)` with `DualTrackPreviewCard` (`private SecondaryMotionTrackBCanvas`, SHA-256 bit-identical base frame verification), and adopts wrapping `GlassFlowPillGroup` selectors across Cascade.

---

## 19. Desktop 2.0 UI Parity, Canonical Icon & Labs QA Bench

- **Launcher & Icon Parity (`GhostShell-OSS.lnk`, `Start-GhostShell.bat`, `install-and-run.ps1`)**: Defaults to Desktop 2.0 (`desktop_electron`) with `ghostshell.ico` (shortcut, window, tray, patched `electron.exe`) and `100%` (`60px`, `scale: 0.50`) default shell size.
- **Asset & Kinematics Fixes (`data.js`, `sprite_strip_ticker.js`, `dossier_modal.js`, `settings.js`, `overlay_app.js`, `shimeji_engine.js`)**: Maps legacy dirs via `resolvePhysicalCharDir`, adds `registerElement`, fixes `_bindInlineEvents` strip resolution and empty `companion_name` default, plus `FLOOR_CRAWL`, `LAND`, `FALL`, and `triggerAction({ resetArena })`.
- **Labs Behavior QA (`#labsQaBenchCard`)**: Bounded live physics arena + Raw Base Animation (`transform: none !important;`) covering directional walk/move/dash, floor crawl, walls, ceiling, high jump, float, and landing.
- **Unified Deploy Rocket CTA**: Standardized `"Deploy"` + vector rocketship icon across `v2/apps/desktop` (`icons.js`, `wardrobe_store.js`, `app.js`, `shell_ui_wings.js`), `desktop_electron` (`header.js`, `wardrobe.js`), and `v2/apps/android` (`GhostMobileShellScaffold.kt`, `WardrobeStoreScreen.kt`).




