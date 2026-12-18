//! Shared Native Host Runtime & JSON-RPC 2.0 Dispatcher (`host_runtime`).
//!
//! Powers both the standalone `host_bridge` binary (stdio / HTTP / `--hook`) and
//! in-process Android JNI (`Java_com_ghostnshell_NativeEngine_nativeExecuteRpc`),
//! decomposed into focused domain modules with strongly-typed JSON-RPC error envelopes.

mod action_motion;
pub mod assets;
mod body;
pub mod persistence;
pub mod rpc_ai_budget;
pub mod rpc_onboarding_catalog;
pub mod rpc_overlay_ui;
pub mod rpc_settings_lab;
pub mod rpc_swarm;
pub mod studio;
#[cfg(test)]
mod tests;

pub use assets::*;
pub use persistence::*;
pub use rpc_ai_budget::*;
pub use rpc_onboarding_catalog::*;
pub use rpc_settings_lab::*;

use std::collections::HashMap;
use std::fs;
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{Instant, SystemTime, UNIX_EPOCH};

use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use ghostnshell_catalog::ShellManifest;
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_lab::settings_cascade::{CharacterDefaultProfile, DebouncedSettingsStore};
use ghostnshell_persistence::wal::CheckpointWal;
use ghostnshell_swarm::CharacterSubsetEngine;

use crate::engine::SharedGhostEngine;

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct ScuffleStats {
    pub wins: u32,
    pub losses: u32,
    pub items_collected: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CustomPerfExtras {
    pub lighting_enabled: bool,
    pub max_concurrency: u32,
    #[serde(default)]
    pub preset_lighting_override: Option<bool>,
}

impl Default for CustomPerfExtras {
    fn default() -> Self {
        Self {
            lighting_enabled: true,
            max_concurrency: 4,
            preset_lighting_override: None,
        }
    }
}

pub struct HostRuntime {
    // The high-water mark survives unnumbered ticks. Only the latest frame is recoverable.
    last_step: Option<(u64, String)>,
    pub engine: SharedGhostEngine,
    pub data_dir: Option<PathBuf>,
    pub state_store_path: Option<PathBuf>,
    pub next_companion_id: u32,
    pub next_item_id: u32,
    pub companion_shells: HashMap<u32, String>,
    pub companion_speeches: HashMap<u32, String>,
    pub companion_actions: HashMap<u32, (String, f64)>,
    pub scuffle_board: HashMap<String, ScuffleStats>,
    pub custom_perf: CustomPerfExtras,
    pub agy_controller_enabled: bool,
    pub onboarding_completed: bool,
    pub selected_models: HashMap<String, String>,
    pub preferred_provider: Option<String>,
    pub ring_consumer_cursor: u64,
    pub last_pointer_sample: HashMap<u32, (f32, f32, Instant)>,
    pub conversation_turns: HashMap<u32, u32>,
    pub shell_overrides: HashMap<String, PersistedShellOverride>,
    pub custom_shells: HashMap<String, ShellManifest>,
    pub custom_character_defaults: HashMap<String, CharacterDefaultProfile>,
    pub chat_history: Vec<ChatHistoryEntry>,
    pub checkpoint_seq: u64,
}

/// Strongly-typed JSON-RPC 2.0 & GhostNShell CRUD error codes.
#[repr(i32)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum RpcErrorCode {
    ParseError = -32700,
    InvalidRequest = -32600,
    MethodNotFound = -32601,
    InvalidParams = -32602,
    InternalError = -32603,
    NotFound = -32004,
    Conflict = -32009,
    BudgetHardCapExceeded = -32020,
    StorageFallbackRecovered = -32030,
}

impl RpcErrorCode {
    #[inline]
    pub const fn code(self) -> i32 {
        self as i32
    }

