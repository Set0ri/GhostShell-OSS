# GhostShell 1.0 Legacy Electron & Android Architecture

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
