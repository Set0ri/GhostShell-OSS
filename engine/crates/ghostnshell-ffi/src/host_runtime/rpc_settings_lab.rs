//! View 5 (`settings.*`, `theme.set`, `checkpoint.*`), View 6 (`lab.*`, `studio.*`, `mcp.*`) & OS Disk Probe.

use std::fs;
use std::path::Path;
#[cfg(unix)]
use std::process::Command;
use std::sync::Arc;

use parking_lot::Mutex;
use serde_json::{json, Value};

use ghostnshell_anim::PipelineSdk;
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_lab::character_studio::{
    AnimationPipeline, GenericActionRecipe as StudioActionRecipe,
};
use ghostnshell_lab::settings_cascade::{
    ChatAiMode, ChatDisplayMode, MessageTrigger, PhysicalBehavior, SettingsCascade,
    ShellSettingsProfile, SpeechCadence,
};
use ghostnshell_lab::{telemetry::BoundingBoxToggles, ErrorSeverity};
use ghostnshell_ui::ControlPriority;

use super::assets::{
    materialize_default_custom_shell_sprites, read_studio_compiled_sprites_base64,
};
use super::{
    decode_base64_clean, decode_hex_clean, rpc_ok, rpc_typed_err, HostRuntime, RpcErrorCode,
};

/// Query real free disk bytes available to the current user at `target_dir`.
pub fn query_free_disk_bytes(target_dir: &Path) -> Option<u64> {
    let probe = if target_dir.exists() {
        target_dir.to_path_buf()
    } else if let Some(parent) = target_dir.parent().filter(|p| p.exists()) {
        parent.to_path_buf()
    } else {
        std::env::temp_dir()
    };

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;
        #[link(name = "kernel32")]
        extern "system" {
            fn GetDiskFreeSpaceExW(
                lpDirectoryName: *const u16,
                lpFreeBytesAvailableToCaller: *mut u64,
                lpTotalNumberOfBytes: *mut u64,
                lpTotalNumberOfFreeBytes: *mut u64,
            ) -> i32;
        }
        let mut wide: Vec<u16> = probe.as_os_str().encode_wide().collect();
        wide.push(0);
        let mut free_avail: u64 = 0;
        let mut total_bytes: u64 = 0;
        let mut total_free: u64 = 0;
        let ok = unsafe {
            GetDiskFreeSpaceExW(
                wide.as_ptr(),
                &mut free_avail,
                &mut total_bytes,
                &mut total_free,
            )
        };
        if ok != 0 {
            return Some(free_avail);
        }
    }

    #[cfg(unix)]
    {
        use std::ffi::CString;
        use std::os::unix::ffi::OsStrExt;
        if let Ok(c_path) = CString::new(probe.as_os_str().as_bytes()) {
            let mut vfs: libc::statvfs = unsafe { std::mem::zeroed() };
            let rc = unsafe { libc::statvfs(c_path.as_ptr(), &mut vfs) };
            if rc == 0 {
                // libc exposes different integer widths across Unix targets.
                #[allow(clippy::unnecessary_cast)]
                let bsize = if vfs.f_frsize > 0 {
                    vfs.f_frsize as u64
                } else {
                    vfs.f_bsize as u64
                };
                #[allow(clippy::unnecessary_cast)]
                let available = vfs.f_bavail as u64;
                return Some(available.saturating_mul(bsize));
            }
        }

        if let Ok(out) = Command::new("df").arg("-Pk").arg(&probe).output() {
            if out.status.success() {
                let text = String::from_utf8_lossy(&out.stdout);
                if let Some(line) = text.lines().nth(1) {
                    let cols: Vec<&str> = line.split_whitespace().collect();
                    if let Some(avail_kb) = cols.get(3).and_then(|s| s.parse::<u64>().ok()) {
                        return Some(avail_kb.saturating_mul(1024));
                    }
                }
            }
        }
    }

    None
}

fn parse_chat_ai_mode_with_params(val: &Value, params: &Value) -> ChatAiMode {
    if let Some(s) = val.as_str() {
        return match s.to_lowercase().as_str() {
            "static" | "phrase" => ChatAiMode::Static,
            "generative" | "local" => ChatAiMode::Generative,
            "api" | "cloud" => ChatAiMode::API,
            "antigravity" | "agy" => ChatAiMode::Antigravity,
            "custom" => {
                let init = params
                    .get("custom_initial")
                    .or_else(|| params.get("initial"))
                    .and_then(|v| v.as_str())
                    .map(parse_trigger)
                    .unwrap_or(MessageTrigger::Phrase);
                let follow = params
                    .get("custom_follow_up")
                    .or_else(|| params.get("follow_up"))
                    .and_then(|v| v.as_str())
                    .map(parse_trigger)
                    .unwrap_or(MessageTrigger::Generative);
                ChatAiMode::Custom {
                    initial: init,
                    follow_up: follow,
                }
            }
            _ => ChatAiMode::Default,
        };
    }
    parse_chat_ai_mode(val)
}

fn serialize_cascade_with_nested_display_modes(c: &SettingsCascade) -> Value {
    let mut val = serde_json::to_value(c).unwrap_or_else(|_| json!({}));
    if let Some(root) = val.as_object_mut() {
        if let Some(sys) = root.get_mut("system").and_then(|v| v.as_object_mut()) {
            sys.entry("model_override".to_string())
                .or_insert_with(|| json!(c.system_model_override));
        }
        if let Some(ms) = root.get_mut("main_shell").and_then(|v| v.as_object_mut()) {
            ms.entry("chat_display_mode".to_string())
                .or_insert_with(|| json!(c.main_shell_chat_display_mode));
            ms.entry("model_override".to_string())
                .or_insert_with(|| json!(c.main_shell_model_override));
        }
        if let Some(osd) = root
            .get_mut("other_shells_default")
            .and_then(|v| v.as_object_mut())
        {
            osd.entry("chat_display_mode".to_string())
                .or_insert_with(|| json!(c.other_shells_default_chat_display_mode));
            osd.entry("model_override".to_string())
                .or_insert_with(|| json!(c.other_shells_default_model_override));
        }
        if let Some(os_map) = root.get_mut("other_shells").and_then(|v| v.as_object_mut()) {
            for (sid, dm) in &c.other_shell_chat_display_modes {
                let entry = os_map
                    .entry(sid.clone())
                    .or_insert_with(|| json!(ShellSettingsProfile::default()));
                if let Some(p_obj) = entry.as_object_mut() {
                    p_obj.insert("chat_display_mode".to_string(), json!(dm));
                }
            }
            for (sid, mo) in &c.other_shell_model_overrides {
                let entry = os_map
                    .entry(sid.clone())
                    .or_insert_with(|| json!(ShellSettingsProfile::default()));
                if let Some(p_obj) = entry.as_object_mut() {
                    p_obj.insert("model_override".to_string(), json!(mo));
                }
            }
            for (sid, entry) in os_map.iter_mut() {
                if let Some(p_obj) = entry.as_object_mut() {
                    let dm = c
                        .other_shell_chat_display_modes
                        .get(sid)
                        .copied()
                        .unwrap_or(ChatDisplayMode::Default);
                    p_obj
                        .entry("chat_display_mode".to_string())
                        .or_insert_with(|| json!(dm));
                    let mo = c.other_shell_model_overrides.get(sid).cloned();
                    p_obj
                        .entry("model_override".to_string())
                        .or_insert_with(|| json!(mo));
                }
            }
        }
    }
    val
}

fn parse_chat_ai_mode(val: &Value) -> ChatAiMode {
    if let Some(s) = val.as_str() {
        return match s.to_lowercase().as_str() {
            "static" | "phrase" => ChatAiMode::Static,
            "generative" | "local" => ChatAiMode::Generative,
            "api" | "cloud" => ChatAiMode::API,
            "antigravity" | "agy" => ChatAiMode::Antigravity,
            _ => ChatAiMode::Default,
        };
    }
    if let Some(obj) = val.as_object() {
        if let Some(custom) = obj.get("Custom").or_else(|| obj.get("custom")) {
            let init = custom
                .get("initial")
                .and_then(|v| v.as_str())
                .map(parse_trigger)
                .unwrap_or(MessageTrigger::Phrase);
            let follow = custom
                .get("follow_up")
                .and_then(|v| v.as_str())
                .map(parse_trigger)
                .unwrap_or(MessageTrigger::Generative);
            return ChatAiMode::Custom {
                initial: init,
                follow_up: follow,
            };
        }
        if obj.get("mode").and_then(|v| v.as_str()) == Some("Custom") {
            let init = obj
                .get("initial")
                .and_then(|v| v.as_str())
                .map(parse_trigger)
                .unwrap_or(MessageTrigger::Phrase);
            let follow = obj
                .get("follow_up")
                .and_then(|v| v.as_str())
                .map(parse_trigger)
                .unwrap_or(MessageTrigger::Generative);
            return ChatAiMode::Custom {
                initial: init,
                follow_up: follow,
            };
        }
    }
    ChatAiMode::Default
}

fn parse_trigger(s: &str) -> MessageTrigger {
    match s.to_lowercase().as_str() {
        "generative" | "local" => MessageTrigger::Generative,
        "api" | "cloud" => MessageTrigger::Api,
        "antigravity" | "agy" => MessageTrigger::Antigravity,
        _ => MessageTrigger::Phrase,
    }
}

