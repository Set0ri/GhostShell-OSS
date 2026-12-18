#![allow(clippy::missing_safety_doc)]

use crate::engine::SharedGhostEngine;
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use std::ptr;

/// Allocate and initialize a native GhostNShell 2.0 Engine instance.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_create(
    width: u32,
    height: u32,
) -> *mut SharedGhostEngine {
    let engine = Box::new(SharedGhostEngine::new(width, height));
    Box::into_raw(engine)
}

/// Destroy and deallocate a native engine instance.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_destroy(engine: *mut SharedGhostEngine) {
    if !engine.is_null() {
        drop(Box::from_raw(engine));
    }
}

/// Advance the native engine physics, boundary, and spatial simulation by dt_seconds.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_tick(engine: *mut SharedGhostEngine, dt_seconds: f32) {
    if let Some(engine) = engine.as_mut() {
        engine.tick(dt_seconds);
    }
}

/// Set performance mode (0 = HighestPerformance, 1 = Balanced, 2 = HighestQuality, 3 = Custom 60fps).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_set_performance_mode(
    engine: *mut SharedGhostEngine,
    mode_u8: u8,
) {
    ghost_set_performance_mode(engine, mode_u8, 60);
}

/// Set performance mode with explicit custom target FPS when `mode_u8 == 3`.
#[no_mangle]
pub unsafe extern "C" fn ghost_set_performance_mode(
    engine: *mut SharedGhostEngine,
    mode_u8: u8,
    custom_fps: u32,
) {
    if let Some(engine) = engine.as_mut() {
        let mode = match mode_u8 {
            0 => PerformanceMode::HighestPerformance,
            1 => PerformanceMode::Balanced,
            2 => PerformanceMode::HighestQuality,
            3 => PerformanceMode::Custom {
                target_fps: custom_fps.clamp(15, 240),
                physics_hz: 120,
                max_tick_ms: 0.55,
            },
            _ => PerformanceMode::Balanced,
        };
        engine.set_performance_mode(mode);
    }
}

/// Spawn a companion into the simulation at (x, y).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_spawn_companion(
    engine: *mut SharedGhostEngine,
    id: u32,
    x: f32,
    y: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.spawn_companion(id, x, y);
    }
}

/// Spawn a collectible item (0 = coin, 1 = meat, 2 = food).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_spawn_item(
    engine: *mut SharedGhostEngine,
    id: u32,
    item_type_u8: u8,
    x: f32,
    y: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.spawn_item(id, item_type_u8, x, y);
    }
}

/// Handle interactive companion cursor/finger drag.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_handle_drag(
    engine: *mut SharedGhostEngine,
    id: u32,
    x: f32,
    y: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.handle_drag(id, x, y);
    }
}

/// Release interactive drag with toss momentum velocity.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_release_drag(
    engine: *mut SharedGhostEngine,
    id: u32,
    vx: f32,
    vy: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.release_drag(id, vx, vy);
    }
}

/// Copy snapshots from the pinned 256-slot buffer into a host buffer. Returns count of snapshots copied.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_get_snapshots(
    engine: *mut SharedGhostEngine,
    out_buf: *mut CompanionStateSnapshot,
    max_count: u32,
) -> u32 {
    if engine.is_null() || out_buf.is_null() || max_count == 0 {
        return 0;
    }
    let engine = &*engine;
    let count = (engine.snapshot_count as u32).min(max_count);
    ptr::copy_nonoverlapping(engine.snapshot_buffer.as_ptr(), out_buf, count as usize);
    count
}

/// Return fixed-address pointer to the pinned 256-slot `CompanionStateSnapshot` buffer
/// and write the active snapshot count into `*out_count` (if non-null).
#[no_mangle]
pub unsafe extern "C" fn ghost_engine_get_snapshot_buffer(
    engine: *const SharedGhostEngine,
    out_count: *mut usize,
) -> *const CompanionStateSnapshot {
    let Some(engine) = engine.as_ref() else {
        if !out_count.is_null() {
            *out_count = 0;
        }
        return ptr::null();
    };
    if !out_count.is_null() {
        *out_count = engine.snapshot_count;
    }
    engine.snapshot_buffer.as_ptr()
}

