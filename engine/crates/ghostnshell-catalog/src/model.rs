use ghostnshell_anim::{ActionVisualHook, AnimationFormat};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Theme color palette tokens for companion presentation.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct ThemeToken {
    pub name: String,
    pub bg_color: String,
    pub accent_color: String,
    pub text_color: String,
}

impl ThemeToken {
    pub fn new(
        name: impl Into<String>,
        bg_color: impl Into<String>,
        accent_color: impl Into<String>,
        text_color: impl Into<String>,
    ) -> Self {
        Self {
            name: name.into(),
            bg_color: bg_color.into(),
            accent_color: accent_color.into(),
            text_color: text_color.into(),
        }
    }
}

pub type ThemePalette = ThemeToken;

/// Metadata for an animated companion action.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ActionMetadata {
    pub action_id: String,
    pub name: String,
    pub format_type: String, // "GIF", "STRIP_1XN", "CEL_24FPS", "ATLAS_6X6", "VECTOR_RIG"
    pub frame_count: u32,
    pub duration_ms: u32,
    pub ground_anchor_y: i32,
    #[serde(default)]
    pub visual_hook: Option<ActionVisualHook>,
}

impl ActionMetadata {
    pub fn new(
        action_id: impl Into<String>,
        name: impl Into<String>,
        format: AnimationFormat,
        frame_count: u32,
        duration_ms: u32,
    ) -> Self {
        Self {
            action_id: action_id.into(),
            name: name.into(),
            format_type: format.as_str().to_string(),
            frame_count,
            duration_ms,
            ground_anchor_y: 236,
            visual_hook: None,
        }
    }

    pub fn with_anchor(mut self, anchor_y: i32) -> Self {
        self.ground_anchor_y = anchor_y;
        self
    }

    pub fn with_visual_hook(mut self, hook: ActionVisualHook) -> Self {
        self.visual_hook = Some(hook);
        self
    }
}

fn default_archetype_name() -> String {
    "STOIC_WANDERER".to_string()
}

fn default_category_name() -> String {
    "Companions".to_string()
}

/// Canonical metadata manifest for a registered companion shell.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShellManifest {
    pub id: String,
    pub name: String,
    pub date: String, // YYYY-MM-DD
    pub download_count: u64,
    pub theme: ThemeToken,
    pub bio: String,
    pub quote: String,
    pub personality_prompt: String,
    #[serde(default = "default_archetype_name")]
    pub default_archetype: String,
    #[serde(default)]
    pub special_action_name: String,
    #[serde(default = "default_category_name")]
    pub category: String,
    #[serde(default)]
    pub likes: Vec<String>,
    #[serde(default)]
    pub dislikes: Vec<String>,
    #[serde(default)]
    pub dialogue_triggers: HashMap<String, String>,
    pub actions: HashMap<String, ActionMetadata>,
    pub installed_recipes: Vec<String>,
}

impl ShellManifest {
    #[allow(clippy::too_many_arguments)]
    pub fn new(
        id: impl Into<String>,
        name: impl Into<String>,
        date: impl Into<String>,
        download_count: u64,
        theme: ThemeToken,
        bio: impl Into<String>,
        quote: impl Into<String>,
        personality_prompt: impl Into<String>,
    ) -> Self {
        Self {
            id: id.into(),
            name: name.into(),
            date: date.into(),
            download_count,
            theme,
            bio: bio.into(),
            quote: quote.into(),
            personality_prompt: personality_prompt.into(),
            default_archetype: default_archetype_name(),
            special_action_name: "Special".to_string(),
            category: default_category_name(),
            likes: Vec::new(),
            dislikes: Vec::new(),
            dialogue_triggers: HashMap::new(),
            actions: HashMap::new(),
            installed_recipes: Vec::new(),
        }
    }
}

use crate::error::RegistryError;
use std::fmt;

/// Strongly typed, structured identifier for a companion shell.
/// Decouples the origin pack ("builtin", "local", "store", etc.) from the character slug.
/// Enforces strict Windows path safety and CSS selector compatibility:
/// - Rejects invalid path characters: \, /, :, *, ?, ", <, >, |, control chars, NUL.
/// - Validates slug format: [a-z0-9][a-z0-9_-]{0,63}
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct ShellId {
    pub pack: String,
    pub slug: String,
}

impl ShellId {
    pub const BUILTIN_PACK: &'static str = "builtin";
    pub const LOCAL_PACK: &'static str = "local";