pub(crate) fn parse_speech_cadence(s: &str) -> SpeechCadence {
    match s.to_lowercase().as_str() {
        "none" => SpeechCadence::None,
        "idle" => SpeechCadence::Idle,
        "zen" => SpeechCadence::Zen,
        "chill" => SpeechCadence::Chill,
        "active" => SpeechCadence::Active,
        "emotional" => SpeechCadence::Emotional,
        _ => SpeechCadence::Default,
    }
}

pub(crate) fn parse_physical_behavior(s: &str, seed: u64) -> PhysicalBehavior {
    match s.trim().to_ascii_lowercase().as_str() {
        "idle" => PhysicalBehavior::Idle,
        "zen" => PhysicalBehavior::Zen,
        "chill" => PhysicalBehavior::Chill,
        "balanced" => PhysicalBehavior::Balanced,
        "active" => PhysicalBehavior::Active,
        "emotional" => PhysicalBehavior::Emotional,
        "random" => PhysicalBehavior::Random(seed),
        _ => PhysicalBehavior::Default,
    }
}

fn parse_physical_behavior_value(val: &Value, default_seed: u64) -> PhysicalBehavior {
    if let Some(s) = val.as_str() {
        return parse_physical_behavior(s, default_seed);
    }
    if let Some(obj) = val.as_object() {
        if let Some(seed_val) = obj.get("Random").or_else(|| obj.get("random")) {
            let parsed_seed = seed_val.as_u64().unwrap_or(default_seed);
            return PhysicalBehavior::Random(parsed_seed);
        }
    }
    PhysicalBehavior::Default
}

fn parse_chat_display_mode(s: &str) -> ChatDisplayMode {
    match s.trim().to_ascii_lowercase().as_str() {
        "showchatmessage" | "show_chat_message" | "show_chat" | "chat" | "open_chat"
        | "show chat message" => ChatDisplayMode::ShowChatMessage,
        "notificationbubble"
        | "notification_bubble"
        | "bubble"
        | "show chat notification bubble" => ChatDisplayMode::NotificationBubble,
        "hidechatbubble" | "hide_chat_bubble" | "hide_bubble" | "hidden" | "hide chat bubble" => {
            ChatDisplayMode::HideChatBubble
        }
        _ => ChatDisplayMode::Default,
    }
}

fn format_mcp_client_rpc_result(id: Value, out_str: &str) -> Value {
    let mut out_val: Value = serde_json::from_str(out_str).unwrap_or_else(|_| json!({}));
    if let Some(inner_map) = out_val.get("result").and_then(|v| v.as_object()).cloned() {
        if let Some(top_obj) = out_val.as_object_mut() {
            for (k, v) in inner_map {
                top_obj.entry(k).or_insert(v);
            }
        }
    }
    rpc_ok(id, out_val)
}

pub(crate) fn dispatch_mcp_client_call_unlocked(
    id: Value,
    params: &Value,
    runtime: &Arc<Mutex<HostRuntime>>,
) -> Value {
    let mcp_client = {
        let guard = runtime.lock();
        Arc::clone(&guard.engine.mcp_client)
    };
    let sub_method = params
        .get("mcp_method")
        .and_then(|v| v.as_str())
        .unwrap_or("tasks.list_tasks");
    let sub_params = params
        .get("mcp_params")
        .cloned()
        .unwrap_or_else(|| json!({}));
    let envelope = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": sub_method,
        "params": sub_params,
    });
    let out_str = mcp_client.handle_json_str(&envelope.to_string());
    format_mcp_client_rpc_result(id, &out_str)
}

fn check_companion_lease_permission(
    rt: &HostRuntime,
    cid: u32,
    params: &Value,
    now_secs: f64,
) -> Result<(), String> {
    let prio = rt.engine.get_control_lease_priority(cid, now_secs);
    if prio >= ControlPriority::UserGrab.to_u8() {
        return Err("Preempted by user grab".to_string());
    }
    if rt.engine.inbound_mcp.is_autonomous_opt_in() {
        return Ok(());
    }
    if prio < ControlPriority::AntigravitySession.to_u8() {
        return Err(
            "No active Antigravity control lease on shell; call shell_takeover first or enable autonomous opt-in"
                .to_string(),
        );
    }
    let caller = params
        .get("session_id")
        .or_else(|| params.get("agent_id"))
        .or_else(|| params.get("holder"))
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .unwrap_or("antigravity_agent");
    let holder = rt.engine.get_control_lease_holder(cid, now_secs);
    if holder != caller {
        return Err(format!(
            "Control lease held by '{}', not '{}'",
            holder, caller
        ));
    }
    Ok(())
}