/// `ghostnshell_*` alias for `ghost_engine_get_snapshot_buffer`.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_get_snapshot_buffer(
    engine: *const SharedGhostEngine,
    out_count: *mut usize,
) -> *const CompanionStateSnapshot {
    ghost_engine_get_snapshot_buffer(engine, out_count)
}

/// Get direct memory pointer to the contiguous 64-byte snapshot buffer.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_get_buffer_ptr(
    engine: *mut SharedGhostEngine,
) -> *const u8 {
    if let Some(engine) = engine.as_ref() {
        engine.get_snapshot_buffer_ptr()
    } else {
        ptr::null()
    }
}

/// Get size in bytes of the active snapshot buffer.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_get_buffer_bytes(
    engine: *mut SharedGhostEngine,
) -> u32 {
    if let Some(engine) = engine.as_ref() {
        engine.get_snapshot_buffer_len() as u32
    } else {
        0
    }
}

/// Query total number of registered companion shells in the catalog.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_catalog_get_shell_count(
    engine: *mut SharedGhostEngine,
) -> u32 {
    if let Some(engine) = engine.as_ref() {
        engine.catalog.len() as u32
    } else {
        0
    }
}

/// Set Living Light aura state (0 = None, 1 = Glow, 2 = Charged, 3 = Supercharged).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_set_aura(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    aura_u8: u8,
) {
    if let Some(engine) = engine.as_mut() {
        let aura = match aura_u8 {
            1 => ghostnshell_anim::AuraState::Glow,
            2 => ghostnshell_anim::AuraState::Charged,
            3 => ghostnshell_anim::AuraState::Supercharged,
            _ => ghostnshell_anim::AuraState::None,
        };
        engine.set_aura_state(companion_id, aura);
    }
}

/// Apply physical squash & stretch spring impulse on companion.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_apply_squash(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    impulse: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.apply_squash_impulse(companion_id, impulse);
    }
}

/// Trigger action hook event (sound, particles, or shader cues).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_engine_trigger_hook(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    event_type_u8: u8,
    intensity: f32,
) {
    if let Some(engine) = engine.as_mut() {
        let event_type = match event_type_u8 {
            0 => ghostnshell_anim::HookEventType::Footstep,
            1 => ghostnshell_anim::HookEventType::Jump,
            2 => ghostnshell_anim::HookEventType::Land,
            3 => ghostnshell_anim::HookEventType::CastSpell,
            4 => ghostnshell_anim::HookEventType::Cheer,
            5 => ghostnshell_anim::HookEventType::Clash,
            _ => ghostnshell_anim::HookEventType::Custom("action".to_string()),
        };
        engine.trigger_action_hook(companion_id, event_type, intensity, "c_abi_hook");
    }
}

/// Set API key for provider in C-ABI (returns 1 on success, 0 on failure).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ai_set_key(
    engine: *mut SharedGhostEngine,
    provider_ptr: *const std::os::raw::c_char,
    key_ptr: *const std::os::raw::c_char,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        if provider_ptr.is_null() || key_ptr.is_null() {
            return 0;
        }
        let provider = std::ffi::CStr::from_ptr(provider_ptr).to_string_lossy();
        let key = std::ffi::CStr::from_ptr(key_ptr).to_string_lossy();
        if engine.set_api_key(&provider, &key).is_ok() {
            return 1;
        }
    }
    0
}

/// Check if provider has key configured (returns 1 if true, 0 if false).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ai_has_key(
    engine: *mut SharedGhostEngine,
    provider_ptr: *const std::os::raw::c_char,
) -> i32 {
    if let Some(engine) = engine.as_ref() {
        if provider_ptr.is_null() {
            return 0;
        }
        let provider = std::ffi::CStr::from_ptr(provider_ptr).to_string_lossy();
        if engine.has_api_key(&provider) {
            return 1;
        }
    }
    0
}

