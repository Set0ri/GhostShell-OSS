use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};
use std::time::{Duration, Instant};

/// Message trigger types for Custom ChatAiMode.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum MessageTrigger {
    Phrase,
    Generative,
    Api,
    Antigravity,
}

/// Chat AI Settings mode (unified across persistence, lab, FFI, and Android parity).
#[derive(Debug, Clone, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum ChatAiMode {
    #[default]
    Default,
    Static,
    Generative,
    #[serde(alias = "Api")]
    API,
    Antigravity,
    Custom {
        initial: MessageTrigger,
        follow_up: MessageTrigger,
    },
}

/// Speech Cadence behavior settings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum SpeechCadence {
    #[default]
    Default,
    None,
    Idle,
    Chill,
    Zen,
    Active,
    Emotional,
}

impl SpeechCadence {
    /// Unified OODA autonomous speech cadence interval in seconds across Rust and Android.
    pub fn ooda_interval_seconds(self) -> Option<u64> {
        match self {
            Self::None => None,
            Self::Idle => Some(300),
            Self::Zen => Some(180),
            Self::Chill | Self::Default => Some(90),
            Self::Active => Some(35),
            Self::Emotional => Some(20),
        }
    }

    /// Speech cadence interval in floating-point seconds.
    pub fn interval_seconds(self) -> Option<f32> {
        self.ooda_interval_seconds().map(|s| s as f32)
    }
}

/// Physical Behavior profile settings.
#[derive(Debug, Clone, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum PhysicalBehavior {
    #[default]
    Default,
    Idle,
    Zen,
    Chill,
    Balanced,
    Active,
    Emotional,
    Random(u64),
}

/// Profile settings for a companion shell.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ShellSettingsProfile {
    pub chat_ai: ChatAiMode,
    pub speech_cadence: SpeechCadence,
    pub physical_behavior: PhysicalBehavior,
}

impl Default for ShellSettingsProfile {
    fn default() -> Self {
        Self {
            chat_ai: ChatAiMode::Default,
            speech_cadence: SpeechCadence::Default,
            physical_behavior: PhysicalBehavior::Default,
        }
    }
}

/// Character's inherent default profile (programmed per shell).
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct CharacterDefaultProfile {
    pub default_chat_ai: ChatAiMode,
    pub default_speech_cadence: SpeechCadence,
    pub default_physical_behavior: PhysicalBehavior,
}

impl Default for CharacterDefaultProfile {
    fn default() -> Self {
        Self {
            default_chat_ai: ChatAiMode::Default,
            default_speech_cadence: SpeechCadence::Default,
            default_physical_behavior: PhysicalBehavior::Default,
        }
    }
}

/// Chat notification presentation mode (`NotificationBubble`, `ShowChatMessage`, or `HideChatBubble`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum ChatDisplayMode {
    #[default]
    Default,
    NotificationBubble,
    ShowChatMessage,
    HideChatBubble,
}

/// Fully resolved, non-default effective settings for active companion execution.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct EffectiveSettings {
    pub chat_ai: ChatAiMode,
    pub speech_cadence: SpeechCadence,
    pub physical_behavior: PhysicalBehavior,
    #[serde(default)]
    pub chat_display_mode: ChatDisplayMode,
    #[serde(default)]
    pub model_override: Option<String>,
}

/// System-level global defaults.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct SystemSettings {
    pub default_chat_ai: ChatAiMode,
    pub default_speech_cadence: SpeechCadence,
    pub default_physical_behavior: PhysicalBehavior,
    #[serde(default = "default_system_chat_display_mode")]
    pub default_chat_display_mode: ChatDisplayMode,
    pub performance_mode: String,
    pub auto_save_interval_ms: u64,
}

fn default_system_chat_display_mode() -> ChatDisplayMode {
    ChatDisplayMode::NotificationBubble
}

fn default_user_display_name() -> String {
    "Explorer".to_string()
}

fn default_unit_f32() -> f32 {
    1.0
}

fn default_primary_size_scale() -> f32 {
    0.50
}

fn default_secondary_size_scale() -> f32 {
    0.50
}

fn default_bounce_restitution() -> f32 {
    0.35
}

fn default_floor_friction() -> f32 {
    0.90
}

fn default_item_spawn_interval() -> f32 {
    15.0
}

fn default_theme_id() -> String {
    "google_light".to_string()
}

fn default_hd2d_stage_preset() -> String {
    "google_light".to_string()
}

fn default_vision_mode() -> String {
    "ONESHOT".to_string()
}

fn default_vision_hz() -> u32 {
    1
}

fn default_true_bool() -> bool {
    true
}

impl Default for SystemSettings {
    fn default() -> Self {
        Self {
            default_chat_ai: ChatAiMode::Generative,
            default_speech_cadence: SpeechCadence::Chill,
            default_physical_behavior: PhysicalBehavior::Balanced,
            default_chat_display_mode: ChatDisplayMode::NotificationBubble,
            performance_mode: "Balanced".to_string(),
            auto_save_interval_ms: 150,
        }
    }
}

/// Normalizes an optional model override string (`""`, `"default"`, `"provider_default"`, `"none"` -> `None`).
pub fn normalize_model_override(raw: Option<&str>) -> Option<String> {
    let trimmed = raw?.trim();
    if trimmed.is_empty() {
        return None;
    }
    match trimmed.to_ascii_lowercase().as_str() {
        "default" | "provider_default" | "provider-selected" | "none" | "auto" => None,
        _ => Some(trimmed.to_string()),
    }
}

