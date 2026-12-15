//! Host Runtime Persistence, Atomic State Checkpointing & Corrupt-JSON Quarantine (`persistence.rs`).

use std::collections::HashMap;
use std::fs::{self, File};
use std::io::Write;
use std::path::{Path, PathBuf};

use serde::{Deserialize, Serialize};
use serde_json::json;

use ghostnshell_ai::{AiProvider, BudgetLedgerState, LocalGemmaStatus, LocalRuntimeTarget};
use ghostnshell_anim::ActionVisualHook;
use ghostnshell_catalog::{ActionMetadata, ShellManifest};
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_lab::settings_cascade::CharacterDefaultProfile;
use ghostnshell_lab::ErrorSeverity;
use ghostnshell_persistence::wal::CheckpointPayload;
use ghostnshell_persistence::ForagingStatsManager;
use ghostnshell_swarm::CustomBehaviorRule;

use super::{CustomPerfExtras, HostRuntime, RpcErrorCode, ScuffleStats};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PersistedShellOverride {
    pub shell_id: String,
    pub actions: HashMap<String, ActionMetadata>,
    pub installed_recipes: Vec<String>,
    pub personality_prompt: String,
    pub quote: String,
    pub bio: String,
    pub likes: Vec<String>,
    pub dislikes: Vec<String>,
    pub dialogue_triggers: HashMap<String, String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatHistoryEntry {
    pub id: String,
    pub timestamp_secs: u64,
    pub role: String,
    pub companion_id: u32,
    pub shell_id: String,
    pub character_name: String,
    pub text: String,
    #[serde(default)]
    pub image_preview_b64: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct PersistedHostState {
    pub onboarding_completed: bool,
    pub download_gemma_checked: bool,
    pub gemma_runtime: LocalRuntimeTarget,
    pub gemma_weights_path: Option<String>,
    pub gemma_verified_ready: bool,
    pub agy_controller_enabled: bool,
    pub autonomous_mcp_opt_in: bool,
    pub custom_perf: CustomPerfExtras,
    #[serde(default)]
    pub performance_mode: Option<PerformanceMode>,
    #[serde(default)]
    pub custom_visual_hooks: Vec<ActionVisualHook>,
    // Android stores provider keys separately with AndroidKeyStore.
    #[cfg_attr(target_os = "android", serde(skip))]
    pub api_keys: HashMap<String, String>,
    pub selected_models: HashMap<String, String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub preferred_provider: Option<String>,
    pub budget_ledger: Option<BudgetLedgerState>,
    pub custom_rules: Vec<CustomBehaviorRule>,
    pub saved_nicknames_json: Option<String>,
    pub foraging_stats_json: Option<String>,
    pub scuffle_board: HashMap<String, ScuffleStats>,
    pub shell_overrides: HashMap<String, PersistedShellOverride>,
    pub custom_shells: Vec<ShellManifest>,
    #[serde(default)]
    pub custom_character_defaults: HashMap<String, CharacterDefaultProfile>,
    #[serde(default)]
    pub mcp_upstreams: HashMap<String, ghostnshell_lab::mcp_client_bridge::ExternalMcpUpstream>,
    #[serde(default)]
    pub chat_history: Vec<ChatHistoryEntry>,
    pub checkpoint_seq: u64,
}

pub(crate) fn quarantine_corrupt_file(path: &Path) -> Option<PathBuf> {
    let mut bak_os = path.as_os_str().to_os_string();
    bak_os.push(".corrupt.bak");
    let bak_path = PathBuf::from(bak_os);
    if fs::rename(path, &bak_path).is_ok() {
        return Some(bak_path);
    }
    if fs::copy(path, &bak_path).is_ok() {
        let _ = fs::remove_file(path);
        return Some(bak_path);
    }
    None
}

pub(crate) fn write_bytes_atomic(path: &Path, bytes: &[u8]) -> std::io::Result<()> {
    if let Some(parent) = path.parent() {
        if !parent.as_os_str().is_empty() {
            fs::create_dir_all(parent)?;
        }
    }
    let mut tmp_os = path.as_os_str().to_os_string();
    tmp_os.push(".tmp");
    let tmp_path = PathBuf::from(tmp_os);

    let write_res = (|| -> std::io::Result<()> {
        let mut f = File::create(&tmp_path)?;
        f.write_all(bytes)?;
        f.sync_all()?;
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_file(&tmp_path);
        return Err(err);
    }

    // Copying over the live file after a failed rename could truncate it.
    let result = fs::rename(&tmp_path, path);
    if result.is_err() {
        let _ = fs::remove_file(&tmp_path);
    }
    result
}

impl HostRuntime {
    pub fn load_persisted_state(&mut self) {
        let Some(path) = self.state_store_path.clone() else {
            return;
        };
        if !path.is_file() {
            return;
        }
        let Ok(raw_bytes) = fs::read(&path) else {
            return;
        };
        if raw_bytes.iter().all(|b| b.is_ascii_whitespace()) {
            return;
        }
        let parsed = std::str::from_utf8(&raw_bytes)
            .ok()
            .and_then(|raw| serde_json::from_str::<PersistedHostState>(raw).ok());
        let Some(saved) = parsed else {
            let bak_label = quarantine_corrupt_file(&path)
                .and_then(|p| p.file_name().and_then(|n| n.to_str()).map(String::from))
                .unwrap_or_else(|| "state_store.json.corrupt.bak".to_string());
            self.engine.log_telemetry_error(
                "ghostnshell-persistence",
                RpcErrorCode::StorageFallbackRecovered.code(),
                &format!(
                    "Quarantined corrupt persisted JSON to '{}' and recovered clean default state",
                    bak_label
                ),
                ErrorSeverity::Warning,
            );
            return;
        };

        self.onboarding_completed = saved.onboarding_completed;
        self.engine
            .set_gemma_download_checked(saved.download_gemma_checked);
        self.engine
            .local_gemma
            .set_runtime_target(saved.gemma_runtime);
        if let Some(wp) = saved.gemma_weights_path {
            let pb = PathBuf::from(&wp);
            if pb.is_file() {
                self.engine.local_gemma.set_weights_path(Some(pb));
                self.engine.local_gemma.mark_verified_ready();
            } else {
                // Weights file was deleted or moved on disk; invalidate stale path
                self.engine.local_gemma.remove_weights();
            }
        } else if saved.gemma_verified_ready {
            self.engine.local_gemma.mark_verified_ready();
        }

        self.agy_controller_enabled = saved.agy_controller_enabled;
        self.engine
            .inbound_mcp
            .set_autonomous_opt_in(saved.autonomous_mcp_opt_in);
        self.custom_perf = saved.custom_perf;

        for hook in saved.custom_visual_hooks {
            self.engine.visual_hooks.register(hook);
        }

        for (prov, key) in saved.api_keys {
            if !key.is_empty() {
                let _ = self.engine.set_api_key(&prov, &key);
            }
        }
        self.preferred_provider = saved.preferred_provider;
        for (prov, model) in saved.selected_models {
            self.selected_models.insert(prov, model);
        }
        if let Some(ledger) = saved.budget_ledger {
            self.engine.budget_engine.import_state(ledger);
        }

        self.engine.custom_behavior_engine.rules = saved.custom_rules;

        if let Some(ref names_json) = saved.saved_nicknames_json {
            let _ = self.engine.persisted_names.import_json(names_json);
            if let Ok(map) = serde_json::from_str::<HashMap<String, String>>(names_json) {
                for (composite, nick) in map {
                    if let Some((ai_id, user_id)) = composite.split_once("::") {
                        let _ = self.engine.inbound_mcp.execute_tool(
                            "shell_set_name",
                            &json!({
                                "ai_id": ai_id,
                                "human_user_id": user_id,
                                "nickname": nick,
                            }),
                            0.0,
                        );
                    }
                }
            }
        }

        if let Some(ref foraging_json) = saved.foraging_stats_json {
            if let Ok(mgr) = serde_json::from_str::<ForagingStatsManager>(foraging_json) {
                self.engine.foraging_stats = mgr;
            }
        }
        self.chat_history = saved.chat_history;
        self.checkpoint_seq = saved.checkpoint_seq;

        // Restore custom compiled Studio shells first
        for custom in saved.custom_shells {
            self.custom_shells.insert(custom.id.clone(), custom.clone());
            // Older checkpoints saved the shell but dropped its pack identity.
            if let Some((id, _)) =
                super::assets::managed_imports(self.data_dir.as_deref(), &custom.id).first()
            {
                if self
                    .engine
                    .catalog
                    .register_byo_pack(id, custom.clone())
                    .is_ok()
                {
                    continue;
                }
            }
            self.engine.catalog.register_custom(custom);
        }

        // Canonicalize & merge persisted scuffle_board keys after custom shells are registered
        let mut merged_board: HashMap<String, ScuffleStats> = HashMap::new();
        for (raw_sid, st) in saved.scuffle_board {
            let norm_sid = self.canonicalize_shell_id(&raw_sid);
            let entry = merged_board.entry(norm_sid).or_default();
            entry.wins += st.wins;
            entry.losses += st.losses;
            entry.items_collected += st.items_collected;
        }
        self.scuffle_board = merged_board;

        // Restore Store overrides onto catalog shells
        for (sid, ov) in saved.shell_overrides {
            if let Some(shell) = self.engine.catalog.get_mut(&sid) {
                shell.actions = ov.actions.clone();
                shell.installed_recipes = ov.installed_recipes.clone();
                shell.personality_prompt = ov.personality_prompt.clone();
                shell.quote = ov.quote.clone();
                shell.bio = ov.bio.clone();
                shell.likes = ov.likes.clone();
                shell.dislikes = ov.dislikes.clone();
                shell.dialogue_triggers = ov.dialogue_triggers.clone();
            }
            self.shell_overrides.insert(sid, ov);
        }

        // Apply persisted performance mode (preserving PerformanceMode::Custom / Eco / Turbo parameters)
        let perf_mode = saved.performance_mode.unwrap_or_else(|| {
            match self
                .engine
                .settings_store
                .cascade
                .system
                .performance_mode
                .trim()
                .to_ascii_lowercase()
                .as_str()
            {
                "eco" => {
                    self.custom_perf.lighting_enabled =
                        self.custom_perf.preset_lighting_override.unwrap_or(false);
                    PerformanceMode::Custom {
                        target_fps: 30,
                        physics_hz: 30,
                        max_tick_ms: 0.35,
                    }
                }
                "turbo" => {
                    self.custom_perf.lighting_enabled =
                        self.custom_perf.preset_lighting_override.unwrap_or(true);
                    PerformanceMode::Custom {
                        target_fps: 90,
                        physics_hz: 90,
                        max_tick_ms: 0.70,
                    }
                }
                "highestperformance" | "highest performance" => PerformanceMode::HighestPerformance,
                "highestquality" | "highest quality" | "ultra" => PerformanceMode::HighestQuality,
                _ => PerformanceMode::Balanced,
            }
        });
        self.engine.set_performance_mode(perf_mode);
        self.engine.populate_builtin_character_defaults();
        for (sid, prof) in &saved.custom_character_defaults {
            self.engine
                .settings_store
                .cascade
                .character_defaults
                .insert(sid.clone(), prof.clone());
        }
        self.custom_character_defaults = saved.custom_character_defaults;
        if !saved.mcp_upstreams.is_empty() {
            let mut up_guard = self.engine.mcp_client.upstreams.write();
            for (ns, cfg) in saved.mcp_upstreams {
                up_guard.insert(ns, cfg);
            }
        }
        self.engine.refresh_companion_behaviors();
    }

    pub fn save_persisted_state(&mut self) {
        if let Some(sp) = self.engine.settings_store.storage_path.clone() {
            if self.engine.settings_store.is_dirty {
                let _ = self.engine.settings_store.flush_atomic_to_path(&sp);
            }
        }
        let _ = self.write_host_state();
    }

    // Ephemeral hosts intentionally keep settings for this session only.
    pub(crate) fn write_host_state(&self) -> std::io::Result<bool> {
        let Some(ref path) = self.state_store_path else {
            return Ok(false);
        };

        let mut api_keys = HashMap::new();
        for p in [
            AiProvider::Gemini,
            AiProvider::Claude,
            AiProvider::OpenRouter,
            AiProvider::ChatGpt,
        ] {
            if let Some(k) = self.engine.ai_keys.get_key(p) {
                api_keys.insert(p.as_str().to_string(), k);
            }
        }

        let mut custom_visual_hooks: Vec<ActionVisualHook> =
            self.engine.visual_hooks.hooks.values().cloned().collect();
        custom_visual_hooks.sort_by(|a, b| a.action_id.cmp(&b.action_id));

        let mcp_upstreams = self.engine.mcp_client.upstreams.read().clone();

        let state = PersistedHostState {
            onboarding_completed: self.onboarding_completed,
            download_gemma_checked: self.engine.local_gemma.is_download_checked(),
            gemma_runtime: self.engine.local_gemma.get_runtime_target(),
            gemma_weights_path: self
                .engine
                .local_gemma
                .get_weights_path()
                .map(|p| p.to_string_lossy().to_string()),
            gemma_verified_ready: self.engine.get_gemma_status() == LocalGemmaStatus::Ready,
            agy_controller_enabled: self.agy_controller_enabled,
            autonomous_mcp_opt_in: self.engine.inbound_mcp.is_autonomous_opt_in(),
            custom_perf: self.custom_perf.clone(),
            performance_mode: Some(self.engine.performance_mode),
            custom_visual_hooks,
            api_keys,
            selected_models: self.selected_models.clone(),
            preferred_provider: self.preferred_provider.clone(),
            budget_ledger: Some(self.engine.budget_engine.export_state()),
            custom_rules: self.engine.custom_behavior_engine.rules.clone(),
            saved_nicknames_json: self.engine.persisted_names.export_json().ok(),
            foraging_stats_json: serde_json::to_string(&self.engine.foraging_stats).ok(),
            scuffle_board: self.scuffle_board.clone(),
            shell_overrides: self.shell_overrides.clone(),
            custom_shells: self.custom_shells.values().cloned().collect(),
            custom_character_defaults: self.custom_character_defaults.clone(),
            mcp_upstreams,
            chat_history: self.chat_history.clone(),
            checkpoint_seq: self.checkpoint_seq,
        };

        let serialized = serde_json::to_vec_pretty(&state)?;
        write_bytes_atomic(path, &serialized)?;
        Ok(true)
    }

    pub fn save_runtime_state(&mut self) {
        if let Some(sp) = self.engine.settings_store.storage_path.clone() {
            let _ = self.engine.settings_store.flush_atomic_to_path(&sp);
        }
        self.save_persisted_state();
    }

    pub fn record_shell_override(&mut self, shell_id: &str) {
        if let Some(shell) = self.engine.catalog.get(shell_id) {
            let ov = PersistedShellOverride {
                shell_id: shell.id.clone(),
                actions: shell.actions.clone(),
                installed_recipes: shell.installed_recipes.clone(),
                personality_prompt: shell.personality_prompt.clone(),
                quote: shell.quote.clone(),
                bio: shell.bio.clone(),
                likes: shell.likes.clone(),
                dislikes: shell.dislikes.clone(),
                dialogue_triggers: shell.dialogue_triggers.clone(),
            };
            self.shell_overrides.insert(shell.id.clone(), ov);
        }
    }

    pub fn write_wal_checkpoint(&mut self) -> Result<u64, String> {
        self.checkpoint_seq += 1;
        let seq = self.checkpoint_seq;
        let ts_ms = (Self::now_secs() * 1000.0) as u64;
        let snap_bytes: Vec<u8> = bytemuck::cast_slice(&self.engine.companions).to_vec();
        let active_shells: Vec<String> = self.companion_shells.values().cloned().collect();
        let payload = CheckpointPayload {
            checkpoint_seq: seq,
            epoch: 0,
            timestamp_utc: format!("epoch_ms:{}", ts_ms),
            latest_git_commit_sha: "m9_wave1".to_string(),
            completed_milestones: vec!["M9_WAVE1".to_string()],
            active_tasks: active_shells,
            budget_escrow_ledger: Vec::new(),
            companion_snapshots_bytes: snap_bytes,
        };
        if let Some(ref mut wal) = self.engine.checkpoint_wal {
            let wal_seq = wal
                .append_wal(&payload)
                .map_err(|e| format!("WAL append failed: {}", e))?;
            let _ = wal.write_atomic_checkpoint_json(&payload);
            self.checkpoint_seq = wal_seq.max(seq);
        }
        self.save_persisted_state();
        Ok(self.checkpoint_seq)
    }
}