pub(crate) fn execute_live_shell_tool(
    rt: &mut HostRuntime,
    tool: &str,
    params: &Value,
    now_secs: f64,
    strict_rpc_errors: bool,
) -> Result<Value, String> {
    let target_key = params
        .get("shell_id")
        .or_else(|| params.get("companion_id"))
        .and_then(|v| {
            v.as_str()
                .map(|s| s.to_string())
                .or_else(|| v.as_u64().map(|n| n.to_string()))
        })
        .unwrap_or_else(|| "antigravity".to_string());

    match tool {
        "shell_list" => {
            let filter_opt = params
                .get("filter")
                .and_then(|v| v.as_str())
                .map(|s| s.trim().to_lowercase())
                .filter(|s| !s.is_empty());
            let mut companions = rt.serialize_companions(now_secs);
            if let Some(ref f) = filter_opt {
                companions.retain(|c| {
                    c.get("shell_id")
                        .and_then(|v| v.as_str())
                        .map(|s| s.to_lowercase().contains(f))
                        .unwrap_or(false)
                });
            }
            Ok(json!({
                "companions": companions,
                "count": companions.len(),
            }))
        }

        "shell_spawn" => {
            let shell_id = params
                .get("shell_id")
                .and_then(|v| v.as_str())
                .unwrap_or("aria")
                .to_string();
            if rt.engine.get_shell(&shell_id).is_none() {
                let msg = format!("Unknown shell_id '{}'", shell_id);
                return if strict_rpc_errors {
                    Err(msg)
                } else {
                    Ok(json!({ "success": false, "error": msg }))
                };
            }
            let x = params.get("x").and_then(|v| v.as_f64()).map(|v| v as f32);
            let y = params.get("y").and_then(|v| v.as_f64()).map(|v| v as f32);
            let cid = rt.spawn_shell(&shell_id, x, y);
            Ok(json!({
                "success": true,
                "spawned": true,
                "companion_id": cid,
                "shell_id": shell_id,
            }))
        }

        "shell_despawn" => {
            let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) else {
                return if strict_rpc_errors {
                    Err("Companion not found".to_string())
                } else {
                    Ok(
                        json!({ "success": false, "removed": false, "error": "Companion not found" }),
                    )
                };
            };
            rt.engine.despawn_companion(cid);
            rt.companion_shells.remove(&cid);
            rt.companion_speeches.remove(&cid);
            rt.companion_actions.remove(&cid);
            Ok(
                json!({ "success": true, "removed": true, "companion_id": cid, "shell_id": shell_id }),
            )
        }

        "shell_get_state" => {
            if let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) {
                let serialized = rt.serialize_companions(now_secs);
                if let Some(entry) = serialized
                    .into_iter()
                    .find(|v| v.get("id").and_then(|i| i.as_u64()) == Some(cid as u64))
                {
                    let mut out = entry;
                    if let Some(obj) = out.as_object_mut() {
                        obj.insert("companion_id".to_string(), json!(shell_id));
                        obj.insert(
                            "control_priority".to_string(),
                            json!(rt.engine.get_control_lease_priority(cid, now_secs)),
                        );
                        obj.insert(
                            "current_action".to_string(),
                            json!(rt
                                .companion_actions
                                .get(&cid)
                                .and_then(|(a, exp)| if now_secs < *exp {
                                    Some(a.clone())
                                } else {
                                    None
                                })
                                .unwrap_or_else(|| "idle".to_string())),
                        );
                    }
                    return Ok(out);
                }
            }
            let out_str = rt
                .engine
                .execute_inbound_mcp_tool(tool, &params.to_string(), now_secs);
            Ok(serde_json::from_str(&out_str).unwrap_or_else(|_| json!({})))
        }

        "shell_takeover" => {
            if !rt.agy_controller_enabled {
                return Ok(json!({
                    "success": false,
                    "granted": false,
                    "error": "Antigravity controller disabled in AI Hub"
                }));
            }
            if let Some(s) = params.get("ttl_seconds").and_then(|v| v.as_f64()) {
                if !s.is_finite() || s <= 0.0 {
                    return Err("ttl_seconds must be a positive finite number".to_string());
                }
            }
            if let Some(ms) = params.get("ttl_ms").and_then(|v| v.as_f64()) {
                if !ms.is_finite() || ms <= 0.0 {
                    return Err("ttl_ms must be a positive finite number".to_string());
                }
            }

            let session_id = params
                .get("session_id")
                .or_else(|| params.get("agent_id"))
                .or_else(|| params.get("holder"))
                .and_then(|v| v.as_str())
                .unwrap_or("antigravity_agent");
            let ttl_seconds = params
                .get("ttl_seconds")
                .or_else(|| params.get("ttl_secs"))
                .and_then(|v| v.as_f64())
                .or_else(|| {
                    params
                        .get("ttl_ms")
                        .and_then(|v| v.as_f64())
                        .map(|ms| ms / 1000.0)
                })
                .unwrap_or(30.0)
                .clamp(0.5, 3600.0);

            let (cid, shell_id) = match rt.resolve_companion_target(&target_key) {
                Some(pair) => pair,
                None => {
                    if rt.engine.get_shell(&target_key).is_some() {
                        let c = rt.find_or_spawn_shell(&target_key, 360.0);
                        (c, target_key.clone())
                    } else {
                        let msg = format!("Unknown companion '{}'", target_key);
                        return if strict_rpc_errors {
                            Err(msg)
                        } else {
                            Ok(
                                json!({ "success": false, "granted": false, "lease_granted": false, "error": msg }),
                            )
                        };
                    }
                }
            };

            let granted = rt.engine.request_control_lease(
                cid,
                ControlPriority::AntigravitySession.to_u8(),
                session_id,
                ttl_seconds,
                now_secs,
            );
            let _ = rt.engine.execute_inbound_mcp_tool(
                "shell_takeover",
                &json!({ "shell_id": shell_id, "session_id": session_id, "ttl_seconds": ttl_seconds })
                    .to_string(),
                now_secs,
            );
            let holder = rt.engine.get_control_lease_holder(cid, now_secs);
            let prio = rt.engine.get_control_lease_priority(cid, now_secs);
            Ok(json!({
                "success": granted,
                "granted": granted,
                "lease_granted": granted,
                "companion_id": cid,
                "shell_id": shell_id,
                "lease_holder": holder,
                "priority": prio,
                "expires_at": now_secs + ttl_seconds,
            }))
        }

        "shell_release" => {
            let session_id = params
                .get("session_id")
                .or_else(|| params.get("agent_id"))
                .or_else(|| params.get("holder"))
                .and_then(|v| v.as_str())
                .unwrap_or("antigravity_agent");
            if let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) {
                let released = rt.engine.release_control_lease(cid, session_id);
                let _ = rt.engine.execute_inbound_mcp_tool(
                    "shell_release",
                    &json!({ "shell_id": shell_id, "session_id": session_id }).to_string(),
                    now_secs,
                );
                return Ok(json!({
                    "success": released,
                    "released": released,
                    "companion_id": cid,
                    "shell_id": shell_id,
                    "lease_holder": rt.engine.get_control_lease_holder(cid, now_secs),
                    "priority": rt.engine.get_control_lease_priority(cid, now_secs),
                }));
            }
            Ok(json!({ "success": true, "released": true, "lease_holder": "autonomous" }))
        }

        "shell_move" => {
            if !rt.agy_controller_enabled {
                return Ok(
                    json!({ "success": false, "error": "Antigravity controller disabled in AI Hub" }),
                );
            }
            if let Some(dur) = params.get("duration_ms").and_then(|v| v.as_f64()) {
                if !dur.is_finite() || dur < 0.0 {
                    return Err("duration_ms must be a non-negative finite number".to_string());
                }
            }
            let tx_opt = params
                .get("target_x")
                .or_else(|| params.get("x"))
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite());
            let ty_opt = params
                .get("target_y")
                .or_else(|| params.get("y"))
                .and_then(|v| v.as_f64())
                .filter(|v| v.is_finite());

            if strict_rpc_errors && tx_opt.is_none() && ty_opt.is_none() {
                return Err("target_x/x or target_y/y coordinate required".to_string());
            }

            let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) else {
                let msg = format!("Unknown companion '{}'", target_key);
                return if strict_rpc_errors {
                    Err(msg)
                } else {
                    Ok(json!({ "success": false, "error": msg }))
                };
            };

            if let Err(lease_err) = check_companion_lease_permission(rt, cid, params, now_secs) {
                return if strict_rpc_errors && !lease_err.contains("Preempted") {
                    Err(lease_err)
                } else {
                    Ok(json!({ "success": false, "error": lease_err }))
                };
            }

            let cur_pos = rt
                .engine
                .companions
                .iter()
                .find(|c| c.companion_id == cid)
                .map(|c| (c.x, c.y))
                .unwrap_or((320.0, (rt.engine.height as f32 - 80.0).max(120.0)));
            let tx = tx_opt.map(|v| v as f32).unwrap_or(cur_pos.0);
            let ty = ty_opt.map(|v| v as f32).unwrap_or(cur_pos.1);

            let clamped_x = tx.clamp(16.0, (rt.engine.width as f32 - 16.0).max(32.0));
            let clamped_y = ty.clamp(16.0, (rt.engine.height as f32).max(32.0));
            if let Some(snap) = rt
                .engine
                .companions
                .iter_mut()
                .find(|c| c.companion_id == cid)
            {
                let prev_x = snap.x;
                snap.x = clamped_x;
                snap.y = clamped_y;
                snap.set_facing_left(clamped_x < prev_x);
            }
            if let Some(sm) = rt.engine.ui_state_machines.get_mut(&cid) {
                sm.shell_x = clamped_x;
                sm.shell_y = clamped_y;
            }
            let _ = rt.engine.execute_inbound_mcp_tool(
                "shell_move",
                &json!({ "shell_id": shell_id, "target_x": clamped_x, "target_y": clamped_y })
                    .to_string(),
                now_secs,
            );
            rt.engine.tick(0.001);
            Ok(json!({
                "success": true,
                "moved": true,
                "companion_id": cid,
                "shell_id": shell_id,
                "x": clamped_x,
                "y": clamped_y,
            }))
        }

        "shell_speak" => {
            if !rt.agy_controller_enabled {
                return Ok(
                    json!({ "success": false, "error": "Antigravity controller disabled in AI Hub" }),
                );
            }
            let message_opt = params
                .get("message")
                .or_else(|| params.get("text"))
                .and_then(|v| v.as_str());
            if strict_rpc_errors && message_opt.is_none() {
                return Err("message or text parameter required".to_string());
            }
            let message = message_opt.unwrap_or("");

            let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) else {
                let msg = format!("Unknown companion '{}'", target_key);
                return if strict_rpc_errors {
                    Err(msg)
                } else {
                    Ok(json!({ "success": false, "error": msg }))
                };
            };

            if let Err(lease_err) = check_companion_lease_permission(rt, cid, params, now_secs) {
                return if strict_rpc_errors && !lease_err.contains("Preempted") {
                    Err(lease_err)
                } else {
                    Ok(json!({ "success": false, "error": lease_err }))
                };
            }

            rt.companion_speeches.insert(cid, message.to_string());
            rt.engine.push_notification_message(cid);
            let _ = rt.engine.execute_inbound_mcp_tool(
                "shell_speak",
                &json!({ "shell_id": shell_id, "message": message }).to_string(),
                now_secs,
            );
            Ok(json!({
                "success": true,
                "spoken": true,
                "speech": message,
                "speaker": shell_id,
                "companion_id": cid,
            }))
        }

        "shell_act" => {
            if !rt.agy_controller_enabled {
                return Ok(
                    json!({ "success": false, "error": "Antigravity controller disabled in AI Hub" }),
                );
            }
            let action_opt = params
                .get("action_name")
                .or_else(|| params.get("action_id"))
                .or_else(|| params.get("action"))
                .and_then(|v| v.as_str())
                .filter(|s| !s.trim().is_empty());
            if strict_rpc_errors && action_opt.is_none() {
                return Err("action_name or action parameter required".to_string());
            }
            let action_name = action_opt.unwrap_or("idle");

            let Some((cid, shell_id)) = rt.resolve_companion_target(&target_key) else {
                let msg = format!("Unknown companion '{}'", target_key);
                return if strict_rpc_errors {
                    Err(msg)
                } else {
                    Ok(json!({ "success": false, "error": msg }))
                };
            };

            if let Err(lease_err) = check_companion_lease_permission(rt, cid, params, now_secs) {
                return if strict_rpc_errors && !lease_err.contains("Preempted") {
                    Err(lease_err)
                } else {
                    Ok(json!({ "success": false, "error": lease_err }))
                };
            }

            rt.companion_actions
                .insert(cid, (action_name.to_string(), now_secs + 4.5));
            let matched_custom_hook = rt.engine.apply_action_visual_hook(cid, action_name);
            let _ = rt.engine.execute_inbound_mcp_tool(
                "shell_act",
                &json!({ "shell_id": shell_id, "action_name": action_name }).to_string(),
                now_secs,
            );
            Ok(json!({
                "success": true,
                "playing": true,
                "action": action_name,
                "companion_id": cid,
                "shell_id": shell_id,
                "lighting_hook_triggered": true,
                "matched_visual_hook_profile": matched_custom_hook,
            }))
        }

        "shell_set_name" => {
            let ai_id = params
                .get("ai_id")
                .or_else(|| params.get("shell_id"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            let user_id = params
                .get("human_user_id")
                .and_then(|v| v.as_str())
                .unwrap_or("default_user");
            let nickname = params
                .get("nickname")
                .or_else(|| params.get("name"))
                .and_then(|v| v.as_str())
                .unwrap_or("");
            if ai_id.trim().is_empty() || nickname.trim().is_empty() {
                return Err("ai_id and nickname/name are required".to_string());
            }
            rt.engine.set_ai_character_name(ai_id, user_id, nickname);
            let normalized = json!({
                "ai_id": ai_id,
                "human_user_id": user_id,
                "nickname": nickname,
                "name": nickname,
            });
            let out_str = rt.engine.execute_inbound_mcp_tool(
                "shell_set_name",
                &normalized.to_string(),
                now_secs,
            );
            rt.save_persisted_state();
            Ok(serde_json::from_str(&out_str).unwrap_or_else(|_| {
                json!({
                    "success": true,
                    "ai_id": ai_id,
                    "human_user_id": user_id,
                    "nickname": nickname,
                    "name": nickname,
                })
            }))
        }

        "shell_get_name" => {
            let ai_id = params
                .get("ai_id")
                .or_else(|| params.get("shell_id"))
                .and_then(|v| v.as_str())
                .unwrap_or("aria");
            let user_id = params
                .get("human_user_id")
                .and_then(|v| v.as_str())
                .unwrap_or("default_user");
            let default_name = params
                .get("default_name")
                .and_then(|v| v.as_str())
                .unwrap_or(ai_id);
            let resolved = rt
                .engine
                .get_ai_character_name(ai_id, user_id, default_name);
            Ok(json!({
                "success": true,
                "ai_id": ai_id,
                "human_user_id": user_id,
                "nickname": resolved,
                "name": resolved,
            }))
        }

        "genui_predownload" => {
            let mut ids: Vec<String> = params
                .get("component_ids")
                .or_else(|| params.get("widget_ids"))
                .or_else(|| params.get("bundle_ids"))
                .or_else(|| params.get("queries"))
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                        .filter(|s| !s.is_empty())
                        .collect()
                })
                .unwrap_or_default();
            if let Some(single) = params
                .get("bundle_id")
                .or_else(|| params.get("widget_id"))
                .or_else(|| params.get("query"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                if !ids.iter().any(|existing| existing == single) {
                    ids.push(single.to_string());
                }
            }
            let tag_opt = params
                .get("tag")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(str::to_string);
            if ids.is_empty() && tag_opt.is_none() {
                return Err(
                    "component_ids, widget_ids, bundle_id, widget_id, or tag required".to_string(),
                );
            }
            let mut normalized = json!({
                "component_ids": ids,
            });
            if let Some(first) = ids.first() {
                normalized["bundle_id"] = json!(first);
            }
            if let Some(ref tf) = tag_opt {
                normalized["tag"] = json!(tf);
            }
            let out_str = rt.engine.execute_inbound_mcp_tool(
                "genui_predownload",
                &normalized.to_string(),
                now_secs,
            );
            let mut parsed = serde_json::from_str::<Value>(&out_str).unwrap_or_else(|_| {
                json!({
                    "success": true,
                    "predownloaded_count": ids.len(),
                    "total_predownloaded": ids.len(),
                    "cached_ids": ids,
                    "cached_components": ids,
                })
            });
            if let Some(obj) = parsed.as_object_mut() {
                let total_cnt = obj
                    .get("total_cached")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(ids.len() as u64);
                obj.entry("success").or_insert(json!(true));
                obj.entry("predownloaded_count").or_insert(json!(ids.len()));
                obj.entry("total_predownloaded").or_insert(json!(total_cnt));
                obj.entry("cached_ids").or_insert_with(|| json!(ids));
                obj.entry("cached_components").or_insert_with(|| json!(ids));
                obj.entry("catalog_size")
                    .or_insert(json!(rt.engine.genui_engine.len()));
            }
            Ok(parsed)
        }

        "checkpoint_save" => match rt.write_wal_checkpoint() {
            Ok(seq) => Ok(json!({
                "success": true,
                "checkpoint_seq": seq,
                "saved_at_utc": now_secs as u64,
                "companions_saved": rt.engine.companions.len(),
            })),
            Err(e) => Err(e),
        },

        _ => {
            let out_str = rt
                .engine
                .execute_inbound_mcp_tool(tool, &params.to_string(), now_secs);
            Ok(serde_json::from_str(&out_str)
                .unwrap_or_else(|_| json!({ "error": format!("Unknown tool: {}", tool) })))
        }
    }
}