/// Unified 4-Tier Settings Cascade:
/// Tier 1: SystemSettings
/// Tier 2: MainShellSettings / OtherShellsDefault
/// Tier 3: Per-Companion OtherShellSettings + CharacterDefaultProfile
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SettingsCascade {
    pub system: SystemSettings,
    pub main_shell: ShellSettingsProfile,
    #[serde(default)]
    pub other_shells_default: ShellSettingsProfile,
    pub other_shells: HashMap<String, ShellSettingsProfile>,
    pub character_defaults: HashMap<String, CharacterDefaultProfile>,
    #[serde(default)]
    pub main_shell_chat_display_mode: ChatDisplayMode,
    #[serde(default)]
    pub other_shells_default_chat_display_mode: ChatDisplayMode,
    #[serde(default)]
    pub other_shell_chat_display_modes: HashMap<String, ChatDisplayMode>,
    #[serde(default)]
    pub system_model_override: Option<String>,
    #[serde(default)]
    pub main_shell_model_override: Option<String>,
    #[serde(default)]
    pub other_shells_default_model_override: Option<String>,
    #[serde(default)]
    pub other_shell_model_overrides: HashMap<String, String>,
    #[serde(default)]
    pub character_default_models: HashMap<String, String>,
    #[serde(default)]
    pub system_chat_ai_explicit: bool,
    #[serde(default = "default_user_display_name")]
    pub user_display_name: String,
    #[serde(default = "default_primary_size_scale")]
    pub primary_size_scale: f32,
    #[serde(default = "default_secondary_size_scale")]
    pub secondary_size_scale: f32,
    #[serde(default)]
    pub per_shell_size_scales: HashMap<String, f32>,
    #[serde(default = "default_unit_f32")]
    pub pace_multiplier: f32,
    #[serde(default = "default_unit_f32")]
    pub gravity_scale: f32,
    #[serde(default = "default_bounce_restitution")]
    pub bounce_restitution: f32,
    #[serde(default = "default_floor_friction")]
    pub floor_friction: f32,
    #[serde(default)]
    pub auto_item_spawn_enabled: bool,
    #[serde(default = "default_item_spawn_interval")]
    pub item_spawn_interval_secs: f32,
    #[serde(default)]
    pub user_focus_priorities: String,
    #[serde(default)]
    pub per_shell_lighting_overrides: HashMap<String, bool>,
    #[serde(default = "default_theme_id")]
    pub theme_id: String,
    #[serde(default = "default_hd2d_stage_preset")]
    pub hd2d_stage_preset: String,
    #[serde(default = "default_vision_mode")]
    pub vision_mode: String,
    #[serde(default = "default_vision_hz")]
    pub vision_hz: u32,
    #[serde(default)]
    pub local_sandbox_capture: bool,
    #[serde(default = "default_true_bool")]
    pub hardware_boost: bool,
    #[serde(default = "default_true_bool")]
    pub hover_modal_enabled: bool,
    #[serde(default)]
    pub do_not_disturb: bool,
}

impl Default for SettingsCascade {
    fn default() -> Self {
        Self {
            system: SystemSettings::default(),
            main_shell: ShellSettingsProfile::default(),
            other_shells_default: ShellSettingsProfile::default(),
            other_shells: HashMap::new(),
            character_defaults: HashMap::new(),
            main_shell_chat_display_mode: ChatDisplayMode::Default,
            other_shells_default_chat_display_mode: ChatDisplayMode::Default,
            other_shell_chat_display_modes: HashMap::new(),
            system_model_override: None,
            main_shell_model_override: None,
            other_shells_default_model_override: None,
            other_shell_model_overrides: HashMap::new(),
            character_default_models: HashMap::new(),
            system_chat_ai_explicit: false,
            user_display_name: default_user_display_name(),
            primary_size_scale: default_primary_size_scale(),
            secondary_size_scale: default_secondary_size_scale(),
            per_shell_size_scales: HashMap::new(),
            pace_multiplier: default_unit_f32(),
            gravity_scale: default_unit_f32(),
            bounce_restitution: default_bounce_restitution(),
            floor_friction: default_floor_friction(),
            auto_item_spawn_enabled: false,
            item_spawn_interval_secs: default_item_spawn_interval(),
            user_focus_priorities: String::new(),
            per_shell_lighting_overrides: HashMap::new(),
            theme_id: default_theme_id(),
            hd2d_stage_preset: default_hd2d_stage_preset(),
            vision_mode: default_vision_mode(),
            vision_hz: default_vision_hz(),
            local_sandbox_capture: false,
            hardware_boost: default_true_bool(),
            hover_modal_enabled: default_true_bool(),
            do_not_disturb: false,
        }
    }
}

impl SettingsCascade {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn register_character_default(
        &mut self,
        companion_id: impl Into<String>,
        profile: CharacterDefaultProfile,
    ) {
        self.character_defaults.insert(companion_id.into(), profile);
    }

    pub fn set_main_shell_settings(&mut self, profile: ShellSettingsProfile) {
        self.main_shell = profile;
    }

    pub fn set_other_shells_default_settings(&mut self, profile: ShellSettingsProfile) {
        self.other_shells_default = profile;
    }

    pub fn set_other_shell_settings(
        &mut self,
        companion_id: impl Into<String>,
        profile: ShellSettingsProfile,
    ) {
        self.other_shells.insert(companion_id.into(), profile);
    }

    pub fn set_chat_display_mode(
        &mut self,
        companion_id: Option<&str>,
        is_main: bool,
        mode: ChatDisplayMode,
    ) {
        if is_main {
            self.main_shell_chat_display_mode = mode;
        } else if let Some(cid) = companion_id {
            self.other_shell_chat_display_modes
                .insert(cid.to_string(), mode);
        } else {
            self.system.default_chat_display_mode = match mode {
                ChatDisplayMode::Default => ChatDisplayMode::NotificationBubble,
                explicit => explicit,
            };
        }
    }

