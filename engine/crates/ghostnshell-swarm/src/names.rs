use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Composite key for AI-settable character names: (ai_id, human_user_id).
#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct NameScopeKey {
    pub ai_id: String,
    pub human_user_id: String,
}

/// Thread-safe local persistent storage for AI-settable character names.
///
/// Scoped per `(ai_id, human_user_id)` without cloud reliance.
pub struct PersistentAiNamesService {
    store: RwLock<HashMap<NameScopeKey, String>>,
}

impl Default for PersistentAiNamesService {
    fn default() -> Self {
        Self::new()
    }
}

impl PersistentAiNamesService {
    pub fn new() -> Self {
        Self {
            store: RwLock::new(HashMap::new()),
        }
    }

    /// Set an AI character's nickname for a specific human user.
    pub fn set_name(
        &self,
        ai_id: impl Into<String>,
        human_user_id: impl Into<String>,
        nickname: impl Into<String>,
    ) {
        let key = NameScopeKey {
            ai_id: ai_id.into().trim().to_lowercase(),
            human_user_id: human_user_id.into().trim().to_string(),
        };
        let mut guard = self.store.write();
        guard.insert(key, nickname.into().trim().to_string());
    }

    /// Retrieve an AI character's nickname, falling back to `default_name`.
    pub fn get_name(&self, ai_id: &str, human_user_id: &str, default_name: &str) -> String {
        let key = NameScopeKey {
            ai_id: ai_id.trim().to_lowercase(),
            human_user_id: human_user_id.trim().to_string(),
        };
        let guard = self.store.read();
        guard
            .get(&key)
            .cloned()
            .unwrap_or_else(|| default_name.to_string())
    }

    /// Remove a custom nickname.
    pub fn remove_name(&self, ai_id: &str, human_user_id: &str) -> bool {
        let key = NameScopeKey {
            ai_id: ai_id.trim().to_lowercase(),
            human_user_id: human_user_id.trim().to_string(),
        };
        let mut guard = self.store.write();
        guard.remove(&key).is_some()
    }

    /// Export all stored nicknames as JSON string.
    pub fn export_json(&self) -> Result<String, serde_json::Error> {
        let guard = self.store.read();
        let entries: Vec<(NameScopeKey, String)> =
            guard.iter().map(|(k, v)| (k.clone(), v.clone())).collect();
        serde_json::to_string(&entries)
    }

    /// Import nicknames from JSON string.
    pub fn import_json(&self, json_str: &str) -> Result<usize, serde_json::Error> {
        let entries: Vec<(NameScopeKey, String)> = serde_json::from_str(json_str)?;
        let count = entries.len();
        let mut guard = self.store.write();
        for (k, v) in entries {
            guard.insert(k, v);
        }
        Ok(count)
    }
}
