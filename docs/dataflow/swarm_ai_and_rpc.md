# Swarm Engine, AI Model Hub, MCP Bridge & JSON-RPC Reference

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

---

## 10. Official `/agy-customizations` Plugin & 15-Tool Live MCP Bridge

- **Manifest Synchronization**: `integrations/mcp/plugins.json` and `v2/.agents/plugins.json` register `ghostnshell-agy-bridge`.
- **5 Fast Offline-Safe Hook Groups (`integrations/mcp/plugins/ghostnshell-agy-bridge/hooks.json` & `bridge.js`)**:
  - `SessionStart`: Reads `checkpoint.wal` via native `host_bridge --hook SessionStart` (`< 10ms` Rust / `< 45ms` Node) and emits `injectSteps` when resuming interrupted work; posts non-blocking hook telemetry to `host_bridge` if live.
  - `PreToolUse`, `PostToolUse`, `PreInvocation`, `Stop`: Append durable WAL breadcrumbs and drive live companion reactions (`Code Review`, celebration, idle release) while strictly staying `< 150ms` offline/online (`benchmark_offline_hooks.py`: 0 violations).
- **15 Live MCP Tools (`integrations/mcp/plugins/ghostnshell-agy-bridge/mcp_server.js` -> `host_runtime.rs` / `inbound_mcp_server.rs`)**:
  - Embodied Lifecycle & Lease: `shell_list`, `shell_spawn`, `shell_despawn`, `shell_takeover`, `shell_release`, `shell_get_state`
  - Embodied Puppeteering (requires active `AntigravitySession` lease matching `session_id`/`agent_id` — anonymous callers cannot bypass lease ownership; preempted immediately by `UserGrab` priority `3`; live rejections surface directly as `{ live_connected: true, success: false }` without silent fake offline fallback): `shell_act`, `shell_move`, `shell_speak`
  - Identity, GenUI & Durable Recovery: `shell_get_name` & `shell_set_name` (scoped by `(ai_id, human_user_id)`), `genui_predownload` (`component_ids` / `widget_ids` / `bundle_ids` / `queries` + optional `tag` filter, backed by `GenUiLookupEngine`'s $O(1)$ Wyhash + canonical/`widget_%04d` alias index, atomic `upsert_component` SoA sync, optional 128-D `query_vector`, and dense `8 KB` SoA `pq_codes_dense` L1D Asymmetric PQ scan `< 0.2ms`), `checkpoint_save`, `checkpoint_status`, `checkpoint_resume`

---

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

> Exhaustive GhostShell v1-to-v2 feature inventory (Systems 1–70): see [V1_COMPLETE_FEATURE_MAP_AND_PARITY.md](docs/history/runtime/V1_COMPLETE_FEATURE_MAP_AND_PARITY.md).

---