    pub fn set_model_override(
        &mut self,
        tier: &str,
        companion_id: Option<&str>,
        raw_model: Option<&str>,
    ) {
        let normalized = normalize_model_override(raw_model);
        match tier {
            "system" => {
                self.system_model_override = normalized;
            }
            "other_shells" => {
                self.other_shells_default_model_override = normalized;
            }
            "other_shell" => {
                if let Some(cid) = companion_id {
                    let norm_cid = Self::normalize_companion_id(cid);
                    match normalized {
                        Some(m) => {
                            self.other_shell_model_overrides.insert(norm_cid, m);
                        }
                        None => {
                            self.other_shell_model_overrides.remove(cid);
                            self.other_shell_model_overrides.remove(&norm_cid);
                        }
                    }
                }
            }
            _ => {
                self.main_shell_model_override = normalized;
            }
        }
    }

    /// Resolves effective model override across `tier -> blanket -> system -> character_default -> None`.
    pub fn resolve_model_override(&self, companion_id: &str, is_main: bool) -> Option<String> {
        let norm = Self::normalize_companion_id(companion_id);
        let tier_model = if is_main {
            normalize_model_override(self.main_shell_model_override.as_deref())
        } else {
            self.other_shell_model_overrides
                .get(companion_id)
                .or_else(|| self.other_shell_model_overrides.get(&norm))
                .and_then(|s| normalize_model_override(Some(s.as_str())))
                .or_else(|| {
                    normalize_model_override(self.other_shells_default_model_override.as_deref())
                })
        };
        tier_model
            .or_else(|| normalize_model_override(self.system_model_override.as_deref()))
            .or_else(|| {
                self.character_default_models
                    .get(companion_id)
                    .or_else(|| self.character_default_models.get(&norm))
                    .and_then(|s| normalize_model_override(Some(s.as_str())))
            })
    }

    /// Returns true if the user has explicitly set a non-`Default` Chat AI mode on any applicable tier.
    pub fn has_explicit_chat_ai_override(&self, companion_id: &str, is_main: bool) -> bool {
        if is_main {
            if self.main_shell.chat_ai != ChatAiMode::Default {
                return true;
            }
        } else {
            let norm = Self::normalize_companion_id(companion_id);
            let other_override = self
                .other_shells
                .get(companion_id)
                .or_else(|| self.other_shells.get(&norm));
            if other_override
                .map(|p| p.chat_ai != ChatAiMode::Default)
                .unwrap_or(false)
            {
                return true;
            }
            if self.other_shells_default.chat_ai != ChatAiMode::Default {
                return true;
            }
        }
        self.system_chat_ai_explicit && self.system.default_chat_ai != ChatAiMode::Default
    }

    /// Canonicalizes legacy/shimeji shell alias IDs while allowing exact keys to take priority.
    pub fn normalize_companion_id(raw: &str) -> String {
        let trimmed = raw.trim().to_ascii_lowercase();
        match trimmed.as_str() {
            "toko_shimeji" | "toko" => "aria".to_string(),
            "zero_two_shimeji" | "zero_two" => "zerotwo".to_string(),
            "menhera_chan" => "menhera".to_string(),
            "retro_knight" | "knight_shimeji" => "knight".to_string(),
            "antigravity_ta_24fps_shimeji" | "antigravity_ta" | "ta" => {
                "antigravity_ta_24fps".to_string()
            }
            "draco_24fps_shimeji" | "draco_female" | "slytherin_heiress" => {
                "draco_24fps".to_string()
            }
            "luffy_24fps_shimeji" => "luffy_24fps".to_string(),
            "luffy_gear5_24fps_shimeji" | "luffy_gear5" | "gear5_luffy" | "sun_god_nika" => {
                "luffy_gear5_24fps".to_string()
            }
            "rei_ayanami_24fps_shimeji" | "rei_ayanami" | "rei" => "rei_ayanami_24fps".to_string(),
            other if other.ends_with("_shimeji") => other.trim_end_matches("_shimeji").to_string(),
            other => other.to_string(),
        }
    }

    /// Resolves effective sprite size scale (`0.01..=2.50`) for a companion instance.
    pub fn resolve_size_scale(&self, companion_id: &str, is_main: bool) -> f32 {
        let norm = Self::normalize_companion_id(companion_id);
        if let Some(&explicit) = self
            .per_shell_size_scales
            .get(companion_id)
            .or_else(|| self.per_shell_size_scales.get(&norm))
        {
            if explicit.is_finite() {
                return explicit.clamp(0.01, 2.50);
            }
        }
        let tier_scale = if is_main {
            self.primary_size_scale
        } else {
            self.secondary_size_scale
        };
        if tier_scale.is_finite() {
            tier_scale.clamp(0.01, 2.50)
        } else {
            0.50
        }
    }

    /// Resolves whether Living Light aura & motes are enabled for a specific shell.
    pub fn resolve_shell_lighting(&self, companion_id: &str, global_lighting: bool) -> bool {
        let norm = Self::normalize_companion_id(companion_id);
        self.per_shell_lighting_overrides
            .get(companion_id)
            .or_else(|| self.per_shell_lighting_overrides.get(&norm))
            .copied()
            .unwrap_or(global_lighting)
    }

    pub fn resolve_chat_display_mode(&self, companion_id: &str, is_main: bool) -> ChatDisplayMode {
        let norm = Self::normalize_companion_id(companion_id);
        let tier_mode = if is_main {
            self.main_shell_chat_display_mode
        } else {
            let per_shell = self
                .other_shell_chat_display_modes
                .get(companion_id)
                .copied()
                .filter(|&m| m != ChatDisplayMode::Default)
                .or_else(|| {
                    self.other_shell_chat_display_modes
                        .get(&norm)
                        .copied()
                        .filter(|&m| m != ChatDisplayMode::Default)
                });
            match per_shell {
                Some(explicit) => explicit,
                None => self.other_shells_default_chat_display_mode,
            }
        };
        match tier_mode {
            ChatDisplayMode::Default => match self.system.default_chat_display_mode {
                ChatDisplayMode::Default => ChatDisplayMode::NotificationBubble,
                explicit => explicit,
            },
            explicit => explicit,
        }
    }

