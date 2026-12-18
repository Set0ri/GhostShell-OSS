use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::collections::HashMap;

use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_ui::lease::{ControlLeaseManager, ControlPriority};

/// State snapshot returned to Antigravity MCP clients.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShellStateResponse {
    pub companion_id: String,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub locomotion_state: u8,
    pub facing_left: bool,
    pub is_dragging: bool,
    pub current_action: String,
    pub aura_intensity: f32,
    pub contact_shadow_y: f32,
    pub lease_holder: String,
    pub control_priority: u8,
    pub lease_expires_at: f64,
    pub active_speech: Option<String>,
    pub foveated_neighbors: HashMap<String, Vec<String>>,
}

/// Inbound Antigravity MCP Server managing embodied shell control leases,
/// `(ai_id, human_user_id)` companion names, GenUI predownload caching, and durable WAL checkpoints.
pub struct InboundMcpServer {
    pub leases: RwLock<HashMap<String, ControlLeaseManager>>,
    pub snapshots: RwLock<HashMap<String, CompanionStateSnapshot>>,
    pub neighbor_cache: RwLock<HashMap<String, HashMap<String, Vec<String>>>>,
    pub lighting_action_hooks: RwLock<Vec<String>>,
    pub companion_names: RwLock<HashMap<(String, String), String>>,
    pub genui_engine: crate::genui_lookup::GenUiLookupEngine,
    pub predownloaded_genui: RwLock<HashMap<String, crate::genui_lookup::ComponentMetadata>>,
    pub checkpoint_dir: RwLock<Option<std::path::PathBuf>>,
    pub autonomous_opt_in: std::sync::atomic::AtomicBool,
}

impl Default for InboundMcpServer {
    fn default() -> Self {
        Self::new()
    }
}

impl InboundMcpServer {
    pub fn new() -> Self {
        let server = Self {
            leases: RwLock::new(HashMap::new()),
            snapshots: RwLock::new(HashMap::new()),
            neighbor_cache: RwLock::new(HashMap::new()),
            lighting_action_hooks: RwLock::new(Vec::new()),
            companion_names: RwLock::new(HashMap::new()),
            genui_engine: crate::genui_lookup::GenUiLookupEngine::new_with_default_catalog(),
            predownloaded_genui: RwLock::new(HashMap::new()),
            checkpoint_dir: RwLock::new(None),
            autonomous_opt_in: std::sync::atomic::AtomicBool::new(false),
        };
        // Register default antigravity companion
        server.register_shell("antigravity", 200.0, 500.0);
        server
    }

    pub fn set_autonomous_opt_in(&self, enabled: bool) {
        self.autonomous_opt_in
            .store(enabled, std::sync::atomic::Ordering::Release);
    }

    pub fn is_autonomous_opt_in(&self) -> bool {
        self.autonomous_opt_in
            .load(std::sync::atomic::Ordering::Acquire)
    }

    fn verify_active_lease_or_autonomous(
        &self,
        lease: &mut ControlLeaseManager,
        params: &Value,
        current_time: f64,
    ) -> Result<(), &'static str> {
        lease.check_expiry(current_time);
        if lease.current_priority > ControlPriority::AntigravitySession {
            return Err("Preempted by user grab");
        }
        let caller = params
            .get("session_id")
            .or_else(|| params.get("agent_id"))
            .or_else(|| params.get("holder"))
            .and_then(|v| v.as_str());

        if lease.current_priority == ControlPriority::AntigravitySession {
            if let Some(caller_id) = caller {
                if caller_id != lease.lease_holder {
                    return Err("Active AntigravitySession lease held by another session");
                }
            }
            return Ok(());
        }