/// Set local Gemma download checkbox state.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ai_set_gemma_checked(
    engine: *mut SharedGhostEngine,
    checked: i32,
) {
    if let Some(engine) = engine.as_ref() {
        engine.set_gemma_download_checked(checked != 0);
    }
}

/// Set hard budget cap in USD.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_budget_set_hard_cap(
    engine: *mut SharedGhostEngine,
    cap_usd: f64,
) {
    if let Some(engine) = engine.as_ref() {
        engine.set_hard_budget_cap(cap_usd);
    }
}

/// Get current spend in USD.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_budget_get_spend(engine: *mut SharedGhostEngine) -> f64 {
    if let Some(engine) = engine.as_ref() {
        engine.get_current_budget_spend()
    } else {
        0.0
    }
}

/// Reserve budget spend (returns reservation ID > 0 on success, 0 on budget cap exceeded).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_budget_reserve(
    engine: *mut SharedGhostEngine,
    estimated_usd: f64,
    provider_ptr: *const std::os::raw::c_char,
    model_ptr: *const std::os::raw::c_char,
    timestamp_secs: u64,
) -> u64 {
    if let Some(engine) = engine.as_ref() {
        if provider_ptr.is_null() || model_ptr.is_null() {
            return 0;
        }
        let provider = std::ffi::CStr::from_ptr(provider_ptr).to_string_lossy();
        let model = std::ffi::CStr::from_ptr(model_ptr).to_string_lossy();
        engine
            .reserve_budget_spend(estimated_usd, &provider, &model, timestamp_secs)
            .unwrap_or(0)
    } else {
        0
    }
}

/// Commit actual spend for reservation (returns 1 on success, 0 on failure).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_budget_commit(
    engine: *mut SharedGhostEngine,
    reservation_id: u64,
    actual_usd: f64,
) -> i32 {
    if let Some(engine) = engine.as_ref() {
        if engine
            .commit_budget_spend(reservation_id, actual_usd)
            .is_ok()
        {
            return 1;
        }
    }
    0
}

/// Refund reservation (returns 1 on success, 0 on failure).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_budget_refund(
    engine: *mut SharedGhostEngine,
    reservation_id: u64,
) -> i32 {
    if let Some(engine) = engine.as_ref() {
        if engine.refund_budget_reservation(reservation_id) {
            return 1;
        }
    }
    0
}

// =========================================================================
// Milestone M4: Swarm Behaviors C-ABI
// =========================================================================

/// Trigger synchronized paired duel between rivals.
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_swarm_trigger_duel(
    engine: *mut SharedGhostEngine,
    actor_id: u32,
    partner_id: u32,
    action_ptr: *const std::os::raw::c_char,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        if !action_ptr.is_null() {
            let action = std::ffi::CStr::from_ptr(action_ptr).to_string_lossy();
            if engine
                .trigger_wand_duel(actor_id, partner_id, &action)
                .is_some()
            {
                return 1;
            }
        }
    }
    0
}

/// Advance rival couple stage (returns stage index 0..7).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_swarm_advance_couple_stage(
    engine: *mut SharedGhostEngine,
    actor_id: u32,
    partner_id: u32,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        let (idx, _name) = engine.advance_rival_couple_stage(actor_id, partner_id);
        idx as i32
    } else {
        0
    }
}

/// Set AI-settable character nickname locally scoped per (ai_id, human_user_id).
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_swarm_set_ai_name(
    engine: *mut SharedGhostEngine,
    ai_id_ptr: *const std::os::raw::c_char,
    user_id_ptr: *const std::os::raw::c_char,
    nickname_ptr: *const std::os::raw::c_char,
) -> i32 {
    if let Some(engine) = engine.as_ref() {
        if !ai_id_ptr.is_null() && !user_id_ptr.is_null() && !nickname_ptr.is_null() {
            let ai_id = std::ffi::CStr::from_ptr(ai_id_ptr).to_string_lossy();
            let user_id = std::ffi::CStr::from_ptr(user_id_ptr).to_string_lossy();
            let nickname = std::ffi::CStr::from_ptr(nickname_ptr).to_string_lossy();
            engine.set_ai_character_name(&ai_id, &user_id, &nickname);
            return 1;
        }
    }
    0
}