    /// Resolves effective settings for a shell using the unified cascade:
    /// 1. For `is_main`, check `self.main_shell`; for `!is_main`, check `self.other_shells[id]` then `self.other_shells_default`.
    /// 2. If `system_chat_ai_explicit` was explicitly set by user on Tier 1, apply `self.system.default_chat_ai`.
    /// 3. When the shell tier value is `Default`, resolve to `self.character_defaults[id]` (each character's programmed default).
    /// 4. If not registered or `Default`, fall back to `self.system.default_*` (with guaranteed non-`Default` fallback).
    pub fn resolve_effective_settings(
        &self,
        companion_id: &str,
        is_main: bool,
    ) -> EffectiveSettings {
        let norm = Self::normalize_companion_id(companion_id);
        let char_default = self
            .character_defaults
            .get(companion_id)
            .or_else(|| self.character_defaults.get(&norm));
        let other_override = self
            .other_shells
            .get(companion_id)
            .or_else(|| self.other_shells.get(&norm));

        let tier_chat_ai = if is_main {
            &self.main_shell.chat_ai
        } else {
            match other_override {
                Some(p) if p.chat_ai != ChatAiMode::Default => &p.chat_ai,
                _ => &self.other_shells_default.chat_ai,
            }
        };

        let tier_speech = if is_main {
            self.main_shell.speech_cadence
        } else {
            match other_override {
                Some(p) if p.speech_cadence != SpeechCadence::Default => p.speech_cadence,
                _ => self.other_shells_default.speech_cadence,
            }
        };

        let tier_phys = if is_main {
            &self.main_shell.physical_behavior
        } else {
            match other_override {
                Some(p) if p.physical_behavior != PhysicalBehavior::Default => &p.physical_behavior,
                _ => &self.other_shells_default.physical_behavior,
            }
        };

        // Resolve ChatAiMode with guaranteed non-Default fallback
        let chat_ai = match tier_chat_ai {
            ChatAiMode::Default => {
                if self.system_chat_ai_explicit
                    && self.system.default_chat_ai != ChatAiMode::Default
                {
                    self.system.default_chat_ai.clone()
                } else {
                    match char_default.map(|c| &c.default_chat_ai) {
                        Some(mode) if *mode != ChatAiMode::Default => mode.clone(),
                        _ => match &self.system.default_chat_ai {
                            ChatAiMode::Default => ChatAiMode::Static,
                            sys => sys.clone(),
                        },
                    }
                }
            }
            configured => configured.clone(),
        };

        // Resolve SpeechCadence with guaranteed non-Default fallback
        let speech_cadence = match tier_speech {
            SpeechCadence::Default => match char_default.map(|c| c.default_speech_cadence) {
                Some(cad) if cad != SpeechCadence::Default => cad,
                _ => match self.system.default_speech_cadence {
                    SpeechCadence::Default => SpeechCadence::Chill,
                    sys => sys,
                },
            },
            configured => configured,
        };

        // Resolve PhysicalBehavior with guaranteed non-Default fallback
        let physical_behavior = match tier_phys {
            PhysicalBehavior::Default => match char_default.map(|c| &c.default_physical_behavior) {
                Some(beh) if *beh != PhysicalBehavior::Default => beh.clone(),
                _ => match &self.system.default_physical_behavior {
                    PhysicalBehavior::Default => PhysicalBehavior::Balanced,
                    sys => sys.clone(),
                },
            },
            configured => configured.clone(),
        };

        let chat_display_mode = self.resolve_chat_display_mode(companion_id, is_main);
        let model_override = self.resolve_model_override(companion_id, is_main);

        EffectiveSettings {
            chat_ai,
            speech_cadence,
            physical_behavior,
            chat_display_mode,
            model_override,
        }
    }

    /// Resolves effective settings while automatically promoting un-overridden `Static` / `Generative`
    /// companions to `ChatAiMode::API` when a live Cloud API key is configured (`[P0-1]`).
    /// Explicit user overrides on any tier (`Static`, `Generative`, `Custom`, `Antigravity`) and
    /// inherent `Antigravity` IDE-bridge shells are always preserved.
    pub fn resolve_effective_settings_with_cloud(
        &self,
        companion_id: &str,
        is_main: bool,
        has_cloud_api_key: bool,
    ) -> EffectiveSettings {
        let mut eff = self.resolve_effective_settings(companion_id, is_main);
        if has_cloud_api_key
            && !self.has_explicit_chat_ai_override(companion_id, is_main)
            && eff.chat_ai != ChatAiMode::Antigravity
        {
            eff.chat_ai = ChatAiMode::API;
        }
        eff
    }
}

/// 150ms debounced settings store with dirty tracking and atomic file save.
pub struct DebouncedSettingsStore {
    pub cascade: SettingsCascade,
    pub is_dirty: bool,
    pub last_modified: Option<Instant>,
    pub debounce_duration: Duration,
    pub storage_path: Option<PathBuf>,
}

impl Default for DebouncedSettingsStore {
    fn default() -> Self {
        Self::new()
    }
}

impl DebouncedSettingsStore {
    pub fn new() -> Self {
        Self {
            cascade: SettingsCascade::default(),
            is_dirty: false,
            last_modified: None,
            debounce_duration: Duration::from_millis(150),
            storage_path: None,
        }
    }

    pub fn with_path(path: impl Into<PathBuf>) -> Self {
        Self {
            cascade: SettingsCascade::default(),
            is_dirty: false,
            last_modified: None,
            debounce_duration: Duration::from_millis(150),
            storage_path: Some(path.into()),
        }
    }

    pub fn update_cascade<F>(&mut self, f: F)
    where
        F: FnOnce(&mut SettingsCascade),
    {
        f(&mut self.cascade);
        self.is_dirty = true;
        self.last_modified = Some(Instant::now());
    }

    pub fn is_ready_to_flush(&self, now: Instant) -> bool {
        if !self.is_dirty {
            return false;
        }
        if let Some(last_mod) = self.last_modified {
            now.duration_since(last_mod) >= self.debounce_duration
        } else {
            false
        }
    }