    #[inline]
    pub const fn slug(self) -> &'static str {
        match self {
            Self::ParseError => "parse_error",
            Self::InvalidRequest => "invalid_request",
            Self::MethodNotFound => "method_not_found",
            Self::InvalidParams => "invalid_params",
            Self::InternalError => "internal_error",
            Self::NotFound => "not_found",
            Self::Conflict => "conflict",
            Self::BudgetHardCapExceeded => "budget_hard_cap_exceeded",
            Self::StorageFallbackRecovered => "storage_fallback_recovered",
        }
    }

    #[inline]
    pub const fn from_code(code: i32) -> Option<Self> {
        match code {
            -32700 => Some(Self::ParseError),
            -32600 => Some(Self::InvalidRequest),
            -32601 => Some(Self::MethodNotFound),
            -32602 => Some(Self::InvalidParams),
            -32603 => Some(Self::InternalError),
            -32004 => Some(Self::NotFound),
            -32009 => Some(Self::Conflict),
            -32020 => Some(Self::BudgetHardCapExceeded),
            -32030 => Some(Self::StorageFallbackRecovered),
            _ => None,
        }
    }
}

pub fn rpc_ok(id: Value, result: Value) -> Value {
    // Move the result into its envelope. json! would serialize the entire
    // already-built Value tree again, including every actor and neighbor.
    let mut reply = json!({"jsonrpc": "2.0", "id": id});
    reply["result"] = result;
    reply
}

pub fn rpc_typed_err(id: Value, code: RpcErrorCode, message: impl Into<String>) -> Value {
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": {
            "code": code.code(),
            "message": message.into(),
            "data": {
                "kind": code.slug(),
            }
        }
    })
}

pub fn rpc_err(id: Value, code: i32, message: impl Into<String>) -> Value {
    if let Some(typed) = RpcErrorCode::from_code(code) {
        return rpc_typed_err(id, typed, message);
    }
    json!({
        "jsonrpc": "2.0",
        "id": id,
        "error": {
            "code": code,
            "message": message.into()
        }
    })
}

pub(crate) fn sanitize_base64_payload(raw: &str, max_chars: usize) -> String {
    let trimmed = raw.trim();
    let body = if trimmed.len() >= 5 && trimmed[..5].eq_ignore_ascii_case("data:") {
        trimmed.split_once(',').map(|(_, b)| b).unwrap_or(trimmed)
    } else {
        trimmed
    };
    body.chars()
        .filter(|c| !c.is_ascii_whitespace())
        .take(max_chars)
        .collect()
}

pub(crate) fn decode_base64_clean(input: &str) -> Option<Vec<u8>> {
    let payload = input.split_once("base64,").map(|(_, b)| b).unwrap_or(input);
    let mut out = Vec::with_capacity(payload.len() * 3 / 4);
    let mut buf: u32 = 0;
    let mut bits: u8 = 0;
    for b in payload.bytes() {
        if b.is_ascii_whitespace() || b == b'=' {
            continue;
        }
        let val = match b {
            b'A'..=b'Z' => b - b'A',
            b'a'..=b'z' => b - b'a' + 26,
            b'0'..=b'9' => b - b'0' + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            _ => return None,
        };
        buf = (buf << 6) | (val as u32);
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push(((buf >> bits) & 0xFF) as u8);
        }
    }
    Some(out)
}

