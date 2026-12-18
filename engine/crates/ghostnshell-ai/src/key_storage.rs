use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::Path;

/// Supported Cloud AI Providers for GhostNShell 2.0.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum AiProvider {
    Gemini,
    Claude,
    OpenRouter,
    #[serde(rename = "chatgpt")]
    ChatGpt,
}

impl AiProvider {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Gemini => "gemini",
            Self::Claude => "claude",
            Self::OpenRouter => "openrouter",
            Self::ChatGpt => "chatgpt",
        }
    }

    pub fn from_str_loose(s: &str) -> Option<Self> {
        match s.to_lowercase().trim() {
            "gemini" | "google" => Some(Self::Gemini),
            "claude" | "anthropic" => Some(Self::Claude),
            "openrouter" | "or" => Some(Self::OpenRouter),
            "chatgpt" | "openai" | "gpt" => Some(Self::ChatGpt),
            _ => None,
        }
    }
}

/// 100% Local Multi-Provider API Key Storage.
/// Keys remain strictly on the user's local machine with ZERO cloud telemetry leaks.
pub struct KeyStorage {
    keys: RwLock<HashMap<AiProvider, String>>,
}

impl Default for KeyStorage {
    fn default() -> Self {
        Self::new()
    }
}

impl KeyStorage {
    pub fn new() -> Self {
        Self {
            keys: RwLock::new(HashMap::new()),
        }
    }

    /// Set an API key for a provider (empty/whitespace key clears the entry).
    pub fn set_key(&self, provider: AiProvider, key: impl Into<String>) {
        let key_str = key.into().trim().to_string();
        if key_str.is_empty() {
            self.keys.write().remove(&provider);
        } else {
            self.keys.write().insert(provider, key_str);
        }
    }

    /// Retrieve an API key for a provider if configured.
    pub fn get_key(&self, provider: AiProvider) -> Option<String> {
        self.keys
            .read()
            .get(&provider)
            .filter(|k| !k.trim().is_empty())
            .cloned()
    }

    /// Check if an API key is configured.
    pub fn has_key(&self, provider: AiProvider) -> bool {
        self.keys
            .read()
            .get(&provider)
            .map(|k| !k.trim().is_empty())
            .unwrap_or(false)
    }

    /// Remove a configured key for a provider.
    pub fn remove_key(&self, provider: AiProvider) -> bool {
        self.keys.write().remove(&provider).is_some()
    }

    /// Clear all configured keys.
    pub fn clear(&self) {
        self.keys.write().clear();
    }

    /// Get list of all currently configured providers.
    pub fn configured_providers(&self) -> Vec<AiProvider> {
        self.keys.read().keys().copied().collect()
    }

    /// Masked key for safe UI display (e.g. "AIzaSy...4xQ"), strictly char-safe for arbitrary UTF-8.
    pub fn get_masked_key(&self, provider: AiProvider) -> Option<String> {
        self.get_key(provider).map(|key| {
            let char_count = key.chars().count();
            if char_count <= 8 {
                "********".to_string()
            } else {
                let start: String = key.chars().take(4).collect();
                let end: String = key.chars().skip(char_count - 3).collect();
                format!("{}...{}", start, end)
            }
        })
    }

    /// Export local keys map to JSON string (local-only persistence).
    pub fn to_json(&self) -> Result<String, serde_json::Error> {
        let map = self.keys.read();
        serde_json::to_string_pretty(&*map)
    }

    /// Import local keys from JSON string.
    pub fn from_json(&self, json_str: &str) -> Result<(), serde_json::Error> {
        let parsed: HashMap<AiProvider, String> = serde_json::from_str(json_str)?;
        let mut map = self.keys.write();
        *map = parsed;
        Ok(())
    }

    /// Save keys securely to a local file path.
    pub fn save_to_file(&self, path: &Path) -> std::io::Result<()> {
        let json = self
            .to_json()
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
        if let Some(parent) = path.parent() {
            std::fs::create_dir_all(parent)?;
        }
        std::fs::write(path, json)
    }

    /// Load keys from a local file path.
    pub fn load_from_file(&self, path: &Path) -> std::io::Result<()> {
        if !path.exists() {
            return Ok(());
        }
        let content = std::fs::read_to_string(path)?;
        self.from_json(&content)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_key_storage_crud_and_masking() {
        let storage = KeyStorage::new();
        assert!(!storage.has_key(AiProvider::Gemini));

        storage.set_key(
            AiProvider::Gemini,
            "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
        );
        storage.set_key(
            AiProvider::Claude,
            "opaque-test-claude-fixture-9f8e7d6c5b4a3210",
        );
        storage.set_key(
            AiProvider::ChatGpt,
            "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
        );
        storage.set_key(
            AiProvider::OpenRouter,
            "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
        );

        assert!(storage.has_key(AiProvider::Gemini));
        assert_eq!(
            storage.get_key(AiProvider::Gemini).unwrap(),
            "opaque-live-credential-fixture-9f8e7d6c5b4a3210"
        );
        assert_eq!(
            storage.get_masked_key(AiProvider::Gemini).unwrap(),
            "opaq...210"
        );
        assert_eq!(
            storage.get_key(AiProvider::Claude).unwrap(),
            "opaque-test-claude-fixture-9f8e7d6c5b4a3210"
        );
        assert_eq!(
            storage.get_masked_key(AiProvider::Claude).unwrap(),
            "opaq...210"
        );

        let providers = storage.configured_providers();
        assert_eq!(providers.len(), 4);

        storage.remove_key(AiProvider::Claude);
        assert!(!storage.has_key(AiProvider::Claude));
        assert_eq!(storage.configured_providers().len(), 3);
    }

    #[test]
    fn test_key_storage_unicode_masking_no_panic() {
        let storage = KeyStorage::new();
        storage.set_key(AiProvider::Gemini, "🔑✨🌌🚀SecretUnicodeKey💎🔮🎯");
        let masked = storage
            .get_masked_key(AiProvider::Gemini)
            .expect("must mask unicode key");
        assert_eq!(masked, "🔑✨🌌🚀...💎🔮🎯");

        storage.set_key(AiProvider::Claude, "短キー🔑");
        assert_eq!(
            storage.get_masked_key(AiProvider::Claude).unwrap(),
            "********"
        );
    }

    #[test]
    fn test_key_storage_serialization() {
        let storage = KeyStorage::new();
        storage.set_key(AiProvider::Gemini, "key_gemini");
        storage.set_key(AiProvider::ChatGpt, "key_chatgpt");

        let json = storage.to_json().expect("JSON serialize");
        let storage2 = KeyStorage::new();
        storage2.from_json(&json).expect("JSON deserialize");

        assert_eq!(storage2.get_key(AiProvider::Gemini).unwrap(), "key_gemini");
        assert_eq!(
            storage2.get_key(AiProvider::ChatGpt).unwrap(),
            "key_chatgpt"
        );
        assert_eq!(storage2.get_key(AiProvider::Claude), None);
    }
}