    /// Atomically writes settings JSON to disk by writing to a temporary file and renaming.
    pub fn flush_atomic_to_path(&mut self, target_path: &Path) -> io::Result<()> {
        let serialized = serde_json::to_string_pretty(&self.cascade)
            .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;

        if let Some(parent) = target_path.parent() {
            fs::create_dir_all(parent)?;
        }

        let tmp_path = target_path.with_extension(format!("tmp.{}", std::process::id()));
        {
            let mut file = File::create(&tmp_path)?;
            file.write_all(serialized.as_bytes())?;
            file.sync_all()?;
        }

        fs::rename(&tmp_path, target_path)?;
        self.is_dirty = false;
        self.last_modified = None;
        Ok(())
    }

    pub fn flush_if_due(&mut self, now: Instant) -> io::Result<bool> {
        if self.is_ready_to_flush(now) {
            if let Some(path) = self.storage_path.clone() {
                self.flush_atomic_to_path(&path)?;
                return Ok(true);
            }
        }
        Ok(false)
    }

    pub fn load_from_path(path: &Path) -> io::Result<Self> {
        let content = fs::read_to_string(path)?;
        let cascade: SettingsCascade = serde_json::from_str(&content)
            .map_err(|e| io::Error::new(io::ErrorKind::InvalidData, e))?;
        Ok(Self {
            cascade,
            is_dirty: false,
            last_modified: None,
            debounce_duration: Duration::from_millis(150),
            storage_path: Some(path.to_path_buf()),
        })
    }
}

// =============================================================================
// Backwards-Compatible Persistence Wrapper Types (`SettingsCascadeManager`)
// =============================================================================

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
pub enum SettingCascade<T> {
    #[default]
    Default,
    Explicit(T),
}