        let call_opt_in = params
            .get("autonomous_opt_in")
            .or_else(|| params.get("allow_autonomous"))
            .and_then(|v| v.as_bool())
            .unwrap_or(false);
        if self.is_autonomous_opt_in() || call_opt_in {
            Ok(())
        } else {
            Err("No active AntigravitySession lease; call shell_takeover first or opt in to autonomous mode")
        }
    }

    pub fn set_checkpoint_dir(&self, dir: impl Into<std::path::PathBuf>) {
        *self.checkpoint_dir.write() = Some(dir.into());
    }

    pub fn get_custom_name(&self, ai_id: &str, human_user_id: &str) -> Option<String> {
        self.companion_names
            .read()
            .get(&(ai_id.to_string(), human_user_id.to_string()))
            .cloned()
    }

    pub fn set_custom_name(&self, ai_id: &str, human_user_id: &str, name: &str) {
        self.companion_names.write().insert(
            (ai_id.to_string(), human_user_id.to_string()),
            name.trim().to_string(),
        );
    }

    #[allow(clippy::field_reassign_with_default)]
    pub fn register_shell(&self, shell_id: &str, x: f32, y: f32) {
        let mut leases = self.leases.write();
        let mut snap = CompanionStateSnapshot::default();
        snap.x = x;
        snap.y = y;
        snap.scale_x = 1.0;
        snap.scale_y = 1.0;
        snap.contact_shadow_opacity = 0.8;
        snap.aura_intensity = 0.5;

        leases.insert(shell_id.to_string(), ControlLeaseManager::new(shell_id));
        self.snapshots.write().insert(shell_id.to_string(), snap);

        let mut neighbors = HashMap::new();
        neighbors.insert("contact".to_string(), Vec::new());
        neighbors.insert("near".to_string(), Vec::new());
        neighbors.insert("social".to_string(), Vec::new());
        neighbors.insert("peripheral".to_string(), Vec::new());
        self.neighbor_cache
            .write()
            .insert(shell_id.to_string(), neighbors);
    }

    /// User cursor grab start: preempts any active lease immediately.
    pub fn user_grab_start(&self, shell_id: &str, current_time: f64) {
        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        lease.user_grab_start(current_time);

        if let Some(snap) = self.snapshots.write().get_mut(shell_id) {
            snap.is_dragging = 1;
        }
    }

    /// User cursor grab end: restores control back to autonomous.
    pub fn user_grab_end(&self, shell_id: &str) {
        let mut leases = self.leases.write();
        if let Some(lease) = leases.get_mut(shell_id) {
            lease.user_grab_end();
        }
        if let Some(snap) = self.snapshots.write().get_mut(shell_id) {
            snap.is_dragging = 0;
        }
    }

    /// Executes an inbound MCP JSON-RPC tool call.
    pub fn execute_tool(&self, tool_name: &str, params: &Value, current_time: f64) -> Value {
        match tool_name {
            "shell_get_state" => self.tool_shell_get_state(params, current_time),
            "shell_takeover" => self.tool_shell_takeover(params, current_time),
            "shell_release" => self.tool_shell_release(params),
            "shell_speak" => self.tool_shell_speak(params, current_time),
            "shell_act" => self.tool_shell_act(params, current_time),
            "shell_move" => self.tool_shell_move(params, current_time),
            "shell_set_name" => self.tool_shell_set_name(params),
            "shell_get_name" => self.tool_shell_get_name(params),
            "genui_predownload" => self.tool_genui_predownload(params),
            "checkpoint_save" => self.tool_checkpoint_save(params),
            _ => serde_json::json!({ "error": format!("Unknown tool: {}", tool_name) }),
        }
    }

    fn tool_shell_set_name(&self, params: &Value) -> Value {
        let ai_id = params
            .get("ai_id")
            .or_else(|| params.get("shell_id"))
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let human_user_id = params
            .get("human_user_id")
            .or_else(|| params.get("user_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("default_user");
        let Some(name) = params
            .get("name")
            .or_else(|| params.get("nickname"))
            .and_then(|v| v.as_str())
            .filter(|s| !s.trim().is_empty())
        else {
            return serde_json::json!({
                "success": false,
                "error": "Parameter 'name' must be a non-empty string"
            });
        };
        let trimmed = name.trim().to_string();
        self.set_custom_name(ai_id, human_user_id, &trimmed);
        serde_json::json!({
            "success": true,
            "ai_id": ai_id,
            "human_user_id": human_user_id,
            "name": trimmed
        })
    }

    fn tool_shell_get_name(&self, params: &Value) -> Value {
        let ai_id = params
            .get("ai_id")
            .or_else(|| params.get("shell_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let human_user_id = params
            .get("human_user_id")
            .or_else(|| params.get("user_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("default_user");
        let custom = self.get_custom_name(ai_id, human_user_id);
        serde_json::json!({
            "success": true,
            "ai_id": ai_id,
            "human_user_id": human_user_id,
            "name": custom
        })
    }

    fn tool_genui_predownload(&self, params: &Value) -> Value {
        let mut requested_queries: Vec<String> = Vec::new();
        for single_key in ["query", "widget_id", "bundle_id"] {
            if let Some(q) = params
                .get(single_key)
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                requested_queries.push(q.to_string());
            }
        }
        if let Some(arr) = params
            .get("component_ids")
            .or_else(|| params.get("widget_ids"))
            .or_else(|| params.get("bundle_ids"))
            .or_else(|| params.get("queries"))
            .and_then(|v| v.as_array())
        {
            for item in arr {
                if let Some(s) = item.as_str().map(str::trim).filter(|s| !s.is_empty()) {
                    if !requested_queries.iter().any(|existing| existing == s) {
                        requested_queries.push(s.to_string());
                    }
                }
            }
        }
        let tag_filter = params
            .get("tag")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty());

        if requested_queries.is_empty() && tag_filter.is_none() {
            requested_queries.push("genui_widget_0".to_string());
        }

        let mut matched = Vec::new();
        let mut cached_ids = Vec::new();
        let mut cache = self.predownloaded_genui.write();
        for q in &requested_queries {
            let hash = crate::genui_lookup::wyhash_str(q);
            let mut vec_128 = [0.0f32; 128];
            for (d, slot) in vec_128.iter_mut().enumerate() {
                *slot = ((hash as u32 as f32 * 0.0001) + (d as f32 * 0.071)).sin();
            }
            if let Some(comp) = self.genui_engine.query_component(hash, &vec_128) {
                cache.insert(comp.id.clone(), comp.clone());
                cached_ids.push(comp.id.clone());
                matched.push(serde_json::json!({
                    "id": comp.id,
                    "title": comp.component_name,
                    "component_name": comp.component_name,
                    "tag": comp.tag,
                    "glass_blur": comp.glass_blur,
                    "border": comp.border
                }));
            }
        }

        if let Some(tf) = tag_filter {
            for comp in self
                .genui_engine
                .component_list
                .iter()
                .filter(|c| c.tag.eq_ignore_ascii_case(tf))
                .take(12)
            {
                cache.insert(comp.id.clone(), comp.clone());
                if !cached_ids.iter().any(|existing| existing == &comp.id) {
                    cached_ids.push(comp.id.clone());
                    matched.push(serde_json::json!({
                        "id": comp.id,
                        "title": comp.component_name,
                        "component_name": comp.component_name,
                        "tag": comp.tag,
                        "glass_blur": comp.glass_blur,
                        "border": comp.border
                    }));
                }
            }
        }

        serde_json::json!({
            "success": true,
            "predownloaded_count": matched.len(),
            "total_cached": cache.len(),
            "total_predownloaded": cache.len(),
            "cached_ids": cached_ids,
            "cached_components": cached_ids,
            "components": matched
        })
    }

    fn tool_checkpoint_save(&self, params: &Value) -> Value {
        use ghostnshell_persistence::wal::{CheckpointPayload, CheckpointWal};
        let target_dir = self
            .checkpoint_dir
            .read()
            .clone()
            .unwrap_or_else(|| std::env::temp_dir().join("ghostnshell_mcp_checkpoints"));
        let _ = std::fs::create_dir_all(&target_dir);
        let wal_path = target_dir.join("checkpoint.wal");
        let json_path = target_dir.join("mcp_checkpoint.json");

        let mut wal = CheckpointWal::new(&wal_path, &json_path);
        let mut snap_bytes = Vec::new();
        for snap in self.snapshots.read().values() {
            snap_bytes.extend_from_slice(snap.as_bytes());
        }
        let reason = params
            .get("reason")
            .and_then(|v| v.as_str())
            .unwrap_or("mcp_checkpoint_save");
        let payload = CheckpointPayload {
            latest_git_commit_sha: params
                .get("commit_sha")
                .and_then(|v| v.as_str())
                .unwrap_or("HEAD")
                .to_string(),
            completed_milestones: vec![
                "M1".into(),
                "M2".into(),
                "M3".into(),
                "M4".into(),
                "M5".into(),
                "M6".into(),
            ],
            active_tasks: vec![reason.to_string()],
            companion_snapshots_bytes: snap_bytes,
            ..Default::default()
        };
        match wal.append_wal(&payload) {
            Ok(seq) => {
                let _ = wal.write_atomic_checkpoint_json(&payload);
                serde_json::json!({
                    "success": true,
                    "wal_sequence": seq,
                    "checkpoint_path": json_path.to_string_lossy()
                })
            }
            Err(err) => serde_json::json!({
                "success": false,
                "error": err.to_string()
            }),
        }
    }

    fn tool_shell_get_state(&self, params: &Value, current_time: f64) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");

        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        lease.check_expiry(current_time);

        let snaps = self.snapshots.read();
        let default_snap = CompanionStateSnapshot::default();
        let snap = snaps.get(shell_id).unwrap_or(&default_snap);

        let n_cache = self.neighbor_cache.read();
        let empty_neighbors = HashMap::new();
        let neighbors = n_cache.get(shell_id).unwrap_or(&empty_neighbors);

        let resp = ShellStateResponse {
            companion_id: shell_id.to_string(),
            x: lease.x,
            y: lease.y,
            vx: snap.vx,
            vy: snap.vy,
            locomotion_state: snap.locomotion_state,
            facing_left: snap.facing_left != 0,
            is_dragging: snap.is_dragging != 0,
            current_action: lease.current_action.clone(),
            aura_intensity: snap.aura_intensity,
            contact_shadow_y: snap.contact_shadow_y,
            lease_holder: lease.lease_holder.clone(),
            control_priority: lease.current_priority as u8,
            lease_expires_at: lease.lease_expires_at,
            active_speech: lease.active_speech.clone(),
            foveated_neighbors: neighbors.clone(),
        };

        serde_json::to_value(resp).unwrap()
    }

    fn tool_shell_takeover(&self, params: &Value, current_time: f64) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let session_id = params
            .get("session_id")
            .or_else(|| params.get("agent_id"))
            .or_else(|| params.get("holder"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity_agent");
        let raw_ttl = params
            .get("ttl_seconds")
            .and_then(|v| v.as_f64())
            .or_else(|| {
                params
                    .get("ttl_ms")
                    .and_then(|v| v.as_f64())
                    .map(|ms| ms / 1000.0)
            })
            .unwrap_or(30.0);
        if !raw_ttl.is_finite() || raw_ttl <= 0.0 {
            return serde_json::json!({
                "success": false,
                "error": "ttl_seconds must be a positive finite number"
            });
        }
        let ttl_seconds = raw_ttl.min(3600.0);

        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        let granted = lease.request_control(
            ControlPriority::AntigravitySession,
            session_id,
            ttl_seconds,
            current_time,
        );

        serde_json::json!({
            "success": granted,
            "lease_holder": lease.lease_holder,
            "priority": lease.current_priority as u8,
            "expires_at": lease.lease_expires_at
        })
    }

    fn tool_shell_release(&self, params: &Value) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let session_id = params
            .get("session_id")
            .or_else(|| params.get("agent_id"))
            .or_else(|| params.get("holder"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity_agent");

        let mut leases = self.leases.write();
        if let Some(lease) = leases.get_mut(shell_id) {
            let released = lease.release_control(session_id);
            serde_json::json!({
                "success": released,
                "lease_holder": lease.lease_holder,
                "priority": lease.current_priority as u8
            })
        } else {
            serde_json::json!({ "success": true, "lease_holder": "autonomous" })
        }
    }

    fn tool_shell_speak(&self, params: &Value, current_time: f64) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let message = params
            .get("message")
            .or_else(|| params.get("text"))
            .and_then(|v| v.as_str())
            .unwrap_or("");
        let _expression = params
            .get("expression")
            .and_then(|v| v.as_str())
            .unwrap_or("happy");

        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        if let Err(err) = self.verify_active_lease_or_autonomous(lease, params, current_time) {
            return serde_json::json!({
                "success": false,
                "error": err
            });
        }
        match lease.try_speak(message, current_time) {
            Ok(()) => serde_json::json!({
                "success": true,
                "speech": message,
                "speaker": shell_id
            }),
            Err(err) => serde_json::json!({
                "success": false,
                "error": err
            }),
        }
    }

    fn tool_shell_act(&self, params: &Value, current_time: f64) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        let action_name = params
            .get("action_name")
            .or_else(|| params.get("action_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("idle");

        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        if let Err(err) = self.verify_active_lease_or_autonomous(lease, params, current_time) {
            return serde_json::json!({
                "success": false,
                "error": err
            });
        }
        match lease.try_act(action_name, current_time) {
            Ok(()) => {
                self.lighting_action_hooks
                    .write()
                    .push(format!("{}:{}", shell_id, action_name));
                serde_json::json!({
                    "success": true,
                    "action": action_name,
                    "lighting_hook_triggered": true
                })
            }
            Err(err) => serde_json::json!({
                "success": false,
                "error": err
            }),
        }
    }

    fn tool_shell_move(&self, params: &Value, current_time: f64) -> Value {
        let shell_id = params
            .get("shell_id")
            .or_else(|| params.get("companion_id"))
            .and_then(|v| v.as_str())
            .unwrap_or("antigravity");
        if let Some(dur) = params.get("duration_ms").and_then(|v| v.as_f64()) {
            if !dur.is_finite() || dur < 0.0 {
                return serde_json::json!({
                    "success": false,
                    "error": "duration_ms must be non-negative"
                });
            }
        }
        let target_x = params
            .get("target_x")
            .or_else(|| params.get("x"))
            .and_then(|v| v.as_f64())
            .map(|f| f as f32)
            .unwrap_or(200.0);
        let target_y = params
            .get("target_y")
            .or_else(|| params.get("y"))
            .and_then(|v| v.as_f64())
            .map(|f| f as f32)
            .unwrap_or(500.0);

        let mut leases = self.leases.write();
        let lease = leases
            .entry(shell_id.to_string())
            .or_insert_with(|| ControlLeaseManager::new(shell_id));
        if let Err(err) = self.verify_active_lease_or_autonomous(lease, params, current_time) {
            return serde_json::json!({
                "success": false,
                "error": err
            });
        }
        match lease.try_move(target_x, target_y, current_time) {
            Ok(()) => {
                if let Some(snap) = self.snapshots.write().get_mut(shell_id) {
                    snap.x = target_x;
                    snap.y = target_y;
                }
                serde_json::json!({
                    "success": true,
                    "x": target_x,
                    "y": target_y
                })
            }
            Err(err) => serde_json::json!({
                "success": false,
                "error": err
            }),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_inbound_mcp_shell_control_round_trip() {
        let server = InboundMcpServer::new();

        // 1. Get initial state
        let state_val = server.execute_tool(
            "shell_get_state",
            &serde_json::json!({ "shell_id": "antigravity" }),
            10.0,
        );
        assert_eq!(state_val["companion_id"], "antigravity");
        assert_eq!(state_val["lease_holder"], "autonomous");

        // 2. Takeover
        let takeover_val = server.execute_tool(
            "shell_takeover",
            &serde_json::json!({ "shell_id": "antigravity", "ttl_seconds": 20.0, "session_id": "agent_alpha" }),
            10.0,
        );
        assert_eq!(takeover_val["success"], true);
        assert_eq!(takeover_val["lease_holder"], "agent_alpha");

        // 3. Move and Speak
        let move_val = server.execute_tool(
            "shell_move",
            &serde_json::json!({ "shell_id": "antigravity", "target_x": 450.0, "target_y": 600.0 }),
            11.0,
        );
        assert_eq!(move_val["success"], true);
        assert_eq!(move_val["x"], 450.0);

        let speak_val = server.execute_tool(
            "shell_speak",
            &serde_json::json!({ "shell_id": "antigravity", "message": "Telemetry normal" }),
            12.0,
        );
        assert_eq!(speak_val["success"], true);
        assert_eq!(speak_val["speech"], "Telemetry normal");

        // 4. Act
        let act_val = server.execute_tool(
            "shell_act",
            &serde_json::json!({ "shell_id": "antigravity", "action_name": "spin_jump" }),
            13.0,
        );
        assert_eq!(act_val["success"], true);
        assert_eq!(act_val["lighting_hook_triggered"], true);

        // 5. Preemption by User Grab
        server.user_grab_start("antigravity", 14.0);
        let blocked_move = server.execute_tool(
            "shell_move",
            &serde_json::json!({ "shell_id": "antigravity", "target_x": 900.0, "target_y": 900.0 }),
            15.0,
        );
        assert_eq!(blocked_move["success"], false);
        assert_eq!(blocked_move["error"], "Preempted by user grab");

        // User Grab end restores autonomous
        server.user_grab_end("antigravity");
        let released_state = server.execute_tool(
            "shell_get_state",
            &serde_json::json!({ "shell_id": "antigravity" }),
            16.0,
        );
        assert_eq!(released_state["lease_holder"], "autonomous");

        // 6. Verify shell_set_name, genui_predownload, and checkpoint_save tools
        let set_name_res = server.execute_tool(
            "shell_set_name",
            &serde_json::json!({ "ai_id": "draco_24fps", "human_user_id": "alex", "name": "Lady Malfoy" }),
            17.0,
        );
        assert_eq!(set_name_res["success"], true);
        assert_eq!(
            server.get_custom_name("draco_24fps", "alex").as_deref(),
            Some("Lady Malfoy")
        );
        assert_eq!(server.get_custom_name("draco_24fps", "other_user"), None);

        let pre_res = server.execute_tool(
            "genui_predownload",
            &serde_json::json!({ "component_ids": ["genui_widget_0", "genui_widget_7"] }),
            18.0,
        );
        assert_eq!(pre_res["success"], true);
        assert_eq!(pre_res["predownloaded_count"], 2);

        let ckpt_res = server.execute_tool(
            "checkpoint_save",
            &serde_json::json!({ "reason": "unit_test_checkpoint" }),
            19.0,
        );
        assert_eq!(ckpt_res["success"], true);
        assert!(ckpt_res["wal_sequence"].as_u64().unwrap_or(0) >= 1);
    }
}
