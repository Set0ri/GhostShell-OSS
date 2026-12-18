// @ts-check
/**
 * Strongly-typed JSDoc RPC & Overlay Chrome contracts (`rpc_contracts.js`)
 *
 * Shared type definitions across GhostNShell 2.0 Desktop Host renderer modules,
 * modular overlay chrome layers (L1a..L7), and resilient local CRUD stores.
 * Zero strokes; liquid-glass elevation; zero raw emojis.
 */

/**
 * Live 60Hz/240Hz companion physics & chrome snapshot returned by `engine.tick` / `engine.get_snapshots`.
 *
 * @typedef {Object} CompanionSnapshot
 * @property {number} id - Numeric companion actor identifier (1-indexed primary companion).
 * @property {number} [companion_id] - Optional alias matching `id` in world-state snapshots.
 * @property {string} shell_id - Canonical shell identifier (e.g. `'ghostshell'`, `'luffy_24fps'`).
 * @property {string} [asset_dir] - Optional sprite bundle directory key.
 * @property {number} x - Horizontal anchor coordinate in world pixels.
 * @property {number} y - Vertical floor/anchor coordinate in world pixels.
 * @property {number} [vx] - Horizontal velocity in world pixels per second.
 * @property {number} [vy] - Vertical velocity in world pixels per second.
 * @property {number} [scale_x] - Horizontal squash-and-stretch impulse scale.
 * @property {number} [scale_y] - Vertical squash-and-stretch impulse scale.
 * @property {number} [size_scale] - User-selected companion size ratio (`0.25`..`2.0`, default `0.50`).
 * @property {number} [rotation] - Sprite banking tilt angle in radians.
 * @property {boolean} [facing_left] - True when sprite faces left along horizontal axis.
 * @property {number} [locomotion_state] - Engine locomotion enum ordinal (`8` = sitting, `9` = sleeping, `10` = balloon, `16` = floor_crawl).
 * @property {number} [current_frame] - Current sprite strip frame index from engine clock.
 * @property {number} [total_frames] - Total frames in active locomotion cycle from engine clock.
 * @property {string|null} [active_action] - Active named Shimeji action override.
 * @property {string|null} [active_speech] - Active autonomous or chat reply text.
 * @property {string|null} [speech] - Alias for active companion speech payload.
 * @property {number} [unread_count] - Count of unread messages queued on companion badge.
 * @property {boolean} [bubble_visible] - Whether standalone L1a unread bubble is eligible to render.
 * @property {boolean} [message_modal_open] - Whether L2 speech modal is open.
 * @property {boolean} [chat_open] - Whether L5 decoupled whisper talk composer is open.
 * @property {boolean} [button_tray_open] - Whether L4/L6 3-button spine tray is open.
 * @property {boolean} [expanded_panel_open] - Whether L6 outward drawer is expanded.
 * @property {'vision'|'settings'|null} [expanded_mode] - Active expanded wing drawer mode.
 * @property {boolean} [is_pinned] - Whether companion position is pinned against roaming/dragging.
 * @property {boolean} [is_snoozed] - Whether companion is in peaceful snooze state.
 * @property {boolean} [snooze_zzz_visible] - Whether transient 4.8s L1b `Zzz` pill is visible.
 * @property {number} [snooze_k] - Exponential bubble backoff exponent.
 * @property {boolean} [lighting_enabled] - Per-companion living light aura state.
 * @property {number} [aura_intensity] - Normalized aura intensity (`0.0`..`1.0`).
 * @property {string} [aura_hex] - Hex color token for ambient living light pool.
 * @property {number} [contact_shadow_opacity] - Floor contact shadow alpha (`0.0`..`1.0`).
 * @property {boolean} [chat_bubble_hidden] - Per-companion autonomous bubble mute flag.
 * @property {string} [draft_text] - Unsent talk composer draft persisted across frames.
 */

/**
 * Canonical 50+ shell catalog metadata entry returned by `catalog.list_shells`.
 *
 * @typedef {Object} ShellCatalogEntry
 * @property {string} id - Unique canonical shell slug.
 * @property {string} name - Human-readable display title.
 * @property {string} [category] - Catalog grouping (`'flagship'`, `'anime'`, `'procedural'`, `'custom'`).
 * @property {string} [archetype] - Behavioral physics archetype identifier.
 * @property {boolean} [is_24fps] - True when shell ships 24fps sprite strips.
 * @property {boolean} [is_procedural_rig] - True when shell renders via procedural `<canvas>` vector rig.
 * @property {number} [default_scale] - Default size ratio (`0.50` = `60px`).
 * @property {string} [aura_hex] - Signature ambient aura hex color.
 * @property {string} [description] - Short character bio or lore summary.
 * @property {string[]} [tags] - Searchable filter tags.
 * @property {string} [asset_dir] - Resolved sprite asset folder name.
 */