impl<T: Clone> SettingCascade<T> {
    pub fn resolve_or(&self, fallback: T) -> T {
        match self {
            Self::Default => fallback,
            Self::Explicit(val) => val.clone(),
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum PhysicalProfile {
    #[default]
    Default,
    Idle,
    Zen,
    Chill,
    Balanced,
    Active,
    Emotional,
    Random,
}

impl PhysicalProfile {
    pub fn pace_multiplier(self) -> f32 {
        match self {
            Self::Default => 1.0,
            Self::Idle => 0.0,
            Self::Zen => 0.20,
            Self::Chill => 0.35,
            Self::Balanced => 1.0,
            Self::Active => 1.5,
            Self::Emotional => 1.25,
            Self::Random => 1.0,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CompanionSettings {
    pub physical_profile: SettingCascade<PhysicalProfile>,
    pub speech_cadence: SettingCascade<SpeechCadence>,
    pub chat_ai_mode: SettingCascade<ChatAiMode>,
    #[serde(default)]
    pub chat_display_mode: SettingCascade<ChatDisplayMode>,
}

impl Default for CompanionSettings {
    fn default() -> Self {
        Self {
            physical_profile: SettingCascade::Default,
            speech_cadence: SettingCascade::Default,
            chat_ai_mode: SettingCascade::Default,
            chat_display_mode: SettingCascade::Default,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SettingsCascadeManager {
    pub system_physical_profile: PhysicalProfile,
    pub system_speech_cadence: SpeechCadence,
    pub system_chat_ai_mode: ChatAiMode,
    #[serde(default)]
    pub system_chat_display_mode: ChatDisplayMode,
    pub main_shell_id: Option<String>,
    pub main_shell_settings: CompanionSettings,
    pub per_companion_overrides: HashMap<String, CompanionSettings>,
    #[serde(default)]
    pub character_defaults: HashMap<String, CompanionSettings>,
    #[serde(default = "default_user_display_name")]
    pub user_display_name: String,
}

impl Default for SettingsCascadeManager {
    fn default() -> Self {
        Self {
            system_physical_profile: PhysicalProfile::Balanced,
            system_speech_cadence: SpeechCadence::Chill,
            system_chat_ai_mode: ChatAiMode::Static,
            system_chat_display_mode: ChatDisplayMode::NotificationBubble,
            main_shell_id: Some("aria".to_string()),
            main_shell_settings: CompanionSettings::default(),
            per_companion_overrides: HashMap::new(),
            character_defaults: HashMap::new(),
            user_display_name: default_user_display_name(),
        }
    }
}

impl SettingsCascadeManager {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn register_character_default(
        &mut self,
        companion_id: impl Into<String>,
        settings: CompanionSettings,
    ) {
        self.character_defaults
            .insert(companion_id.into(), settings);
    }

    pub fn normalize_companion_id(raw: &str) -> String {
        SettingsCascade::normalize_companion_id(raw)
    }

    fn is_main_match(&self, companion_id: &str, norm: &str) -> bool {
        match self.main_shell_id.as_deref() {
            Some(mid) => mid == companion_id || Self::normalize_companion_id(mid) == norm,
            None => false,
        }
    }

    pub fn resolve_physical_profile(&self, companion_id: &str) -> PhysicalProfile {
        let norm = Self::normalize_companion_id(companion_id);
        if let Some(settings) = self
            .per_companion_overrides
            .get(companion_id)
            .or_else(|| self.per_companion_overrides.get(&norm))
        {
            if let SettingCascade::Explicit(prof) = settings.physical_profile {
                if prof != PhysicalProfile::Default {
                    return prof;
                }
            }
        }
        if self.is_main_match(companion_id, &norm) {
            if let SettingCascade::Explicit(prof) = self.main_shell_settings.physical_profile {
                if prof != PhysicalProfile::Default {
                    return prof;
                }
            }
        }
        if let Some(char_def) = self
            .character_defaults
            .get(companion_id)
            .or_else(|| self.character_defaults.get(&norm))
        {
            if let SettingCascade::Explicit(prof) = char_def.physical_profile {
                if prof != PhysicalProfile::Default {
                    return prof;
                }
            }
        }
        match self.system_physical_profile {
            PhysicalProfile::Default => PhysicalProfile::Balanced,
            concrete => concrete,
        }
    }

    pub fn resolve_speech_cadence(&self, companion_id: &str) -> SpeechCadence {
        let norm = Self::normalize_companion_id(companion_id);
        if let Some(settings) = self
            .per_companion_overrides
            .get(companion_id)
            .or_else(|| self.per_companion_overrides.get(&norm))
        {
            if let SettingCascade::Explicit(cadence) = settings.speech_cadence {
                if cadence != SpeechCadence::Default {
                    return cadence;
                }
            }
        }
        if self.is_main_match(companion_id, &norm) {
            if let SettingCascade::Explicit(cadence) = self.main_shell_settings.speech_cadence {
                if cadence != SpeechCadence::Default {
                    return cadence;
                }
            }
        }
        if let Some(char_def) = self
            .character_defaults
            .get(companion_id)
            .or_else(|| self.character_defaults.get(&norm))
        {
            if let SettingCascade::Explicit(cadence) = char_def.speech_cadence {
                if cadence != SpeechCadence::Default {
                    return cadence;
                }
            }
        }
        match self.system_speech_cadence {
            SpeechCadence::Default => SpeechCadence::Chill,
            concrete => concrete,
        }
    }

    pub fn resolve_chat_ai_mode(&self, companion_id: &str) -> ChatAiMode {
        let norm = Self::normalize_companion_id(companion_id);
        if let Some(settings) = self
            .per_companion_overrides
            .get(companion_id)
            .or_else(|| self.per_companion_overrides.get(&norm))
        {
            if let SettingCascade::Explicit(ref mode) = settings.chat_ai_mode {
                return mode.clone();
            }
        }
        if self.is_main_match(companion_id, &norm) {
            if let SettingCascade::Explicit(ref mode) = self.main_shell_settings.chat_ai_mode {
                return mode.clone();
            }
        }
        if let Some(char_def) = self
            .character_defaults
            .get(companion_id)
            .or_else(|| self.character_defaults.get(&norm))
        {
            if let SettingCascade::Explicit(ref mode) = char_def.chat_ai_mode {
                return mode.clone();
            }
        }
        self.system_chat_ai_mode.clone()
    }

    pub fn resolve_chat_display_mode(&self, companion_id: &str) -> ChatDisplayMode {
        let norm = Self::normalize_companion_id(companion_id);
        if let Some(settings) = self
            .per_companion_overrides
            .get(companion_id)
            .or_else(|| self.per_companion_overrides.get(&norm))
        {
            if let SettingCascade::Explicit(mode) = settings.chat_display_mode {
                return mode;
            }
        }
        if self.is_main_match(companion_id, &norm) {
            if let SettingCascade::Explicit(mode) = self.main_shell_settings.chat_display_mode {
                return mode;
            }
        }
        if let Some(char_def) = self
            .character_defaults
            .get(companion_id)
            .or_else(|| self.character_defaults.get(&norm))
        {
            if let SettingCascade::Explicit(mode) = char_def.chat_display_mode {
                return mode;
            }
        }
        self.system_chat_display_mode
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_character_defaults_aliases_and_user_display_name() {
        let mut mgr = SettingsCascadeManager::new();
        assert_eq!(mgr.user_display_name, "Explorer");
        mgr.register_character_default(
            "draco",
            CompanionSettings {
                physical_profile: SettingCascade::Explicit(PhysicalProfile::Active),
                speech_cadence: SettingCascade::Explicit(SpeechCadence::Emotional),
                chat_ai_mode: SettingCascade::Explicit(ChatAiMode::Antigravity),
                chat_display_mode: SettingCascade::Explicit(ChatDisplayMode::ShowChatMessage),
            },
        );
        assert_eq!(
            mgr.resolve_physical_profile("draco"),
            PhysicalProfile::Active
        );
        assert_eq!(
            mgr.resolve_speech_cadence("draco"),
            SpeechCadence::Emotional
        );
        assert_eq!(mgr.resolve_chat_ai_mode("draco"), ChatAiMode::Antigravity);
        assert_eq!(
            mgr.resolve_chat_display_mode("draco"),
            ChatDisplayMode::ShowChatMessage
        );

        assert_eq!(
            mgr.resolve_physical_profile("draco_shimeji"),
            PhysicalProfile::Active
        );
        assert_eq!(
            mgr.resolve_speech_cadence(" DRACO "),
            SpeechCadence::Emotional
        );

        mgr.system_physical_profile = PhysicalProfile::Default;
        mgr.system_speech_cadence = SpeechCadence::Default;
        assert_eq!(
            mgr.resolve_physical_profile("unknown"),
            PhysicalProfile::Balanced
        );
        assert_eq!(mgr.resolve_speech_cadence("unknown"), SpeechCadence::Chill);
    }

    #[test]
    fn test_three_tier_cascade_resolution() {
        let mut cascade = SettingsCascade::new();
        cascade.system.default_chat_ai = ChatAiMode::Generative;
        cascade.system.default_speech_cadence = SpeechCadence::Chill;
        cascade.system.default_physical_behavior = PhysicalBehavior::Balanced;

        cascade.register_character_default(
            "draco_shimeji",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Static,
                default_speech_cadence: SpeechCadence::Emotional,
                default_physical_behavior: PhysicalBehavior::Active,
            },
        );

        let resolved = cascade.resolve_effective_settings("draco_shimeji", true);
        assert_eq!(resolved.chat_ai, ChatAiMode::Static);
        assert_eq!(resolved.speech_cadence, SpeechCadence::Emotional);
        assert_eq!(resolved.physical_behavior, PhysicalBehavior::Active);

        // Cloud API key auto-promotes un-overridden Static/Generative shells to API ([P0-1]),
        // while preserving explicit Static overrides and Antigravity TA defaults.
        let cloud_resolved =
            cascade.resolve_effective_settings_with_cloud("draco_shimeji", true, true);
        assert_eq!(cloud_resolved.chat_ai, ChatAiMode::API);

        cascade.main_shell.speech_cadence = SpeechCadence::Zen;
        let resolved_override = cascade.resolve_effective_settings("draco_shimeji", true);
        assert_eq!(resolved_override.speech_cadence, SpeechCadence::Zen);
        assert_eq!(resolved_override.chat_ai, ChatAiMode::Static);

        cascade.main_shell.chat_ai = ChatAiMode::Static;
        let explicit_static =
            cascade.resolve_effective_settings_with_cloud("draco_shimeji", true, true);
        assert_eq!(explicit_static.chat_ai, ChatAiMode::Static);

        cascade.main_shell.chat_ai = ChatAiMode::Antigravity;
        let resolved_agy = cascade.resolve_effective_settings("draco_shimeji", true);
        assert_eq!(resolved_agy.chat_ai, ChatAiMode::Antigravity);

        cascade.main_shell.chat_ai = ChatAiMode::Custom {
            initial: MessageTrigger::Antigravity,
            follow_up: MessageTrigger::Generative,
        };
        let resolved_custom = cascade.resolve_effective_settings("draco_shimeji", true);
        assert_eq!(
            resolved_custom.chat_ai,
            ChatAiMode::Custom {
                initial: MessageTrigger::Antigravity,
                follow_up: MessageTrigger::Generative,
            }
        );
    }

    #[test]
    fn test_model_override_four_tier_resolution() {
        let mut cascade = SettingsCascade::new();
        assert_eq!(cascade.resolve_model_override("draco_24fps", true), None);

        cascade.set_model_override("system", None, Some("gemini-2.5-flash"));
        assert_eq!(
            cascade
                .resolve_model_override("draco_24fps", true)
                .as_deref(),
            Some("gemini-2.5-flash")
        );
        assert_eq!(
            cascade.resolve_model_override("zoro", false).as_deref(),
            Some("gemini-2.5-flash")
        );

        cascade.set_model_override("other_shells", None, Some("claude-sonnet-4-6"));
        assert_eq!(
            cascade.resolve_model_override("zoro", false).as_deref(),
            Some("claude-sonnet-4-6")
        );
        assert_eq!(
            cascade
                .resolve_model_override("draco_24fps", true)
                .as_deref(),
            Some("gemini-2.5-flash")
        );

        cascade.set_model_override("other_shell", Some("zoro"), Some("gpt-5.4-mini"));
        assert_eq!(
            cascade.resolve_model_override("zoro", false).as_deref(),
            Some("gpt-5.4-mini")
        );

        cascade.set_model_override("main_shell", None, Some("gemini-2.5-pro"));
        assert_eq!(
            cascade
                .resolve_model_override("draco_24fps", true)
                .as_deref(),
            Some("gemini-2.5-pro")
        );

        cascade.set_model_override("main_shell", None, Some("Default"));
        assert_eq!(
            cascade
                .resolve_model_override("draco_24fps", true)
                .as_deref(),
            Some("gemini-2.5-flash")
        );
    }

    #[test]
    fn test_debounced_settings_store_dirty_and_atomic_save() {
        let tmp_dir =
            std::env::temp_dir().join(format!("gns_test_settings_{}", std::process::id()));
        let file_path = tmp_dir.join("settings.json");

        let mut store = DebouncedSettingsStore::with_path(&file_path);
        assert!(!store.is_dirty);

        let t0 = Instant::now();
        store.update_cascade(|c| {
            c.main_shell.speech_cadence = SpeechCadence::Active;
            c.set_model_override("main_shell", None, Some("gpt-5.4"));
        });
        assert!(store.is_dirty);
        assert!(!store.is_ready_to_flush(t0));

        let t1 = t0 + Duration::from_millis(160);
        assert!(store.is_ready_to_flush(t1));

        let flushed = store.flush_if_due(t1).expect("flush atomic failed");
        assert!(flushed);
        assert!(!store.is_dirty);
        assert!(file_path.exists());

        let loaded = DebouncedSettingsStore::load_from_path(&file_path).expect("failed load");
        assert_eq!(
            loaded.cascade.main_shell.speech_cadence,
            SpeechCadence::Active
        );
        assert_eq!(
            loaded
                .cascade
                .resolve_model_override("aria", true)
                .as_deref(),
            Some("gpt-5.4")
        );

        let _ = fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_unregistered_companion_inherits_system_defaults() {
        let mut cascade = SettingsCascade::new();
        cascade.system.default_chat_ai = ChatAiMode::API;
        cascade.system.default_speech_cadence = SpeechCadence::Zen;
        cascade.system.default_physical_behavior = PhysicalBehavior::Idle;
        cascade.system.default_chat_display_mode = ChatDisplayMode::ShowChatMessage;

        let eff_main = cascade.resolve_effective_settings("unregistered_shell", true);
        assert_eq!(eff_main.chat_ai, ChatAiMode::API);
        assert_eq!(eff_main.speech_cadence, SpeechCadence::Zen);
        assert_eq!(eff_main.physical_behavior, PhysicalBehavior::Idle);
        assert_eq!(eff_main.chat_display_mode, ChatDisplayMode::ShowChatMessage);

        let eff_other = cascade.resolve_effective_settings("unregistered_shell", false);
        assert_eq!(eff_other.chat_ai, ChatAiMode::API);
        assert_eq!(eff_other.speech_cadence, SpeechCadence::Zen);
        assert_eq!(eff_other.physical_behavior, PhysicalBehavior::Idle);
        assert_eq!(
            eff_other.chat_display_mode,
            ChatDisplayMode::ShowChatMessage
        );

        cascade.system.default_chat_ai = ChatAiMode::Default;
        cascade.system.default_speech_cadence = SpeechCadence::Default;
        cascade.system.default_physical_behavior = PhysicalBehavior::Default;
        cascade.system.default_chat_display_mode = ChatDisplayMode::Default;
        let eff_fallback = cascade.resolve_effective_settings("unregistered_shell", false);
        assert_eq!(eff_fallback.chat_ai, ChatAiMode::Static);
        assert_eq!(eff_fallback.speech_cadence, SpeechCadence::Chill);
        assert_eq!(eff_fallback.physical_behavior, PhysicalBehavior::Balanced);
        assert_eq!(
            eff_fallback.chat_display_mode,
            ChatDisplayMode::NotificationBubble
        );
    }

    #[test]
    fn test_registered_character_defaults_and_other_shells_blanket_cascade() {
        let mut cascade = SettingsCascade::new();
        cascade.user_display_name = "Captain".to_string();

        cascade.register_character_default(
            "luffy",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Static,
                default_speech_cadence: SpeechCadence::Active,
                default_physical_behavior: PhysicalBehavior::Active,
            },
        );
        cascade.register_character_default(
            "zoro",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Static,
                default_speech_cadence: SpeechCadence::Idle,
                default_physical_behavior: PhysicalBehavior::Zen,
            },
        );

        let luffy_eff = cascade.resolve_effective_settings("luffy", true);
        let zoro_eff = cascade.resolve_effective_settings("zoro", false);
        assert_eq!(luffy_eff.speech_cadence, SpeechCadence::Active);
        assert_eq!(luffy_eff.physical_behavior, PhysicalBehavior::Active);
        assert_eq!(zoro_eff.speech_cadence, SpeechCadence::Idle);
        assert_eq!(zoro_eff.physical_behavior, PhysicalBehavior::Zen);

        cascade.other_shells_default.speech_cadence = SpeechCadence::Chill;
        cascade.other_shells_default_chat_display_mode = ChatDisplayMode::ShowChatMessage;

        let zoro_blanket = cascade.resolve_effective_settings("zoro", false);
        assert_eq!(zoro_blanket.speech_cadence, SpeechCadence::Chill);
        assert_eq!(zoro_blanket.physical_behavior, PhysicalBehavior::Zen);
        assert_eq!(
            zoro_blanket.chat_display_mode,
            ChatDisplayMode::ShowChatMessage
        );

        let luffy_main = cascade.resolve_effective_settings("luffy", true);
        assert_eq!(luffy_main.speech_cadence, SpeechCadence::Active);
        assert_eq!(
            luffy_main.chat_display_mode,
            ChatDisplayMode::NotificationBubble
        );

        cascade.set_other_shell_settings(
            "zoro",
            ShellSettingsProfile {
                chat_ai: ChatAiMode::Antigravity,
                speech_cadence: SpeechCadence::None,
                physical_behavior: PhysicalBehavior::Default,
            },
        );
        cascade.set_chat_display_mode(Some("zoro"), false, ChatDisplayMode::NotificationBubble);
        let zoro_specific = cascade.resolve_effective_settings("zoro", false);
        assert_eq!(zoro_specific.chat_ai, ChatAiMode::Antigravity);
        assert_eq!(zoro_specific.speech_cadence, SpeechCadence::None);
        assert_eq!(zoro_specific.physical_behavior, PhysicalBehavior::Zen);
        assert_eq!(
            zoro_specific.chat_display_mode,
            ChatDisplayMode::NotificationBubble
        );
    }

    #[test]
    fn test_alias_shell_id_resolution_with_exact_key_precedence() {
        let mut cascade = SettingsCascade::new();
        cascade.register_character_default(
            "draco",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Static,
                default_speech_cadence: SpeechCadence::Emotional,
                default_physical_behavior: PhysicalBehavior::Active,
            },
        );
        cascade.register_character_default(
            "aria",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Generative,
                default_speech_cadence: SpeechCadence::Chill,
                default_physical_behavior: PhysicalBehavior::Balanced,
            },
        );
        cascade.register_character_default(
            "zerotwo",
            CharacterDefaultProfile {
                default_chat_ai: ChatAiMode::Static,
                default_speech_cadence: SpeechCadence::Emotional,
                default_physical_behavior: PhysicalBehavior::Active,
            },
        );

        let draco_alias = cascade.resolve_effective_settings("draco_shimeji", false);
        assert_eq!(draco_alias.chat_ai, ChatAiMode::Static);
        assert_eq!(draco_alias.speech_cadence, SpeechCadence::Emotional);
        assert_eq!(draco_alias.physical_behavior, PhysicalBehavior::Active);

        let toko_alias = cascade.resolve_effective_settings("toko_shimeji", false);
        assert_eq!(toko_alias.chat_ai, ChatAiMode::Generative);

        let zero_two_alias = cascade.resolve_effective_settings("zero_two", false);
        assert_eq!(zero_two_alias.speech_cadence, SpeechCadence::Emotional);

        cascade.set_other_shell_settings(
            "draco",
            ShellSettingsProfile {
                chat_ai: ChatAiMode::Antigravity,
                speech_cadence: SpeechCadence::Zen,
                physical_behavior: PhysicalBehavior::Default,
            },
        );
        cascade.set_chat_display_mode(Some("draco"), false, ChatDisplayMode::ShowChatMessage);
        let draco_override = cascade.resolve_effective_settings(" DRACO_SHIMEJI ", false);
        assert_eq!(draco_override.chat_ai, ChatAiMode::Antigravity);
        assert_eq!(draco_override.speech_cadence, SpeechCadence::Zen);
        assert_eq!(draco_override.physical_behavior, PhysicalBehavior::Active);
        assert_eq!(
            draco_override.chat_display_mode,
            ChatDisplayMode::ShowChatMessage
        );

        cascade.set_chat_display_mode(None, false, ChatDisplayMode::HideChatBubble);
        let aria_hidden = cascade.resolve_effective_settings("aria", true);
        assert_eq!(
            aria_hidden.chat_display_mode,
            ChatDisplayMode::HideChatBubble
        );
    }
}
