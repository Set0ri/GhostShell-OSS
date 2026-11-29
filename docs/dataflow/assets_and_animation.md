# Shared Canonical Assets & Multi-Format Animation Pipeline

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