    pub fn new(pack: impl Into<String>, slug: impl Into<String>) -> Result<Self, RegistryError> {
        let clean_pack = Self::sanitize_component(&pack.into())?;
        let clean_slug = Self::sanitize_slug(&slug.into())?;
        Ok(Self {
            pack: clean_pack,
            slug: clean_slug,
        })
    }

    pub fn builtin(slug: impl Into<String>) -> Result<Self, RegistryError> {
        Self::new(Self::BUILTIN_PACK, slug)
    }

    /// Parse a compound string representation such as "builtin/ghostshell" or "ghostshell".
    /// If no slash is present, defaults to pack "builtin".
    pub fn parse(raw: &str) -> Result<Self, RegistryError> {
        let trimmed = raw.trim();
        if trimmed.is_empty() {
            return Err(RegistryError::InvalidId("Empty shell id".to_string()));
        }
        if let Some((pack, slug)) = trimmed.split_once('/') {
            Self::new(pack, slug)
        } else if let Some((pack, slug)) = trimmed.split_once(':') {
            Self::new(pack, slug)
        } else {
            Self::new(Self::BUILTIN_PACK, trimmed)
        }
    }

    /// Returns a canonical forward-slash separated key, e.g. "builtin/ghostshell"
    pub fn to_canonical_key(&self) -> String {
        format!("{}/{}", self.pack, self.slug)
    }

    /// Returns a Windows-safe relative filesystem path without colons or reserved characters
    pub fn to_relative_path(&self) -> std::path::PathBuf {
        std::path::PathBuf::from(&self.pack).join(&self.slug)
    }

    /// Returns a CSS-safe DOM class/identifier string, e.g. "shell-builtin--ghostshell"
    pub fn to_css_identifier(&self) -> String {
        format!("shell-{}--{}", self.pack, self.slug)
    }

    pub fn is_builtin(&self) -> bool {
        self.pack == Self::BUILTIN_PACK
    }

    /// Sanitize a component (pack or folder name) against Windows reserved characters and path traversal
    pub fn sanitize_component(raw: &str) -> Result<String, RegistryError> {
        let trimmed = raw.trim().to_ascii_lowercase();
        if trimmed.is_empty() {
            return Err(RegistryError::InvalidId(
                "Component name cannot be empty".to_string(),
            ));
        }
        // Check for path traversal or Windows invalid path characters:
        // \, /, :, *, ?, ", <, >, |, and control characters
        const BANNED_CHARS: &[char] = &['\\', '/', ':', '*', '?', '"', '<', '>', '|'];
        if trimmed.contains("..") {
            return Err(RegistryError::PathTraversal(trimmed));
        }
        if trimmed
            .chars()
            .any(|c| BANNED_CHARS.contains(&c) || c.is_control())
        {
            return Err(RegistryError::InvalidId(format!(
                "Component contains Windows invalid path characters: '{trimmed}'"
            )));
        }
        // Check trailing periods or spaces which Windows strips
        if trimmed.ends_with('.') || trimmed.ends_with(' ') {
            return Err(RegistryError::InvalidId(format!(
                "Component cannot end with dot or space on Windows: '{trimmed}'"
            )));
        }
        // Check Windows reserved DOS filenames
        const RESERVED_NAMES: &[&str] = &[
            "con", "prn", "aux", "nul", "com1", "com2", "com3", "com4", "com5", "com6", "com7",
            "com8", "com9", "lpt1", "lpt2", "lpt3", "lpt4", "lpt5", "lpt6", "lpt7", "lpt8", "lpt9",
        ];
        if RESERVED_NAMES.contains(&trimmed.as_str()) {
            return Err(RegistryError::InvalidId(format!(
                "Component matches Windows reserved device name: '{trimmed}'"
            )));
        }
        Ok(trimmed)
    }

    /// Sanitize and validate character slug adhering to [a-z0-9][a-z0-9_-]{0,63}
    pub fn sanitize_slug(raw: &str) -> Result<String, RegistryError> {
        let component = Self::sanitize_component(raw)?;
        if component.len() > 64 {
            return Err(RegistryError::InvalidId(format!(
                "Slug exceeds maximum length of 64 characters: '{component}'"
            )));
        }
        let first_char = component.chars().next().unwrap();
        if !first_char.is_ascii_alphanumeric() {
            return Err(RegistryError::InvalidId(format!(
                "Slug must begin with an ASCII alphanumeric character: '{component}'"
            )));
        }
        if !component
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
        {
            return Err(RegistryError::InvalidId(format!(
                "Slug must only contain alphanumeric characters, underscores, or hyphens: '{component}'"
            )));
        }
        Ok(component)
    }
}

impl fmt::Display for ShellId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}/{}", self.pack, self.slug)
    }
}