fn studio_state_json(studio: &ghostnshell_lab::CharacterStudioStateMachine) -> Value {
    let mut val = json!(studio);
    if let Some(obj) = val.as_object_mut() {
        let unlocked = (studio.stage as u8).clamp(1, 4);
        obj.insert("unlocked_step".to_string(), json!(unlocked));
    }
    val
}

impl HostRuntime {
    pub fn performance_mode_map(&self) -> Value {
        let lighting_on = self.is_global_lighting_enabled();
        let persisted_label = self
            .engine
            .settings_store
            .cascade
            .system
            .performance_mode
            .as_str();
        let mode_label = match self.engine.performance_mode {
            PerformanceMode::HighestPerformance => {
                if persisted_label.eq_ignore_ascii_case("Eco") {
                    "Eco"
                } else {
                    "HighestPerformance"
                }
            }
            PerformanceMode::HighestQuality => {
                if persisted_label.eq_ignore_ascii_case("Ultra") {
                    "Ultra"
                } else {
                    "HighestQuality"
                }
            }
            PerformanceMode::Balanced => "Balanced",
            PerformanceMode::Custom { .. } => {
                if persisted_label.eq_ignore_ascii_case("Eco") {
                    "Eco"
                } else if persisted_label.eq_ignore_ascii_case("Turbo") {
                    "Turbo"
                } else {
                    "Custom"
                }
            }
        };
        let mut obj = serde_json::Map::new();
        obj.insert("mode".to_string(), json!(mode_label));
        obj.insert(
            "target_fps".to_string(),
            json!(self.engine.performance_mode.target_fps()),
        );
        obj.insert(
            "physics_hz".to_string(),
            json!(self.engine.performance_mode.physics_hz()),
        );
        obj.insert(
            "max_tick_budget_ms".to_string(),
            json!(self.engine.performance_mode.max_tick_budget_ms()),
        );
        obj.insert("lighting_enabled".to_string(), json!(lighting_on));
        obj.insert(
            "max_concurrency".to_string(),
            json!(self.custom_perf.max_concurrency),
        );
        obj.insert(
            "hardware_boost".to_string(),
            json!(self.engine.settings_store.cascade.hardware_boost),
        );
        if let PerformanceMode::Custom {
            target_fps,
            physics_hz,
            max_tick_ms,
        } = self.engine.performance_mode
        {
            obj.insert(
                "Custom".to_string(),
                json!({
                    "target_fps": target_fps,
                    "physics_hz": physics_hz,
                    "max_tick_ms": max_tick_ms,
                }),
            );
        }
        Value::Object(obj)
    }

    pub(crate) fn handle_settings_lab_rpc(
        &mut self,
        id: &Value,
        method: &str,
        params: &Value,
        now_secs: f64,
    ) -> Option<Value> {
        let rt = self;
        let id = id.clone();
        let resp = match method {
            "theme.set" => {
                let next_theme = params
                    .get("theme")
                    .or_else(|| params.get("theme_id"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .unwrap_or("google_light")
                    .to_string();
                rt.engine.settings_store.update_cascade(|c| {
                    c.theme_id = next_theme.clone();
                });
                if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                    let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                }
                rt.save_persisted_state();
                rpc_ok(
                    id,
                    json!({
                        "ok": true,
                        "theme": next_theme,
                        "theme_id": next_theme,
                    }),
                )
            }

            // =====================================================================
            // View 5: Consolidated Auto-Saving Settings Cascade
            // =====================================================================
            "settings.get" => {
                let key = params
                    .get("key")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                if key.is_empty() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "key is required",
                    ));
                }

                let (val, tier) = match rt.engine.settings_store.cascade.resolve_with_tier(key) {
                    Some((v, t)) => (serde_json::Value::from(v), t),
                    None => (serde_json::Value::Null, "SystemDefault"),
                };

                rpc_ok(
                    id,
                    json!({
                        "key": key,
                        "value": val,
                        "tier": tier,
                    }),
                )
            }