// =========================================================================
// Milestone M4: Floating UI UX & Notification Bubble C-ABI
// =========================================================================

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ui_pointer_down(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    x: f32,
    y: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.handle_shell_pointer_down(companion_id, x, y);
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ui_pointer_move(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    x: f32,
    y: f32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.handle_shell_pointer_move(companion_id, x, y);
    }
}

/// Returns: 0 = DragCompleted, 1 = TrayOpened/SwitchedToTray, 2 = UiClosed, 3 = CompanionWoken
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ui_pointer_up(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    current_time: f64,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        match engine.handle_shell_pointer_up(companion_id, current_time) {
            ghostnshell_ui::ShellUiEvent::DragCompleted => 0,
            ghostnshell_ui::ShellUiEvent::TrayOpened
            | ghostnshell_ui::ShellUiEvent::SwitchedToTray => 1,
            ghostnshell_ui::ShellUiEvent::UiClosed => 2,
            ghostnshell_ui::ShellUiEvent::CompanionWoken => 3,
        }
    } else {
        2
    }
}

/// Returns 1 on MessageOpenedAndAddressed, 0 on NoMessages
#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ui_bubble_click(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        match engine.handle_notification_bubble_click(companion_id) {
            ghostnshell_ui::BubbleClickResult::MessageOpenedAndAddressed => 1,
            ghostnshell_ui::BubbleClickResult::NoMessages => 0,
        }
    } else {
        0
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_ui_is_bubble_visible(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    current_time: f64,
) -> i32 {
    if let Some(engine) = engine.as_ref() {
        if engine.is_notification_bubble_visible(companion_id, current_time) {
            1
        } else {
            0
        }
    } else {
        0
    }
}

// =========================================================================
// Milestone M4 & R8: Deterministic Control Lease C-ABI
// =========================================================================

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_control_request_lease(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    priority: u8,
    holder_ptr: *const std::os::raw::c_char,
    ttl_secs: f64,
    current_time: f64,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        if !holder_ptr.is_null() {
            let holder = std::ffi::CStr::from_ptr(holder_ptr).to_string_lossy();
            if engine.request_control_lease(companion_id, priority, &holder, ttl_secs, current_time)
            {
                return 1;
            }
        }
    }
    0
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_control_release_lease(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    holder_ptr: *const std::os::raw::c_char,
) -> i32 {
    if let Some(engine) = engine.as_mut() {
        if !holder_ptr.is_null() {
            let holder = std::ffi::CStr::from_ptr(holder_ptr).to_string_lossy();
            if engine.release_control_lease(companion_id, &holder) {
                return 1;
            }
        }
    }
    0
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_control_user_grab_start(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    current_time: f64,
) {
    if let Some(engine) = engine.as_mut() {
        engine.user_grab_start(companion_id, current_time);
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_control_user_grab_end(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
) {
    if let Some(engine) = engine.as_mut() {
        engine.user_grab_end(companion_id);
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_control_get_priority(
    engine: *mut SharedGhostEngine,
    companion_id: u32,
    current_time: f64,
) -> u8 {
    if let Some(engine) = engine.as_ref() {
        engine.get_control_lease_priority(companion_id, current_time)
    } else {
        0
    }
}

// =========================================================================
// Milestone M5: Telemetry Lab, GenUI & MCP C-ABI Functions
// =========================================================================

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_lab_toggle_bounding_boxes(
    engine: *mut SharedGhostEngine,
) -> u8 {
    if let Some(engine) = engine.as_ref() {
        if engine.toggle_telemetry_bounding_boxes() {
            1
        } else {
            0
        }
    } else {
        0
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_lab_get_telemetry_json(
    engine: *mut SharedGhostEngine,
    out_buf: *mut u8,
    max_len: usize,
) -> usize {
    if let Some(engine) = engine.as_ref() {
        if !out_buf.is_null() && max_len > 0 {
            let snap = engine.get_telemetry_hud_snapshot();
            if let Ok(json_str) = serde_json::to_string(&snap) {
                let bytes = json_str.as_bytes();
                let len = bytes.len().min(max_len);
                std::ptr::copy_nonoverlapping(bytes.as_ptr(), out_buf, len);
                return len;
            }
        }
    }
    0
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_lab_log_error(
    engine: *mut SharedGhostEngine,
    subsystem_ptr: *const std::os::raw::c_char,
    code: i32,
    msg_ptr: *const std::os::raw::c_char,
    severity_u8: u8,
) {
    if let Some(engine) = engine.as_ref() {
        if !subsystem_ptr.is_null() && !msg_ptr.is_null() {
            let subsystem = std::ffi::CStr::from_ptr(subsystem_ptr).to_string_lossy();
            let msg = std::ffi::CStr::from_ptr(msg_ptr).to_string_lossy();
            let severity = match severity_u8 {
                0 => ghostnshell_lab::ErrorSeverity::Trace,
                1 => ghostnshell_lab::ErrorSeverity::Debug,
                2 => ghostnshell_lab::ErrorSeverity::Info,
                3 => ghostnshell_lab::ErrorSeverity::Warning,
                4 => ghostnshell_lab::ErrorSeverity::Error,
                _ => ghostnshell_lab::ErrorSeverity::Critical,
            };
            engine.log_telemetry_error(&subsystem, code, &msg, severity);
        }
    }
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_lab_mcp_client_request(
    engine: *mut SharedGhostEngine,
    req_json_ptr: *const std::os::raw::c_char,
    out_buf: *mut u8,
    max_len: usize,
) -> usize {
    if let Some(engine) = engine.as_ref() {
        if !req_json_ptr.is_null() && !out_buf.is_null() && max_len > 0 {
            let req_str = std::ffi::CStr::from_ptr(req_json_ptr).to_string_lossy();
            let res_str = engine.handle_mcp_client_request(&req_str);
            let bytes = res_str.as_bytes();
            let len = bytes.len().min(max_len);
            std::ptr::copy_nonoverlapping(bytes.as_ptr(), out_buf, len);
            return len;
        }
    }
    0
}

#[no_mangle]
pub unsafe extern "C" fn ghostnshell_lab_inbound_mcp_execute(
    engine: *mut SharedGhostEngine,
    tool_name_ptr: *const std::os::raw::c_char,
    params_json_ptr: *const std::os::raw::c_char,
    current_time: f64,
    out_buf: *mut u8,
    max_len: usize,
) -> usize {
    if let Some(engine) = engine.as_ref() {
        if !tool_name_ptr.is_null() && !out_buf.is_null() && max_len > 0 {
            let tool_name = std::ffi::CStr::from_ptr(tool_name_ptr).to_string_lossy();
            let params_json = if !params_json_ptr.is_null() {
                std::ffi::CStr::from_ptr(params_json_ptr).to_string_lossy()
            } else {
                std::borrow::Cow::Borrowed("{}")
            };
            let res_str = engine.execute_inbound_mcp_tool(&tool_name, &params_json, current_time);
            let bytes = res_str.as_bytes();
            let len = bytes.len().min(max_len);
            std::ptr::copy_nonoverlapping(bytes.as_ptr(), out_buf, len);
            return len;
        }
    }
    0
}

use ghostnshell_core::motion::{Path as TravelPath, Point as StagePoint};

#[no_mangle]
pub extern "C" fn ghostshell_travel(
    start: StagePoint,
    width: f64,
    height: f64,
    side: f64,
    ledge: StagePoint,
    kind: u32,
    began: f64,
    turn: bool,
) -> TravelPath {
    TravelPath::stage(start, [width, height, side], ledge, kind, began, turn)
}

#[no_mangle]
pub extern "C" fn ghostshell_position(path: TravelPath, now: f64) -> StagePoint {
    path.sample(now)
}