pub(crate) fn encode_base64_clean(bytes: &[u8]) -> String {
    const TABLE: &[u8; 64] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let mut out = String::with_capacity(bytes.len().div_ceil(3) * 4);
    for chunk in bytes.chunks(3) {
        let b0 = chunk[0] as u32;
        let b1 = if chunk.len() > 1 { chunk[1] as u32 } else { 0 };
        let b2 = if chunk.len() > 2 { chunk[2] as u32 } else { 0 };
        let n = (b0 << 16) | (b1 << 8) | b2;
        out.push(TABLE[((n >> 18) & 0x3F) as usize] as char);
        out.push(TABLE[((n >> 12) & 0x3F) as usize] as char);
        if chunk.len() > 1 {
            out.push(TABLE[((n >> 6) & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
        if chunk.len() > 2 {
            out.push(TABLE[(n & 0x3F) as usize] as char);
        } else {
            out.push('=');
        }
    }
    out
}

pub(crate) fn decode_hex_clean(input: &str) -> Option<Vec<u8>> {
    let clean: Vec<u8> = input.bytes().filter(|b| !b.is_ascii_whitespace()).collect();
    if !clean.len().is_multiple_of(2) {
        return None;
    }
    let mut out = Vec::with_capacity(clean.len() / 2);
    for pair in clean.as_chunks::<2>().0 {
        let hi = (pair[0] as char).to_digit(16)?;
        let lo = (pair[1] as char).to_digit(16)?;
        out.push(((hi << 4) | lo) as u8);
    }
    Some(out)
}

impl HostRuntime {
    pub fn new(width: u32, height: u32, spawn_default: bool) -> Self {
        let env_dir = std::env::var("GHOSTNSHELL_DATA_DIR")
            .ok()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty())
            .map(PathBuf::from);
        if let Some(dd) = env_dir {
            Self::with_data_dir(width, height, spawn_default, Some(dd), None)
        } else {
            Self::with_data_dir(width, height, spawn_default, None, None)
        }
    }

    pub fn default_persistent_data_dir() -> PathBuf {
        if let Ok(explicit) = std::env::var("GHOSTNSHELL_DATA_DIR") {
            let trimmed = explicit.trim();
            if !trimmed.is_empty() {
                return PathBuf::from(trimmed);
            }
        }
        #[cfg(target_os = "windows")]
        {
            if let Ok(appdata) = std::env::var("LOCALAPPDATA") {
                if !appdata.trim().is_empty() {
                    return PathBuf::from(appdata).join("GhostNShell2");
                }
            }
        }
        if let Ok(home) = std::env::var("HOME").or_else(|_| std::env::var("USERPROFILE")) {
            if !home.trim().is_empty() {
                return PathBuf::from(home).join(".ghostnshell2");
            }
        }
        std::env::temp_dir().join("ghostnshell_v2_data")
    }

    pub fn with_data_dir(
        width: u32,
        height: u32,
        spawn_default: bool,
        data_dir: Option<PathBuf>,
        settings_override: Option<PathBuf>,
    ) -> Self {
        let mut engine = SharedGhostEngine::new(width, height);

        let data_dir = data_dir.or_else(|| {
            settings_override.as_ref().and_then(|p| {
                p.parent()
                    .filter(|d| !d.as_os_str().is_empty())
                    .map(|d| d.to_path_buf())
            })
        });

        let settings_path = settings_override
            .or_else(|| data_dir.as_ref().map(|d| d.join("settings_cascade.json")));

        if let Some(ref sp) = settings_path {
            if let Ok(loaded) = DebouncedSettingsStore::load_from_path(sp) {
                engine.settings_store = loaded;
                engine.populate_builtin_character_defaults();
            } else {
                engine.settings_store.storage_path = Some(sp.clone());
            }
        }

        let state_store_path = data_dir.as_ref().map(|d| d.join("state_store.json"));
        if let Some(ref dd) = data_dir {
            let _ = fs::create_dir_all(dd);
            let mut wal =
                CheckpointWal::new(dd.join("checkpoint.wal"), dd.join("checkpoint_state.json"));
            let _ = wal.rehydrate_from_wal();
            engine.checkpoint_wal = Some(wal);
            if let Some(free_bytes) = query_free_disk_bytes(dd) {
                engine.local_gemma.update_disk_space(free_bytes);
            }
        } else if let Some(free_bytes) = query_free_disk_bytes(&std::env::temp_dir()) {
            engine.local_gemma.update_disk_space(free_bytes);
        }

        let mut rt = Self {
            last_step: None,
            engine,
            data_dir,
            state_store_path,
            next_companion_id: 1,
            next_item_id: 1,
            companion_shells: HashMap::new(),
            companion_speeches: HashMap::new(),
            companion_actions: HashMap::new(),
            scuffle_board: HashMap::new(),
            custom_perf: CustomPerfExtras::default(),
            agy_controller_enabled: true,
            onboarding_completed: false,
            preferred_provider: None,
            selected_models: HashMap::from([
                ("gemini".to_string(), "gemini-2.5-flash".to_string()),
                ("claude".to_string(), "claude-3-5-sonnet".to_string()),
                ("openrouter".to_string(), "openrouter/auto".to_string()),
                ("chatgpt".to_string(), "gpt-4o-mini".to_string()),
            ]),
            ring_consumer_cursor: 0,
            last_pointer_sample: HashMap::new(),
            conversation_turns: HashMap::new(),
            shell_overrides: HashMap::new(),
            custom_shells: HashMap::new(),
            custom_character_defaults: HashMap::new(),
            chat_history: Vec::new(),
            checkpoint_seq: 0,
        };

        rt.load_persisted_state();

        if spawn_default {
            if width >= 480 && height >= 360 {
                let margin_x = 44.0_f32;
                rt.engine.bounds.min_x = margin_x;
                rt.engine.bounds.max_x = (width as f32 - margin_x).max(margin_x + 80.0);
                rt.engine.bounds.min_y = 88.0;
                rt.engine.bounds.max_y = height as f32;
            }
            if rt.engine.companions.is_empty() {
                let floor_y = height as f32;
                rt.spawn_shell("ghostshell", Some(360.0), Some(floor_y));
                rt.spawn_shell("antigravity", Some(680.0), Some(floor_y));
            }
        }

        rt
    }

    pub fn set_settings_path(&mut self, settings_path: PathBuf) {
        if let Ok(loaded) = DebouncedSettingsStore::load_from_path(&settings_path) {
            self.engine.settings_store = loaded;
            self.engine.populate_builtin_character_defaults();
        } else {
            self.engine.settings_store.storage_path = Some(settings_path.clone());
        }
        if self.data_dir.is_none() {
            if let Some(parent) = settings_path.parent() {
                let dd = parent.to_path_buf();
                let _ = fs::create_dir_all(&dd);
                self.state_store_path = Some(dd.join("state_store.json"));
                let mut wal =
                    CheckpointWal::new(dd.join("checkpoint.wal"), dd.join("checkpoint_state.json"));
                let _ = wal.rehydrate_from_wal();
                self.engine.checkpoint_wal = Some(wal);
                self.data_dir = Some(dd);
                self.load_persisted_state();
            }
        }
        self.engine.refresh_companion_behaviors();
    }

    pub fn now_secs() -> f64 {
        SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map(|d| d.as_secs_f64())
            .unwrap_or(0.0)
    }

    pub fn canonicalize_shell_id(&self, raw: &str) -> String {
        let trimmed = raw.trim();
        if let Ok(cid) = trimmed.parse::<u32>() {
            if let Some(sid) = self.companion_shells.get(&cid) {
                return sid.clone();
            }
        }
        if let Some(meta) = self
            .engine
            .get_shell(trimmed)
            .or_else(|| self.engine.get_shell(&trimmed.to_ascii_lowercase()))
        {
            return meta.id.clone();
        }
        ghostnshell_lab::settings_cascade::SettingsCascade::normalize_companion_id(trimmed)
    }

    pub fn is_global_lighting_enabled(&self) -> bool {
        match self.engine.performance_mode {
            PerformanceMode::Custom { .. } => self.custom_perf.lighting_enabled,
            PerformanceMode::HighestPerformance => {
                self.custom_perf.preset_lighting_override.unwrap_or(false)
            }
            PerformanceMode::Balanced | PerformanceMode::HighestQuality => {
                self.custom_perf.preset_lighting_override.unwrap_or(true)
            }
        }
    }

    pub fn spawn_shell(&mut self, shell_id: &str, x: Option<f32>, y: Option<f32>) -> u32 {
        let canonical = self.canonicalize_shell_id(shell_id);
        let id = self.next_companion_id;
        self.next_companion_id += 1;
        let px = x.unwrap_or(
            240.0 + ((id as f32 * 96.0) % (self.engine.width as f32 - 280.0).max(160.0)),
        );
        let py = y.unwrap_or((self.engine.height as f32 - 80.0).max(100.0));
        self.engine
            .spawn_companion_with_shell(id, &canonical, px, py);
        self.companion_shells.insert(id, canonical.clone());
        self.scuffle_board.entry(canonical).or_default();
        id
    }

    pub fn find_or_spawn_shell(&mut self, shell_id: &str, default_x: f32) -> u32 {
        let canonical = self.canonicalize_shell_id(shell_id);
        if let Some((&id, _)) = self
            .companion_shells
            .iter()
            .find(|(_, s)| s.eq_ignore_ascii_case(&canonical) || s.eq_ignore_ascii_case(shell_id))
        {
            return id;
        }
        let family_id = CharacterSubsetEngine::canonical_character_id(&canonical);
        if family_id.eq_ignore_ascii_case(&canonical) {
            if let Some((&id, _)) = self
                .companion_shells
                .iter()
                .find(|(_, s)| CharacterSubsetEngine::canonical_character_id(s) == family_id)
            {
                return id;
            }
        }
        let ground_y = (self.engine.height as f32 - 64.0).max(120.0);
        self.spawn_shell(&canonical, Some(default_x), Some(ground_y))
    }

    pub fn resolve_companion_target(&self, query: &str) -> Option<(u32, String)> {
        if let Ok(cid) = query.parse::<u32>() {
            if let Some(shell_id) = self.companion_shells.get(&cid) {
                return Some((cid, shell_id.clone()));
            }
            if self.engine.companions.iter().any(|c| c.companion_id == cid) {
                return Some((cid, format!("shell_{}", cid)));
            }
        }
        let canonical = self.canonicalize_shell_id(query);
        if let Some((&cid, s)) = self
            .companion_shells
            .iter()
            .find(|(_, s)| s.eq_ignore_ascii_case(&canonical) || s.eq_ignore_ascii_case(query))
        {
            return Some((cid, s.clone()));
        }
        let family_id = CharacterSubsetEngine::canonical_character_id(&canonical);
        if family_id.eq_ignore_ascii_case(&canonical) {
            if let Some((&cid, s)) = self
                .companion_shells
                .iter()
                .find(|(_, s)| CharacterSubsetEngine::canonical_character_id(s) == family_id)
            {
                return Some((cid, s.clone()));
            }
        }
        None
    }
}

// Parse once. Pure decisions never acquire the simulation lock or initialize a
// world, so an overlay can ask for a plan while the host is waiting on I/O.
pub(crate) fn route(
    request: Value,
    stateful: impl FnOnce(Value, &str, &Value) -> String,
) -> Option<String> {
    let Some(obj) = request.as_object() else {
        return Some(
            rpc_typed_err(Value::Null, RpcErrorCode::InvalidRequest, "Invalid Request").to_string(),
        );
    };
    let id = request["id"].clone();
    let Some(method) = request["method"].as_str() else {
        return Some(
            rpc_typed_err(
                id,
                RpcErrorCode::InvalidRequest,
                "Invalid Request: missing method",
            )
            .to_string(),
        );
    };
    if !obj.contains_key("id") && method.starts_with("notifications/") {
        return None;
    }
    let empty = json!({});
    let params = obj.get("params").unwrap_or(&empty);
    let response = match method {
        "runtime.info" => body::info(id),
        "runtime.provider.live" => {
            rpc_ok(id, json!(ghostnshell_ai::companion::live_provider(params)))
        }
        "runtime.provider.offline" => rpc_ok(id, ghostnshell_ai::dialogue::reply(params)),
        "runtime.provider.prepare" => rpc_ok(id, ghostnshell_ai::companion::prepare(params)),
        "runtime.provider.decode" => rpc_ok(
            id,
            ghostnshell_ai::companion::decode(params).unwrap_or(Value::Null),
        ),
        "runtime.group" => rpc_ok(id, ghostnshell_core::group::plan(params)),
        "runtime.plan" => body::decide(id, params),
        _ => return Some(stateful(id, method, params)),
    };
    Some(response.to_string())
}

pub(crate) fn parse(raw: &str) -> Result<Value, String> {
    serde_json::from_str(raw).map_err(|_| {
        rpc_typed_err(Value::Null, RpcErrorCode::ParseError, "Parse error").to_string()
    })
}

pub fn dispatch_rpc(raw: &str, runtime: &Arc<Mutex<HostRuntime>>) -> Option<String> {
    match parse(raw) {
        Ok(request) => dispatch_request(request, || runtime),
        Err(reply) => Some(reply),
    }
}

pub fn dispatch_request<'a>(
    request: Value,
    world: impl FnOnce() -> &'a Arc<Mutex<HostRuntime>>,
) -> Option<String> {
    route(request, |id, method, params| {
        let runtime = world();
        // Release the global HostRuntime lock across slow network, streaming, inference, and MCP I/O
        // so 60-120 FPS physics (`engine.tick`, `engine.get_snapshots`, JNI `nativeTick`) never stalls!
        match method {
            "talk_bar.send" | "ai.chat" | "ai.vision_ooda" => {
                dispatch_chat_or_vision_unlocked(id, method, params, runtime)
            }
            "ai.body_observation" => rpc_ai_budget::body_observation(id, params, runtime),
            "budget.execute_query" => dispatch_budget_query_unlocked(id, params, runtime),
            "budget.query_provider_usage" | "ai.sync_provider_usage" => {
                dispatch_provider_usage_unlocked(id, params, runtime)
            }
            "ai.get_hub_state" => dispatch_get_hub_state_unlocked(id, params, runtime),
            "ai.list_models" => dispatch_list_models_unlocked(id, params, runtime),
            "ai.set_key" | "ai.set_api_key" => dispatch_set_key_unlocked(id, params, runtime),
            "mcp.client_call" => dispatch_mcp_client_call_unlocked(id, params, runtime),
            "onboarding.update" => dispatch_onboarding_update_unlocked(id, params, runtime),
            _ => return session_reply(id, method, params, &mut runtime.lock()),
        }
        .to_string()
    })
}

pub fn dispatch_rpc_mut(raw: &str, rt: &mut HostRuntime) -> Option<String> {
    dispatch_serial(raw, || rt)
}

pub(crate) fn dispatch_serial<'a>(
    raw: &str,
    world: impl FnOnce() -> &'a mut HostRuntime,
) -> Option<String> {
    match parse(raw) {
        Ok(request) => route(request, |id, method, params| {
            session_reply(id, method, params, world())
        }),
        Err(reply) => Some(reply),
    }
}

// The check, step and receipt belong to one session lock for stdio, JNI and C.
// Keep exact serialized bytes including hooks. Re-parsing a float can round it differently.
pub(crate) fn session_reply(
    id: Value,
    method: &str,
    params: &Value,
    rt: &mut HostRuntime,
) -> String {
    if method == "bridge.recover_stage_tick" {
        return match &rt.last_step {
            Some((n, raw)) if params["stage_receipt"].as_u64() == Some(*n) && !raw.is_empty() => {
                rpc_ok(id, json!(raw))
            }
            _ => rpc_err(id, -32004, "Stage reply unavailable"),
        }
        .to_string();
    }
    if method == "engine.tick" {
        if let Some(receipt) = params.get("stage_receipt") {
            let Some(n) = receipt.as_u64() else {
                return rpc_typed_err(id, RpcErrorCode::InvalidParams, "Invalid stage ticket")
                    .to_string();
            };
            if rt.last_step.as_ref().is_some_and(|(prev, _)| n <= *prev) {
                return rpc_err(id, -32009, "Stage ticket already consumed").to_string();
            }
            let reply = handle_method_mut(id, method, params, rt).to_string();
            rt.last_step = Some((n, reply.clone()));
            return reply;
        }
    }
    handle_method_mut(id, method, params, rt).to_string()
}

pub fn handle_method_mut(id: Value, method: &str, params: &Value, rt: &mut HostRuntime) -> Value {
    let now_secs = HostRuntime::now_secs();

    // Observation must never advance cadence or cause a disk write.
    if !matches!(method, "engine.get_snapshots" | "engine.get_world_state") {
        let _ = rt.engine.settings_store.flush_if_due(Instant::now());
    }

    rt.handle_studio_rpc(&id, method, params, now_secs)
        .or_else(|| rt.handle_onboarding_catalog_rpc(&id, method, params, now_secs))
        .or_else(|| rt.handle_ai_budget_rpc(&id, method, params, now_secs))
        .or_else(|| rt.handle_swarm_rpc(&id, method, params, now_secs))
        .or_else(|| rt.handle_settings_lab_rpc(&id, method, params, now_secs))
        .or_else(|| rt.handle_overlay_ui_rpc(&id, method, params, now_secs))
        .unwrap_or_else(|| {
            rpc_typed_err(
                id,
                RpcErrorCode::MethodNotFound,
                format!("Method not found: {}", method),
            )
        })
}