            "settings.set" => {
                let key = params
                    .get("key")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                let tier = params
                    .get("tier")
                    .and_then(|v| v.as_str())
                    .unwrap_or("ephemeral");
                let value_raw = params
                    .get("value")
                    .cloned()
                    .unwrap_or(serde_json::Value::Null);

                if key.is_empty() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "key is required",
                    ));
                }

                let config_val = ghostnshell_persistence::ConfigValue::from(value_raw.clone());
                rt.engine.settings_store.update_cascade(|c| {
                    match tier.to_ascii_lowercase().as_str() {
                        "user" | "globaluser" | "global_user" => {
                            let _ = c.persist_user(key.to_string(), config_val);
                        }
                        "workspace" | "workspaceproject" | "workspace_project" => {
                            let _ = c.persist_workspace(key.to_string(), config_val);
                        }
                        _ => {
                            c.set_ephemeral(key.to_string(), config_val);
                        }
                    }
                });

                if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                    let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                }
                rt.save_persisted_state();

                rpc_ok(
                    id,
                    json!({
                        "ok": true,
                        "key": key,
                        "value": value_raw,
                        "tier": tier,
                    }),
                )
            }

            "settings.get_cascade" => {
                let main_id = rt.canonicalize_shell_id(
                    params
                        .get("main_shell_id")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.trim().is_empty())
                        .unwrap_or("antigravity"),
                );
                let other_id = rt.canonicalize_shell_id(
                    params
                        .get("companion_id")
                        .and_then(|v| v.as_str())
                        .filter(|s| !s.trim().is_empty())
                        .unwrap_or("aria"),
                );
                let main_resolved = rt.engine.resolve_companion_settings(&main_id, true);
                let other_resolved = rt.engine.resolve_companion_settings(&other_id, false);
                let cascade_json =
                    serialize_cascade_with_nested_display_modes(&rt.engine.settings_store.cascade);
                rpc_ok(
                    id,
                    json!({
                        "cascade": cascade_json,
                        "is_dirty": rt.engine.settings_store.is_dirty,
                        "debounce_ms": rt.engine.settings_store.debounce_duration.as_millis() as u64,
                        "resolved_preview": {
                            "main_shell": main_resolved,
                            "other_shell": other_resolved,
                        },
                        "performance_mode": rt.performance_mode_map(),
                        "theme": rt.engine.settings_store.cascade.theme_id,
                        "hover_modal_enabled": rt.engine.settings_store.cascade.hover_modal_enabled,
                        "do_not_disturb": rt.engine.settings_store.cascade.do_not_disturb,
                        "primary_size_scale": rt.engine.settings_store.cascade.primary_size_scale,
                        "secondary_size_scale": rt.engine.settings_store.cascade.secondary_size_scale,
                        "custom_perf": rt.custom_perf,
                        "gemma_status": rt.engine.get_gemma_status(),
                        "gemma_onboarding": rt.engine.local_gemma.get_onboarding_state(),
                    }),
                )
            }

            "settings.update_cascade" | "settings.update" => {
                let tier = params
                    .get("tier")
                    .and_then(|v| v.as_str())
                    .unwrap_or("main_shell");
                let raw_companion_id = params
                    .get("companion_id")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or("aria");
                let companion_id = rt.canonicalize_shell_id(raw_companion_id);

                let chat_ai_opt = params
                    .get("chat_ai")
                    .map(|v| parse_chat_ai_mode_with_params(v, params));
                let speech_opt = params
                    .get("speech_cadence")
                    .and_then(|v| v.as_str())
                    .map(parse_speech_cadence);
                let seed = params
                    .get("random_seed")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(42);
                let physical_opt = params
                    .get("physical_behavior")
                    .map(|v| parse_physical_behavior_value(v, seed));
                let display_mode_opt = params
                    .get("chat_display_mode")
                    .and_then(|v| v.as_str())
                    .map(parse_chat_display_mode);
                let model_override_opt: Option<Option<String>> =
                    params.get("model_override").map(|v| {
                        if v.is_null() {
                            None
                        } else {
                            v.as_str()
                                .map(str::trim)
                                .filter(|s| {
                                    !s.is_empty()
                                        && !s.eq_ignore_ascii_case("default")
                                        && !s.eq_ignore_ascii_case("inherit")
                                })
                                .map(String::from)
                        }
                    });
                let user_display_name_opt = params
                    .get("user_display_name")
                    .and_then(|v| v.as_str())
                    .map(|s| {
                        let trimmed = s.trim();
                        if trimmed.is_empty() {
                            "Explorer".to_string()
                        } else {
                            trimmed.to_string()
                        }
                    });

                let is_system = tier == "system";
                let is_other_blanket = tier == "other_shells";
                let is_other_specific = tier == "other_shell";
                let is_main = !is_system && !is_other_blanket && !is_other_specific;
                let has_profile_fields =
                    chat_ai_opt.is_some() || speech_opt.is_some() || physical_opt.is_some();

                let primary_scale_opt = params
                    .get("primary_size_scale")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.01, 2.50));
                let secondary_scale_opt = params
                    .get("secondary_size_scale")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.01, 2.50));
                let tier_scale_opt = params
                    .get("size_scale")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.01, 2.50));
                let scalar_shell_size_opt = params
                    .get("shell_size_scale")
                    .and_then(|v| v.as_f64())
                    .map(|v| {
                        let sid = params
                            .get("shell_id")
                            .and_then(|s| s.as_str())
                            .filter(|s| !s.trim().is_empty())
                            .unwrap_or(&companion_id);
                        (rt.canonicalize_shell_id(sid), (v as f32).clamp(0.01, 2.50))
                    });
                let reset_shell_size_opt = params
                    .get("reset_shell_size")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|s| rt.canonicalize_shell_id(s))
                    .or_else(|| {
                        if params
                            .get("reset_shell_size")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false)
                        {
                            let sid = params
                                .get("shell_id")
                                .and_then(|s| s.as_str())
                                .filter(|s| !s.trim().is_empty())
                                .unwrap_or(&companion_id);
                            Some(rt.canonicalize_shell_id(sid))
                        } else {
                            None
                        }
                    });
                let per_shell_scales_vec: Option<Vec<(String, Option<f32>)>> = params
                    .get("per_shell_size_scales")
                    .and_then(|v| v.as_object())
                    .map(|map_obj| {
                        map_obj
                            .iter()
                            .filter_map(|(k, v)| {
                                let norm = rt.canonicalize_shell_id(k);
                                if v.is_null() {
                                    Some((norm, None))
                                } else {
                                    v.as_f64()
                                        .map(|f| (norm, Some((f as f32).clamp(0.01, 2.50))))
                                }
                            })
                            .collect()
                    });
                let pace_opt = params
                    .get("pace_multiplier")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.25, 2.00));
                let gravity_opt = params
                    .get("gravity_scale")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.50, 3.00));
                let bounce_opt = params
                    .get("bounce_restitution")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.10, 0.95));
                let friction_opt = params
                    .get("floor_friction")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(0.70, 0.99));
                let auto_spawn_opt = params
                    .get("auto_item_spawn_enabled")
                    .and_then(|v| v.as_bool());
                let spawn_interval_opt = params
                    .get("item_spawn_interval_secs")
                    .and_then(|v| v.as_f64())
                    .map(|v| (v as f32).clamp(5.0, 60.0));
                let focus_priorities_opt = params
                    .get("user_focus_priorities")
                    .and_then(|v| v.as_str())
                    .map(|s| s.trim().to_string());
                let per_shell_lighting_vec: Option<Vec<(String, Option<bool>)>> = params
                    .get("per_shell_lighting_overrides")
                    .and_then(|v| v.as_object())
                    .map(|map_obj| {
                        map_obj
                            .iter()
                            .filter_map(|(k, v)| {
                                let norm = rt.canonicalize_shell_id(k);
                                if v.is_null() {
                                    Some((norm, None))
                                } else {
                                    v.as_bool().map(|b| (norm, Some(b)))
                                }
                            })
                            .collect()
                    });
                let single_lighting_opt = params
                    .get("shell_lighting_override")
                    .and_then(|v| v.as_object())
                    .and_then(|obj| {
                        let sid = obj.get("shell_id")?.as_str()?;
                        let enabled = obj.get("enabled")?.as_bool()?;
                        Some((rt.canonicalize_shell_id(sid), enabled))
                    })
                    .or_else(|| {
                        let enabled = params.get("shell_lighting_enabled")?.as_bool()?;
                        let sid = params
                            .get("shell_lighting_id")
                            .or_else(|| params.get("shell_id"))
                            .and_then(|v| v.as_str())
                            .filter(|s| !s.trim().is_empty())
                            .unwrap_or(&companion_id);
                        Some((rt.canonicalize_shell_id(sid), enabled))
                    });
                let reset_shell_lighting_opt = params
                    .get("reset_shell_lighting")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|s| rt.canonicalize_shell_id(s))
                    .or_else(|| {
                        if params
                            .get("reset_shell_lighting")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false)
                        {
                            let sid = params
                                .get("shell_lighting_id")
                                .or_else(|| params.get("shell_id"))
                                .and_then(|v| v.as_str())
                                .filter(|s| !s.trim().is_empty())
                                .unwrap_or(&companion_id);
                            Some(rt.canonicalize_shell_id(sid))
                        } else {
                            None
                        }
                    });
                let theme_id_opt = params
                    .get("theme_id")
                    .or_else(|| params.get("theme"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string);
                let hd2d_preset_opt = params
                    .get("hd2d_stage_preset")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(str::to_string);
                let vision_mode_opt = params
                    .get("vision_mode")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(|s| s.to_ascii_uppercase());
                let vision_hz_opt = params
                    .get("vision_hz")
                    .and_then(|v| v.as_u64())
                    .map(|hz| (hz as u32).clamp(1, 5));
                let sandbox_capture_opt = params
                    .get("local_sandbox_capture")
                    .and_then(|v| v.as_bool());
                let hw_boost_opt = params.get("hardware_boost").and_then(|v| v.as_bool());
                let hover_modal_opt = params.get("hover_modal_enabled").and_then(|v| v.as_bool());
                let dnd_opt = params.get("do_not_disturb").and_then(|v| v.as_bool());

                let scale_updated = primary_scale_opt.is_some()
                    || secondary_scale_opt.is_some()
                    || tier_scale_opt.is_some()
                    || scalar_shell_size_opt.is_some()
                    || reset_shell_size_opt.is_some()
                    || per_shell_scales_vec.is_some();

                rt.engine.settings_store.update_cascade(|c| {
                    if let Some(ref udn) = user_display_name_opt {
                        c.user_display_name = udn.clone();
                    }
                    if let Some(ps) = primary_scale_opt {
                        c.primary_size_scale = ps;
                    }
                    if let Some(ss) = secondary_scale_opt {
                        c.secondary_size_scale = ss;
                    }
                    if let Some(ts) = tier_scale_opt {
                        if is_other_specific {
                            c.per_shell_size_scales.insert(companion_id.clone(), ts);
                        } else if is_other_blanket {
                            c.secondary_size_scale = ts;
                        } else {
                            c.primary_size_scale = ts;
                        }
                    }
                    if let Some((ref sid, sc)) = scalar_shell_size_opt {
                        c.per_shell_size_scales.insert(sid.clone(), sc);
                    }
                    if let Some(ref sid) = reset_shell_size_opt {
                        c.per_shell_size_scales.remove(sid);
                    }
                    if let Some(ref entries) = per_shell_scales_vec {
                        for (norm, opt_sc) in entries {
                            match opt_sc {
                                Some(sc) => {
                                    c.per_shell_size_scales.insert(norm.clone(), *sc);
                                }
                                None => {
                                    c.per_shell_size_scales.remove(norm);
                                }
                            }
                        }
                    }
                    if let Some(p) = pace_opt {
                        c.pace_multiplier = p;
                    }
                    if let Some(g) = gravity_opt {
                        c.gravity_scale = g;
                    }
                    if let Some(b) = bounce_opt {
                        c.bounce_restitution = b;
                    }
                    if let Some(fr) = friction_opt {
                        c.floor_friction = fr;
                    }
                    if let Some(en) = auto_spawn_opt {
                        c.auto_item_spawn_enabled = en;
                    }
                    if let Some(iv) = spawn_interval_opt {
                        c.item_spawn_interval_secs = iv;
                    }
                    if let Some(ref fp) = focus_priorities_opt {
                        c.user_focus_priorities = fp.clone();
                    }
                    if let Some(ref entries) = per_shell_lighting_vec {
                        for (norm, opt_b) in entries {
                            match opt_b {
                                Some(b) => {
                                    c.per_shell_lighting_overrides.insert(norm.clone(), *b);
                                }
                                None => {
                                    c.per_shell_lighting_overrides.remove(norm);
                                }
                            }
                        }
                    }
                    if let Some((ref sid, en)) = single_lighting_opt {
                        c.per_shell_lighting_overrides.insert(sid.clone(), en);
                    }
                    if let Some(ref sid) = reset_shell_lighting_opt {
                        c.per_shell_lighting_overrides.remove(sid);
                    }
                    if let Some(ref tid) = theme_id_opt {
                        c.theme_id = tid.clone();
                    }
                    if let Some(ref hp) = hd2d_preset_opt {
                        c.hd2d_stage_preset = hp.clone();
                    }
                    if let Some(ref vm) = vision_mode_opt {
                        c.vision_mode = vm.clone();
                    }
                    if let Some(vhz) = vision_hz_opt {
                        c.vision_hz = vhz;
                    }
                    if let Some(sc) = sandbox_capture_opt {
                        c.local_sandbox_capture = sc;
                    }
                    if let Some(hb) = hw_boost_opt {
                        c.hardware_boost = hb;
                    }
                    if let Some(hm) = hover_modal_opt {
                        c.hover_modal_enabled = hm;
                    }
                    if let Some(dnd) = dnd_opt {
                        c.do_not_disturb = dnd;
                    }

                    if is_system {
                        if let Some(ref ca) = chat_ai_opt {
                            match ca {
                                ChatAiMode::Default => {
                                    c.system.default_chat_ai = ChatAiMode::Static;
                                    c.system_chat_ai_explicit = false;
                                }
                                explicit => {
                                    c.system.default_chat_ai = explicit.clone();
                                    c.system_chat_ai_explicit = true;
                                }
                            }
                        }
                        if let Some(sp) = speech_opt {
                            c.system.default_speech_cadence = match sp {
                                SpeechCadence::Default => SpeechCadence::Chill,
                                explicit => explicit,
                            };
                        }
                        if let Some(ref pb) = physical_opt {
                            c.system.default_physical_behavior = match pb {
                                PhysicalBehavior::Default => PhysicalBehavior::Balanced,
                                explicit => explicit.clone(),
                            };
                        }
                        if let Some(dm) = display_mode_opt {
                            c.set_chat_display_mode(None, false, dm);
                        }
                        if let Some(ref mo) = model_override_opt {
                            c.set_model_override("system", None, mo.as_deref());
                        }
                    } else if is_other_blanket {
                        if has_profile_fields {
                            let prev = c.other_shells_default.clone();
                            let profile = ShellSettingsProfile {
                                chat_ai: chat_ai_opt.unwrap_or(prev.chat_ai),
                                speech_cadence: speech_opt.unwrap_or(prev.speech_cadence),
                                physical_behavior: physical_opt.unwrap_or(prev.physical_behavior),
                            };
                            c.set_other_shells_default_settings(profile);
                        }
                        if let Some(dm) = display_mode_opt {
                            c.other_shells_default_chat_display_mode = dm;
                        }
                        if let Some(ref mo) = model_override_opt {
                            c.set_model_override("other_shells", None, mo.as_deref());
                        }
                    } else if is_other_specific {
                        if has_profile_fields {
                            let prev = c
                                .other_shells
                                .get(raw_companion_id)
                                .or_else(|| c.other_shells.get(&companion_id))
                                .cloned()
                                .unwrap_or_default();
                            let profile = ShellSettingsProfile {
                                chat_ai: chat_ai_opt.unwrap_or(prev.chat_ai),
                                speech_cadence: speech_opt.unwrap_or(prev.speech_cadence),
                                physical_behavior: physical_opt.unwrap_or(prev.physical_behavior),
                            };
                            c.set_other_shell_settings(companion_id.clone(), profile);
                        }
                        if let Some(dm) = display_mode_opt {
                            c.set_chat_display_mode(Some(&companion_id), false, dm);
                        }
                        if let Some(ref mo) = model_override_opt {
                            c.set_model_override("other_shell", Some(&companion_id), mo.as_deref());
                        }
                    } else {
                        if has_profile_fields {
                            let prev = c.main_shell.clone();
                            let profile = ShellSettingsProfile {
                                chat_ai: chat_ai_opt.unwrap_or(prev.chat_ai),
                                speech_cadence: speech_opt.unwrap_or(prev.speech_cadence),
                                physical_behavior: physical_opt.unwrap_or(prev.physical_behavior),
                            };
                            c.set_main_shell_settings(profile);
                        }
                        if let Some(dm) = display_mode_opt {
                            c.set_chat_display_mode(Some(&companion_id), true, dm);
                        }
                        if let Some(ref mo) = model_override_opt {
                            c.set_model_override("main_shell", Some(&companion_id), mo.as_deref());
                        }
                    }
                });

                if scale_updated {
                    let clear_primary = primary_scale_opt.is_some()
                        || (tier_scale_opt.is_some() && !is_other_specific && !is_other_blanket);
                    let clear_secondary = secondary_scale_opt.is_some()
                        || (tier_scale_opt.is_some() && is_other_blanket);
                    let mut touched_shells: std::collections::HashSet<String> =
                        std::collections::HashSet::new();
                    if tier_scale_opt.is_some() && is_other_specific {
                        touched_shells.insert(companion_id.clone());
                    }
                    if let Some((ref sid, _)) = scalar_shell_size_opt {
                        touched_shells.insert(sid.clone());
                    }
                    if let Some(ref sid) = reset_shell_size_opt {
                        touched_shells.insert(sid.clone());
                    }
                    if let Some(ref entries) = per_shell_scales_vec {
                        for (norm, _) in entries {
                            touched_shells.insert(norm.clone());
                        }
                    }
                    let ids_to_clear: Vec<u32> = rt
                        .engine
                        .companions
                        .iter()
                        .enumerate()
                        .filter_map(|(idx, c)| {
                            let cid = c.companion_id;
                            let sid_norm = rt
                                .companion_shells
                                .get(&cid)
                                .map(|s| rt.canonicalize_shell_id(s))
                                .unwrap_or_default();
                            if (idx == 0 && clear_primary)
                                || (idx > 0 && clear_secondary)
                                || touched_shells.contains(&sid_norm)
                            {
                                Some(cid)
                            } else {
                                None
                            }
                        })
                        .collect();
                    for cid in ids_to_clear {
                        rt.engine.companion_scales.remove(&cid);
                    }
                }

                if dnd_opt == Some(true) {
                    rt.companion_speeches.clear();
                    rt.engine.active_speeches.clear();
                    for sm in rt.engine.ui_state_machines.values_mut() {
                        sm.pending_unread_messages.clear();
                        sm.bubble.unread_message_count = 0;
                        sm.bubble.message_modal_open = false;
                        sm.bubble.k = 0;
                        sm.bubble.snooze_until = 0.0;
                        sm.bubble.ambient_needs_anchor = false;
                    }
                }

                if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                    let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                }
                rt.engine.refresh_companion_behaviors();
                let hidden_cids: Vec<u32> = rt
                    .engine
                    .companions
                    .iter()
                    .map(|c| c.companion_id)
                    .filter(|&cid| {
                        let chat_open = rt
                            .engine
                            .ui_state_machines
                            .get(&cid)
                            .map(|sm| sm.bubble.chat_dialog_open)
                            .unwrap_or(false);
                        !chat_open && rt.engine.is_chat_bubble_hidden_for_companion(cid)
                    })
                    .collect();
                for cid in hidden_cids {
                    rt.companion_speeches.remove(&cid);
                    rt.engine.active_speeches.remove(&cid);
                }
                rt.save_persisted_state();

                let effective = rt.engine.resolve_companion_settings(&companion_id, is_main);
                let cascade_json =
                    serialize_cascade_with_nested_display_modes(&rt.engine.settings_store.cascade);
                rpc_ok(
                    id,
                    json!({
                        "auto_saved": true,
                        "effective": effective,
                        "hover_modal_enabled": rt.engine.settings_store.cascade.hover_modal_enabled,
                        "do_not_disturb": rt.engine.settings_store.cascade.do_not_disturb,
                        "cascade": cascade_json,
                    }),
                )
            }

            // =====================================================================
            // View 6: Lab, Progressive-Reveal Character Studio, GenUI & MCP Bridge
            // =====================================================================
            "lab.get_telemetry" => {
                let hud = rt.engine.get_telemetry_hud_snapshot();
                let bb_enabled = hud.bounding_boxes.any_enabled();
                let errors = rt.engine.telemetry_lab.errors.get_recent(25);
                let companion_cnt = rt.engine.companions.len() as f32;
                let est_gpu_pct = ((companion_cnt * 0.45)
                    + if rt.is_global_lighting_enabled() {
                        1.2
                    } else {
                        0.2
                    })
                .min(100.0);
                let gpu_pct_rounded = (est_gpu_pct * 100.0).round() / 100.0;
                let mut hud_val = json!(hud);
                if let Some(obj) = hud_val.as_object_mut() {
                    obj.insert("bounding_boxes_enabled".to_string(), json!(bb_enabled));
                    obj.insert(
                        "estimated_cpu_percent".to_string(),
                        json!(hud.resources.estimated_cpu_pct),
                    );
                    obj.insert("cpu_pct".to_string(), json!(hud.resources.cpu_usage_pct));
                    obj.insert("estimated_gpu_percent".to_string(), json!(gpu_pct_rounded));
                    obj.insert("ram_rss_mb".to_string(), json!(hud.resources.ram_usage_mb));
                    obj.insert("ram_mb".to_string(), json!(hud.resources.ram_usage_mb));
                    obj.insert(
                        "estimated_vram_mb".to_string(),
                        json!(hud.resources.gpu_memory_mb),
                    );
                    obj.insert("vram_mb".to_string(), json!(hud.resources.gpu_memory_mb));
                    obj.insert("frame_tick_ms".to_string(), json!(hud.timing.frame_time_ms));
                    obj.insert("last_tick_ms".to_string(), json!(hud.timing.frame_time_ms));
                }
                rpc_ok(
                    id,
                    json!({
                        "hud": hud_val,
                        "bounding_boxes_enabled": bb_enabled,
                        "estimated_gpu_percent": gpu_pct_rounded,
                        "estimated_vram_mb": hud.resources.gpu_memory_mb,
                        "cpu_percent": hud.resources.cpu_usage_pct,
                        "ram_mb": hud.resources.ram_usage_mb,
                        "vram_mb": hud.resources.gpu_memory_mb,
                        "frame_tick_ms": hud.timing.frame_time_ms,
                        "recent_errors": errors,
                    }),
                )
            }

            "lab.toggle_bounding_boxes" => {
                let enabled = if let Some(en) = params.get("enabled").and_then(|v| v.as_bool()) {
                    *rt.engine.telemetry_lab.bounding_boxes.write() = if en {
                        BoundingBoxToggles::all_enabled()
                    } else {
                        BoundingBoxToggles::default()
                    };
                    en
                } else {
                    rt.engine.toggle_telemetry_bounding_boxes()
                };
                let bb = *rt.engine.telemetry_lab.bounding_boxes.read();
                rpc_ok(
                    id,
                    json!({
                        "enabled": enabled,
                        "bounding_boxes": bb,
                        "bounding_boxes_enabled": bb.any_enabled(),
                    }),
                )
            }

            "lab.log_error" => {
                let subsystem = params
                    .get("subsystem")
                    .and_then(|v| v.as_str())
                    .unwrap_or("ghostnshell-desktop");
                let code = params.get("code").and_then(|v| v.as_i64()).unwrap_or(1001) as i32;
                let message = params
                    .get("message")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Diagnostic warning");
                let sev = match params
                    .get("severity")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Warning")
                {
                    "Trace" => ErrorSeverity::Trace,
                    "Debug" => ErrorSeverity::Debug,
                    "Info" => ErrorSeverity::Info,
                    "Error" => ErrorSeverity::Error,
                    "Critical" => ErrorSeverity::Critical,
                    _ => ErrorSeverity::Warning,
                };
                rt.engine.log_telemetry_error(subsystem, code, message, sev);
                let errors = rt.engine.telemetry_lab.errors.get_recent(25);
                rpc_ok(id, json!({ "logged": true, "recent_errors": errors }))
            }

            "studio.get_state" => rpc_ok(id, studio_state_json(&rt.engine.character_studio)),

            "studio.reset" => {
                rt.engine.character_studio = ghostnshell_lab::CharacterStudioStateMachine::new();
                rpc_ok(id, studio_state_json(&rt.engine.character_studio))
            }

            "studio.step1" => {
                let name = params.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let desc = params
                    .get("description")
                    .and_then(|v| v.as_str())
                    .unwrap_or("");
                let bio = params.get("bio").and_then(|v| v.as_str()).unwrap_or("");
                let cadence = params
                    .get("speech_cadence")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Chill");
                let traits: Vec<String> = params
                    .get("personality_traits")
                    .and_then(|v| v.as_array())
                    .map(|a| {
                        a.iter()
                            .filter_map(|x| x.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_default();

                match rt
                    .engine
                    .character_studio
                    .execute_step1(name, desc, traits, bio, cadence)
                {
                    Ok(_) => rpc_ok(id, studio_state_json(&rt.engine.character_studio)),
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "studio.step2" => {
                let images: Vec<String> = params
                    .get("image_filenames")
                    .and_then(|v| v.as_array())
                    .map(|a| {
                        a.iter()
                            .filter_map(|x| x.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_default();
                let anchor_y = params
                    .get("anchor_y")
                    .and_then(|v| v.as_f64())
                    .map(|f| f as f32);
                match rt.engine.character_studio.execute_step2(images, anchor_y) {
                    Ok(_) => rpc_ok(id, studio_state_json(&rt.engine.character_studio)),
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "studio.step3" => {
                let pipe_str = params
                    .get("pipeline")
                    .and_then(|v| v.as_str())
                    .unwrap_or("STRIP_1XN");
                let Some(pipe) = AnimationPipeline::parse(pipe_str) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Unsupported pipeline '{}'", pipe_str),
                    ));
                };
                match rt.engine.character_studio.execute_step3(pipe) {
                    Ok(_) => rpc_ok(id, studio_state_json(&rt.engine.character_studio)),
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "studio.step4" => {
                let recipe_ids: Vec<String> = params
                    .get("recipe_ids")
                    .and_then(|v| v.as_array())
                    .map(|a| {
                        a.iter()
                            .filter_map(|x| x.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_else(|| vec!["eat_popcorn".to_string()]);
                let recipes: Vec<StudioActionRecipe> = recipe_ids
                    .into_iter()
                    .map(|rid| StudioActionRecipe::new(rid.clone(), rid, "generic_prop", 12, 0))
                    .collect();
                match rt.engine.character_studio.execute_step4(recipes) {
                    Ok(created_ref) => {
                        let created = created_ref.clone();
                        if let Some(playable) =
                            rt.engine.character_studio.to_playable_shell_manifest()
                        {
                            materialize_default_custom_shell_sprites(
                                rt,
                                &playable.id,
                                &playable.theme.accent_color,
                                None,
                            );
                            rt.custom_shells
                                .insert(playable.id.clone(), playable.clone());
                            rt.engine.catalog.register_custom(playable);
                            rt.engine.populate_builtin_character_defaults();
                        }
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "manifest": created,
                                "studio": studio_state_json(&rt.engine.character_studio),
                            }),
                        )
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "lab.studio.compile" | "studio.compile" => {
                // Optional inline Step 1-3 setup when called as a one-shot compile RPC
                if let Some(name) = params.get("name").and_then(|v| v.as_str()) {
                    let desc = params
                        .get("description")
                        .and_then(|v| v.as_str())
                        .unwrap_or("Custom Studio companion");
                    let bio = params.get("bio").and_then(|v| v.as_str()).unwrap_or(desc);
                    let cadence = params
                        .get("speech_cadence")
                        .and_then(|v| v.as_str())
                        .unwrap_or("Chill");
                    let traits: Vec<String> = params
                        .get("personality_traits")
                        .and_then(|v| v.as_array())
                        .map(|a| {
                            a.iter()
                                .filter_map(|x| x.as_str().map(String::from))
                                .collect()
                        })
                        .unwrap_or_else(|| vec!["Creative".to_string()]);
                    rt.engine.character_studio =
                        ghostnshell_lab::CharacterStudioStateMachine::new();
                    if let Err(e) = rt
                        .engine
                        .character_studio
                        .execute_step1(name, desc, traits, bio, cadence)
                    {
                        return Some(rpc_typed_err(id, RpcErrorCode::InvalidParams, e));
                    }
                }

                let mut ref_blobs: Vec<(String, Vec<u8>)> = Vec::new();
                if let Some(arr) = params.get("reference_images").and_then(|v| v.as_array()) {
                    for (idx, item) in arr.iter().enumerate() {
                        let fname = item
                            .get("filename")
                            .and_then(|v| v.as_str())
                            .map(String::from)
                            .unwrap_or_else(|| format!("ref_{}.png", idx));
                        if let Some(b64) = item.get("bytes_base64").and_then(|v| v.as_str()) {
                            let Some(bytes) = decode_base64_clean(b64) else {
                                return Some(rpc_typed_err(
                                    id,
                                    RpcErrorCode::InvalidParams,
                                    format!("Invalid base64 in '{}'", fname),
                                ));
                            };
                            ref_blobs.push((fname, bytes));
                        } else if let Some(hex_s) = item.get("bytes_hex").and_then(|v| v.as_str()) {
                            let Some(bytes) = decode_hex_clean(hex_s) else {
                                return Some(rpc_typed_err(
                                    id,
                                    RpcErrorCode::InvalidParams,
                                    format!("Invalid hex in '{}'", fname),
                                ));
                            };
                            ref_blobs.push((fname, bytes));
                        } else if let Some(fpath) = item.get("file_path").and_then(|v| v.as_str()) {
                            let Ok(bytes) = fs::read(fpath) else {
                                return Some(rpc_typed_err(
                                    id,
                                    RpcErrorCode::InvalidParams,
                                    format!("Failed to read reference image '{}'", fpath),
                                ));
                            };
                            ref_blobs.push((fname, bytes));
                        }
                    }
                }

                // If caller ran wizard Step 2 with filenames only, load existing file or synthesize valid RGBA PNG frames
                if ref_blobs.is_empty() {
                    let existing_names: Vec<String> = rt
                        .engine
                        .character_studio
                        .step2
                        .as_ref()
                        .map(|s| {
                            s.reference_images
                                .iter()
                                .map(|img| img.name.clone())
                                .collect()
                        })
                        .filter(|v: &Vec<String>| !v.is_empty())
                        .unwrap_or_else(|| vec!["studio_idle.png".to_string()]);
                    for fname in existing_names {
                        if let Ok(bytes) = fs::read(&fname) {
                            ref_blobs.push((fname, bytes));
                            continue;
                        }
                        let mut rgba = vec![0u8; 64 * 64 * 4];
                        for y in 16..56 {
                            for x in 20..44 {
                                let off = (y * 64 + x) * 4;
                                rgba[off] = 129;
                                rgba[off + 1] = 140;
                                rgba[off + 2] = 248;
                                rgba[off + 3] = 255;
                            }
                        }
                        let png = PipelineSdk::encode_rgba_png(&rgba, 64, 64);
                        ref_blobs.push((fname, png));
                    }
                }

                if rt.engine.character_studio.step2.is_none() {
                    let anchor_y = params
                        .get("anchor_y")
                        .and_then(|v| v.as_f64())
                        .map(|f| f as f32);
                    if let Err(e) = rt
                        .engine
                        .character_studio
                        .execute_step2_with_bytes(ref_blobs.clone(), anchor_y)
                    {
                        return Some(rpc_typed_err(id, RpcErrorCode::InvalidParams, e));
                    }
                }
                if rt.engine.character_studio.step3.is_none() {
                    let pipe_str = params
                        .get("pipeline")
                        .and_then(|v| v.as_str())
                        .unwrap_or("STRIP_1XN");
                    let Some(pipe) = AnimationPipeline::parse(pipe_str) else {
                        return Some(rpc_typed_err(
                            id,
                            RpcErrorCode::InvalidParams,
                            format!("Unsupported pipeline '{}'", pipe_str),
                        ));
                    };
                    if let Err(e) = rt.engine.character_studio.execute_step3(pipe) {
                        return Some(rpc_typed_err(id, RpcErrorCode::InvalidParams, e));
                    }
                }

                let recipe_ids: Vec<String> = params
                    .get("recipe_ids")
                    .and_then(|v| v.as_array())
                    .map(|a| {
                        a.iter()
                            .filter_map(|x| x.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_else(|| vec!["eat_popcorn".to_string()]);
                let recipes: Vec<StudioActionRecipe> = recipe_ids
                    .into_iter()
                    .map(|rid| StudioActionRecipe::new(rid.clone(), rid, "generic_prop", 12, 0))
                    .collect();

                if rt.engine.character_studio.final_manifest.is_none() {
                    if let Err(e) = rt.engine.character_studio.execute_step4(recipes) {
                        return Some(rpc_typed_err(id, RpcErrorCode::InvalidParams, e));
                    }
                }

                let chroma_key = params
                    .get("chroma_key_rgb")
                    .and_then(|v| v.as_array())
                    .filter(|a| a.len() == 3)
                    .map(|a| {
                        (
                            a[0].as_u64().unwrap_or(255) as u8,
                            a[1].as_u64().unwrap_or(0) as u8,
                            a[2].as_u64().unwrap_or(255) as u8,
                        )
                    });

                let base_out_dir = rt
                    .data_dir
                    .clone()
                    .unwrap_or_else(|| std::env::temp_dir().join("ghostnshell_v2_studio"))
                    .join("studio_shells");
                let shell_id = rt
                    .engine
                    .character_studio
                    .final_manifest
                    .as_ref()
                    .map(|m| m.id.clone())
                    .unwrap_or_else(|| "custom_shell_shimeji".to_string());
                let out_dir = base_out_dir.join(&shell_id);

                match rt.engine.character_studio.compile_reference_sprites(
                    &ref_blobs,
                    chroma_key,
                    Some(&out_dir),
                ) {
                    Ok(compiled) => {
                        let Some(playable) =
                            rt.engine.character_studio.to_playable_shell_manifest()
                        else {
                            return Some(rpc_typed_err(
                                id,
                                RpcErrorCode::InternalError,
                                "Failed to assemble playable ShellManifest",
                            ));
                        };
                        let shell_id = playable.id.clone();
                        rt.custom_shells.insert(shell_id.clone(), playable.clone());
                        rt.engine.catalog.register_custom(playable.clone());
                        rt.scuffle_board.entry(shell_id.clone()).or_default();
                        rt.engine.populate_builtin_character_defaults();

                        let spawned_id = if params
                            .get("spawn")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false)
                        {
                            Some(rt.spawn_shell(&shell_id, None, None))
                        } else {
                            None
                        };
                        let compiled_sprites = read_studio_compiled_sprites_base64(rt, &shell_id);
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "shell_id": shell_id,
                                "frames_sliced": compiled.sliced_frame_count,
                                "manifest": playable,
                                "compiled": compiled,
                                "compiled_sprites": compiled_sprites,
                                "spawned_companion_id": spawned_id,
                                "catalog_count": rt.engine.catalog.len(),
                                "state": studio_state_json(&rt.engine.character_studio),
                            }),
                        )
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "mcp.client_call" => {
                let sub_method = params
                    .get("mcp_method")
                    .and_then(|v| v.as_str())
                    .unwrap_or("tasks.list_tasks");
                let sub_params = params
                    .get("mcp_params")
                    .cloned()
                    .unwrap_or_else(|| json!({}));
                let envelope = json!({
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": sub_method,
                    "params": sub_params,
                });
                let out_str = rt.engine.handle_mcp_client_request(&envelope.to_string());
                format_mcp_client_rpc_result(id, &out_str)
            }

            "mcp.configure_upstream" | "mcp.register_upstream" => {
                let Some(namespace) = params
                    .get("namespace")
                    .or_else(|| params.get("server"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "namespace required",
                    ));
                };
                let endpoint_url = params
                    .get("endpoint_url")
                    .or_else(|| params.get("url"))
                    .or_else(|| params.get("endpoint"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                let command = params
                    .get("command")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                let args: Vec<String> = params
                    .get("args")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|x| x.as_str().map(String::from))
                            .collect()
                    })
                    .unwrap_or_default();
                if let Some(ep) = endpoint_url {
                    rt.engine.mcp_client.register_http_upstream(namespace, ep);
                } else if let Some(cmd) = command {
                    rt.engine
                        .mcp_client
                        .register_stdio_upstream(namespace, cmd, args);
                } else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "Either endpoint_url (HTTP/SSE) or command (stdio) is required",
                    ));
                }
                rt.save_persisted_state();
                let upstreams = rt.engine.mcp_client.list_upstreams();
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "namespace": namespace.to_ascii_lowercase(),
                        "upstreams": upstreams,
                    }),
                )
            }

            "mcp.remove_upstream" => {
                let Some(namespace) = params
                    .get("namespace")
                    .or_else(|| params.get("server"))
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "namespace required",
                    ));
                };
                rt.engine.mcp_client.remove_upstream(namespace);
                rt.save_persisted_state();
                let upstreams = rt.engine.mcp_client.list_upstreams();
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "removed": (),
                        "upstreams": upstreams,
                    }),
                )
            }

            "mcp.get_upstreams" | "mcp.list_upstreams" => {
                let upstreams = rt.engine.mcp_client.list_upstreams();
                rpc_ok(
                    id,
                    json!({
                        "upstreams": upstreams,
                        "count": upstreams.len(),
                    }),
                )
            }

            "mcp.inbound_call" | "mcp.inbound_execute" => {
                let strict = method == "mcp.inbound_execute";
                let tool = params
                    .get("tool_name")
                    .or_else(|| params.get("tool"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("shell_get_state");
                let tool_params = params
                    .get("tool_params")
                    .or_else(|| params.get("params"))
                    .cloned()
                    .unwrap_or_else(|| json!({}));
                match execute_live_shell_tool(rt, tool, &tool_params, now_secs, strict) {
                    Ok(out_val) => rpc_ok(id, out_val),
                    Err(msg) if strict => rpc_typed_err(id, RpcErrorCode::InvalidParams, msg),
                    Err(msg) => rpc_ok(id, json!({ "success": false, "error": msg })),
                }
            }

            "shell_list" | "shell_get_state" | "shell_takeover" | "shell_release"
            | "shell_speak" | "shell_act" | "shell_move" | "shell_spawn" | "shell_despawn"
            | "shell_set_name" | "shell_get_name" | "checkpoint_save" | "checkpoint.save" => {
                let canonical_tool = match method {
                    "checkpoint.save" => "checkpoint_save",
                    other => other,
                };
                match execute_live_shell_tool(rt, canonical_tool, params, now_secs, true) {
                    Ok(out_val) => rpc_ok(id, out_val),
                    Err(msg) => rpc_typed_err(id, RpcErrorCode::InvalidParams, msg),
                }
            }

            "checkpoint.status" | "checkpoint.resume" | "checkpoint_status"
            | "checkpoint_resume" => {
                let active_shells: Vec<String> = rt.companion_shells.values().cloned().collect();
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "resumed": method.ends_with("resume"),
                        "checkpoint_seq": rt.checkpoint_seq,
                        "companion_count": rt.engine.companions.len(),
                        "active_tasks": active_shells,
                    }),
                )
            }

            _ => return None,
        };
        Some(resp)
    }
}