/**
 * Four-tier settings cascade update & hydration payload (`settings.get_cascade` / `settings.update_cascade`).
 *
 * @typedef {Object} SettingsCascadePayload
 * @property {'system'|'global'|'main_shell'|'other_shell'} [tier] - Target cascade override tier.
 * @property {string} [main_shell_id] - Primary companion shell slug when updating `main_shell` tier.
 * @property {string|number} [companion_id] - Target companion or shell identifier.
 * @property {string} [shell_id] - Target shell slug for per-shell scale or lighting overrides.
 * @property {boolean} [hover_modal_enabled] - Global L3 glanceable hover pill enable flag.
 * @property {boolean} [do_not_disturb] - Global Do Not Disturb notification mute flag.
 * @property {'Chatty'|'Balanced'|'Zen'|'Silent'|string} [speech_cadence] - Autonomous speech frequency preset.
 * @property {string} [model_override] - Explicit LLM/agent provider route override.
 * @property {number} [shell_size_scale] - Per-shell size ratio override.
 * @property {string} [shell_lighting_id] - Target shell slug for living light toggle.
 * @property {boolean} [shell_lighting_enabled] - Explicit true/false living light override.
 * @property {string} [reset_shell_lighting] - Shell slug whose explicit lighting override should be cleared.
 * @property {Record<string, boolean>} [per_shell_lighting_overrides] - Map of shell slugs to explicit lighting booleans.
 */

/**
 * L4/L6 Two-Tone 3-Button Spine & Outward-Expanding Satellite Wing UI state.
 *
 * @typedef {Object} TrayChromeState
 * @property {number} companionId - Bound companion numeric ID.
 * @property {boolean} buttonTrayOpen - Whether the 46x126px spine is currently visible.
 * @property {'vision'|'settings'|null} expandedMode - Outward wing mode (`132x126px` Vision or `172x126px` Settings).
 * @property {'right-wing'|'left-wing'|'vertical-dock'} wingSide - Solver-computed wing attachment side.
 * @property {number} treatCycleIndex - Current index into `TREAT_CYCLE` (`0..2`).
 * @property {boolean} pinned - Whether Pin Spot toggle is active.
 * @property {boolean} snoozed - Whether Snooze toggle is active.
 * @property {boolean} lightingActive - Whether Living Light toggle is active.
 * @property {number} unreadCount - Unread count transferred onto the Talk spine green dot.
 */

/**
 * Structured CRUD failure descriptor with deterministic machine-readable `code`.
 *
 * @typedef {Object} CrudErrorEnvelope
 * @property {'INVALID_ID'|'ALREADY_EXISTS'|'NOT_FOUND'|'SCHEMA_REJECTED'|'STORAGE_CORRUPT'|'STORAGE_IO_ERROR'|'RPC_FALLBACK_FAILED'} code
 * @property {string} message - Human-readable diagnostic summary.
 * @property {string} namespace - Store namespace where the error originated.
 * @property {string|null} [entityId] - Affected record identifier, if applicable.
 * @property {string|null} [cause] - Underlying exception message, if any.
 */

/**
 * Uniform result envelope returned by all `createCrudStore` operations.
 *
 * @template T
 * @typedef {Object} CrudResult
 * @property {boolean} ok - True when the operation succeeded (including transparent fallback recovery).
 * @property {T|null} data - Resolved entity or entity list when `ok === true`, otherwise `null`.
 * @property {CrudErrorEnvelope|null} error - Populated error envelope when `ok === false`, otherwise `null`.
 * @property {boolean} recoveredFromFallback - True when corrupt storage or missing state was healed via fallback.
 */

export const RPC_CONTRACT_VERSION = '2.0.0';

export const CRUD_ERROR_CODES = Object.freeze({
  INVALID_ID: 'INVALID_ID',
  ALREADY_EXISTS: 'ALREADY_EXISTS',
  NOT_FOUND: 'NOT_FOUND',
  SCHEMA_REJECTED: 'SCHEMA_REJECTED',
  STORAGE_CORRUPT: 'STORAGE_CORRUPT',
  STORAGE_IO_ERROR: 'STORAGE_IO_ERROR',
  RPC_FALLBACK_FAILED: 'RPC_FALLBACK_FAILED',
});
