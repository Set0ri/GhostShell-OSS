use crate::key_storage::{AiProvider, KeyStorage};
use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Model capability metadata.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ModelInfo {
    pub id: String,
    pub name: String,
    pub provider: AiProvider,
    pub context_length: u64,
    pub multimodal: bool,
    pub supports_tools: bool,
    pub description: String,
    #[serde(default)]
    pub input_price_per_m: Option<f64>,
    #[serde(default)]
    pub output_price_per_m: Option<f64>,
}

/// Filter criteria for model selection.
#[derive(Debug, Clone, Default)]
pub struct ModelFilter {
    pub min_context: Option<u64>,
    pub requires_multimodal: Option<bool>,
    pub requires_tools: Option<bool>,
}

impl ModelFilter {
    pub fn matches(&self, model: &ModelInfo) -> bool {
        if let Some(min_ctx) = self.min_context {
            if model.context_length < min_ctx {
                return false;
            }
        }
        if let Some(req_multi) = self.requires_multimodal {
            if req_multi && !model.multimodal {
                return false;
            }
        }
        if let Some(req_tools) = self.requires_tools {
            if req_tools && !model.supports_tools {
                return false;
            }
        }
        true
    }
}

/// Cached provider model discovery entry.
#[derive(Debug, Clone)]
struct CachedDiscovery {
    timestamp_secs: u64,
    models: Vec<ModelInfo>,
}

/// 24-Hour Cache Duration in Seconds (86,400s).
pub const MODEL_CACHE_TTL_SECS: u64 = 86_400;

/// Dynamic AI Model Hub & Discovery Engine.
pub struct DynamicAiModelHub {
    cache: RwLock<HashMap<AiProvider, CachedDiscovery>>,
    aliases: RwLock<HashMap<String, String>>,
}

impl Default for DynamicAiModelHub {
    fn default() -> Self {
        Self::new()
    }
}

impl DynamicAiModelHub {
    pub fn new() -> Self {
        let mut aliases = HashMap::new();
        // Standard convenience aliases
        aliases.insert("gemini-flash".to_string(), "gemini-1.5-flash".to_string());
        aliases.insert("gemini-pro".to_string(), "gemini-1.5-pro".to_string());
        aliases.insert("sonnet".to_string(), "claude-3-5-sonnet".to_string());
        aliases.insert("haiku".to_string(), "claude-3-haiku".to_string());
        aliases.insert("gpt4".to_string(), "gpt-4o".to_string());
        aliases.insert("gpt-mini".to_string(), "gpt-4o-mini".to_string());
        aliases.insert("auto".to_string(), "openrouter/auto".to_string());

        Self {
            cache: RwLock::new(HashMap::new()),
            aliases: RwLock::new(aliases),
        }
    }

    /// Resolve an alias or model name to its canonical model ID.
    pub fn resolve_alias(&self, name_or_alias: &str) -> String {
        let key = name_or_alias.trim().to_lowercase();
        if let Some(canonical) = self.aliases.read().get(&key) {
            canonical.clone()
        } else {
            name_or_alias.trim().to_string()
        }
    }

    /// Register a custom model alias.
    pub fn register_alias(&self, alias: impl Into<String>, canonical_id: impl Into<String>) {
        self.aliases
            .write()
            .insert(alias.into().to_lowercase(), canonical_id.into());
    }

    /// Fetch available models for a provider, validating API key presence, querying live `/models`
    /// when a real credential (or custom endpoint) is configured, falling back cleanly when offline,
    /// and caching results for 24h (`86,400s`).
    pub fn fetch_models_for_provider(
        &self,
        provider: AiProvider,
        key_storage: &KeyStorage,
        current_time_secs: u64,
    ) -> Result<Vec<ModelInfo>, String> {
        self.fetch_models_for_provider_with_endpoint(provider, key_storage, current_time_secs, None)
    }

    pub fn fetch_models_for_provider_with_endpoint(
        &self,
        provider: AiProvider,
        key_storage: &KeyStorage,
        current_time_secs: u64,
        explicit_endpoint: Option<&str>,
    ) -> Result<Vec<ModelInfo>, String> {
        let Some(api_key) = key_storage.get_key(provider) else {
            return Err(format!(
                "No API key configured for provider: {}",
                provider.as_str()
            ));
        };
        let explicit_ep = explicit_endpoint.map(str::trim).filter(|s| !s.is_empty());

        if explicit_ep.is_none() {
            let cache_read = self.cache.read();
            if let Some(cached) = cache_read.get(&provider) {
                if current_time_secs.saturating_sub(cached.timestamp_secs) < MODEL_CACHE_TTL_SECS {
                    return Ok(cached.models.clone());
                }
            }
        }

        let env_ep = std::env::var("GHOSTNSHELL_MODELS_ENDPOINT")
            .ok()
            .filter(|s| !s.trim().is_empty());
        let resolved_ep = explicit_ep.or(env_ep.as_deref());

        let discovered = if resolved_ep.is_some() || Self::should_query_live_endpoint(&api_key) {
            Self::fetch_live_models_via_http(provider, &api_key, resolved_ep)
                .filter(|list| !list.is_empty())
                .unwrap_or_else(|| Self::discover_models_from_provider(provider))
        } else {
            Self::discover_models_from_provider(provider)
        };

        // Store in cache
        {
            let mut cache_write = self.cache.write();
            cache_write.insert(
                provider,
                CachedDiscovery {
                    timestamp_secs: current_time_secs,
                    models: discovered.clone(),
                },
            );
        }

        Ok(discovered)
    }

    fn should_query_live_endpoint(api_key: &str) -> bool {
        let trimmed = api_key.trim();
        if trimmed.len() < 20 || !trimmed.is_ascii() {
            return false;
        }
        let lower = trimmed.to_ascii_lowercase();
        if lower.starts_with("test_")
            || lower.starts_with("aizasytest")
            || lower.starts_with("sk-test")
            || lower.starts_with("sk-ant-test")
            || lower.starts_with("sk-or-test")
            || lower.starts_with("gns-test")
            || lower.contains("livetest")
            || lower.contains("dummy")
            || lower.contains("mock")
            || lower.contains("fake")
            || lower.contains("unicode")
        {
            return false;
        }
        std::env::var("GHOSTNSHELL_OFFLINE_ONLY")
            .map(|v| v != "1" && !v.eq_ignore_ascii_case("true"))
            .unwrap_or(true)
            && std::env::var("GHOSTNSHELL_OFFLINE")
                .map(|v| v != "1" && !v.eq_ignore_ascii_case("true"))
                .unwrap_or(true)
    }

    /// Queries the live provider `/models` HTTPS endpoint using pure-Rust TLS (`ureq` + `rustls`,
    /// zero OpenSSL / zero external `curl` binary — safe on Android JNI, Windows, macOS, and Linux)
    /// and parses standard Gemini (`models[]`) and OpenAI/Anthropic/OpenRouter (`data[]`) JSON schemas.
    #[cfg(not(target_arch = "wasm32"))]
    pub fn fetch_live_models_via_http(
        provider: AiProvider,
        api_key: &str,
        endpoint_override: Option<&str>,
    ) -> Option<Vec<ModelInfo>> {
        use std::io::Read;
        use std::time::Duration;

        const MAX_RESPONSE_BYTES: usize = 16 * 1024 * 1024;
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(Duration::from_secs(3))
            .timeout_read(Duration::from_secs(6))
            .timeout(Duration::from_secs(8))
            .build();

        let req = match (provider, endpoint_override) {
            (_, Some(custom_url)) => agent
                .get(custom_url)
                .set("Authorization", &format!("Bearer {}", api_key))
                .set("Accept", "application/json"),
            (AiProvider::Gemini, None) => agent
                .get(&format!(
                    "https://generativelanguage.googleapis.com/v1beta/models?key={}",
                    api_key
                ))
                .set("Accept", "application/json"),
            (AiProvider::Claude, None) => agent
                .get("https://api.anthropic.com/v1/models")
                .set("x-api-key", api_key)
                .set("anthropic-version", "2023-06-01")
                .set("Accept", "application/json"),
            (AiProvider::OpenRouter, None) => agent
                .get("https://openrouter.ai/api/v1/models")
                .set("Authorization", &format!("Bearer {}", api_key))
                .set("Accept", "application/json"),
            (AiProvider::ChatGpt, None) => agent
                .get("https://api.openai.com/v1/models")
                .set("Authorization", &format!("Bearer {}", api_key))
                .set("Accept", "application/json"),
        };

        let resp = req.call().ok()?;
        if resp.status() >= 400 {
            return None;
        }
        let mut body = Vec::new();
        resp.into_reader()
            .take(MAX_RESPONSE_BYTES as u64)
            .read_to_end(&mut body)
            .ok()?;
        Self::parse_provider_models_json(provider, &body)
    }

    #[cfg(target_arch = "wasm32")]
    pub fn fetch_live_models_via_http(
        _provider: AiProvider,
        _api_key: &str,
        _endpoint_override: Option<&str>,
    ) -> Option<Vec<ModelInfo>> {
        None
    }

    #[cfg(test)]
    pub(crate) fn run_command_stdout_bounded(
        cmd: &mut std::process::Command,
        timeout_ms: u64,
    ) -> Option<Vec<u8>> {
        use std::io::Read;
        use std::process::Stdio;
        use std::time::{Duration, Instant};

        const MAX_STDOUT_BYTES: usize = 16 * 1024 * 1024;
        cmd.stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        let mut child = cmd.spawn().ok()?;
        let mut stdout_pipe = child.stdout.take()?;
        let (tx, rx) = std::sync::mpsc::sync_channel::<Vec<u8>>(1);
        std::thread::spawn(move || {
            let mut buf = Vec::new();
            let mut chunk = [0u8; 8192];
            while let Ok(n) = stdout_pipe.read(&mut chunk) {
                if n == 0 {
                    break;
                }
                let rem = MAX_STDOUT_BYTES.saturating_sub(buf.len());
                if rem > 0 {
                    buf.extend_from_slice(&chunk[..n.min(rem)]);
                }
            }
            let _ = tx.send(buf);
        });

        let deadline = Instant::now() + Duration::from_millis(timeout_ms);
        loop {
            match child.try_wait() {
                Ok(Some(status)) => {
                    if !status.success() {
                        return None;
                    }
                    let wait_rem = deadline
                        .saturating_duration_since(Instant::now())
                        .max(Duration::from_millis(25));
                    return rx.recv_timeout(wait_rem).ok();
                }
                Ok(None) => {
                    if Instant::now() >= deadline {
                        let _ = child.kill();
                        let _ = child.wait();
                        return None;
                    }
                    std::thread::sleep(Duration::from_millis(10));
                }
                Err(_) => {
                    let _ = child.kill();
                    let _ = child.wait();
                    return None;
                }
            }
        }
    }

    /// Parses live JSON `/models` responses from Gemini (`models[]`) or Anthropic/OpenRouter/OpenAI (`data[]`).
    pub fn parse_provider_models_json(
        provider: AiProvider,
        payload: &[u8],
    ) -> Option<Vec<ModelInfo>> {
        let root: serde_json::Value = serde_json::from_slice(payload).ok()?;
        let mut parsed = Vec::new();

        if let Some(arr) = root.get("models").and_then(|v| v.as_array()) {
            for item in arr {
                let raw_name = item.get("name").and_then(|v| v.as_str()).unwrap_or("");
                let id = raw_name.trim_start_matches("models/").trim();
                if id.is_empty() {
                    continue;
                }
                if let Some(methods) = item
                    .get("supportedGenerationMethods")
                    .and_then(|v| v.as_array())
                {
                    let supports_gen = methods
                        .iter()
                        .any(|m| m.as_str() == Some("generateContent"));
                    if !supports_gen {
                        continue;
                    }
                }
                let display = item
                    .get("displayName")
                    .and_then(|v| v.as_str())
                    .unwrap_or(id);
                let ctx = item
                    .get("inputTokenLimit")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1_048_576);
                let desc = item
                    .get("description")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Discovered via live Gemini /models API");
                let input_price_per_m = item.get("inputPricePerM").and_then(Self::parse_f64_val);
                let output_price_per_m = item.get("outputPricePerM").and_then(Self::parse_f64_val);
                parsed.push(ModelInfo {
                    id: id.to_string(),
                    name: display.to_string(),
                    provider,
                    context_length: ctx,
                    multimodal: true,
                    supports_tools: true,
                    description: desc.to_string(),
                    input_price_per_m,
                    output_price_per_m,
                });
            }
        } else if let Some(arr) = root.get("data").and_then(|v| v.as_array()) {
            for item in arr {
                let id = item.get("id").and_then(|v| v.as_str()).unwrap_or("").trim();
                if id.is_empty() {
                    continue;
                }
                let display = item
                    .get("name")
                    .or_else(|| item.get("display_name"))
                    .and_then(|v| v.as_str())
                    .unwrap_or(id);
                let ctx = item
                    .get("context_length")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(128_000);
                let desc = item
                    .get("description")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Discovered via live provider /models API");
                let (input_price_per_m, output_price_per_m) = Self::extract_data_pricing(item);
                parsed.push(ModelInfo {
                    id: id.to_string(),
                    name: display.to_string(),
                    provider,
                    context_length: ctx,
                    multimodal: true,
                    supports_tools: true,
                    description: desc.to_string(),
                    input_price_per_m,
                    output_price_per_m,
                });
            }
        }

        if parsed.is_empty() {
            None
        } else {
            Some(parsed)
        }
    }

    fn parse_f64_val(v: &serde_json::Value) -> Option<f64> {
        v.as_f64()
            .or_else(|| v.as_str().and_then(|s| s.trim().parse::<f64>().ok()))
            .filter(|n| n.is_finite() && *n >= 0.0)
    }

    fn scale_per_token_to_per_m(per_token_usd: f64) -> Option<f64> {
        let per_m = per_token_usd * 1_000_000.0;
        if !per_m.is_finite() || per_m < 0.0 {
            return None;
        }
        let rounded = (per_m * 1e6).round() / 1e6;
        Some(if rounded.is_finite() { rounded } else { per_m })
    }

    fn extract_data_pricing(item: &serde_json::Value) -> (Option<f64>, Option<f64>) {
        let pricing = item.get("pricing");
        let in_m = pricing
            .and_then(|p| p.get("input_per_m"))
            .and_then(Self::parse_f64_val)
            .or_else(|| item.get("input_per_m").and_then(Self::parse_f64_val))
            .or_else(|| {
                pricing
                    .and_then(|p| p.get("prompt"))
                    .and_then(Self::parse_f64_val)
                    .and_then(Self::scale_per_token_to_per_m)
            });
        let out_m = pricing
            .and_then(|p| p.get("output_per_m"))
            .and_then(Self::parse_f64_val)
            .or_else(|| item.get("output_per_m").and_then(Self::parse_f64_val))
            .or_else(|| {
                pricing
                    .and_then(|p| p.get("completion"))
                    .and_then(Self::parse_f64_val)
                    .and_then(Self::scale_per_token_to_per_m)
            });
        (in_m, out_m)
    }

    /// Filter discovered models based on capabilities.
    pub fn filter_models(&self, models: &[ModelInfo], filter: &ModelFilter) -> Vec<ModelInfo> {
        models
            .iter()
            .filter(|m| filter.matches(m))
            .cloned()
            .collect()
    }

    /// Clear discovery cache for a provider (or all if None).
    pub fn invalidate_cache(&self, provider: Option<AiProvider>) {
        let mut cache_write = self.cache.write();
        if let Some(p) = provider {
            cache_write.remove(&p);
        } else {
            cache_write.clear();
        }
    }

    /// Check if cache is fresh for a provider at given timestamp.
    pub fn is_cache_valid(&self, provider: AiProvider, current_time_secs: u64) -> bool {
        let cache_read = self.cache.read();
        if let Some(cached) = cache_read.get(&provider) {
            current_time_secs.saturating_sub(cached.timestamp_secs) < MODEL_CACHE_TTL_SECS
        } else {
            false
        }
    }

    fn discover_models_from_provider(provider: AiProvider) -> Vec<ModelInfo> {
        match provider {
            AiProvider::Gemini => vec![
                ModelInfo {
                    id: "gemini-1.5-flash".to_string(),
                    name: "Gemini 1.5 Flash".to_string(),
                    provider: AiProvider::Gemini,
                    context_length: 1_048_576,
                    multimodal: true,
                    supports_tools: true,
                    description: "High-speed multimodal flagship for companion dialogue"
                        .to_string(),
                    input_price_per_m: Some(0.075),
                    output_price_per_m: Some(0.30),
                },
                ModelInfo {
                    id: "gemini-1.5-pro".to_string(),
                    name: "Gemini 1.5 Pro".to_string(),
                    provider: AiProvider::Gemini,
                    context_length: 2_097_152,
                    multimodal: true,
                    supports_tools: true,
                    description: "Ultra-long context 2M token model for complex agentic tasks"
                        .to_string(),
                    input_price_per_m: Some(3.50),
                    output_price_per_m: Some(10.50),
                },
            ],
            AiProvider::Claude => vec![
                ModelInfo {
                    id: "claude-3-5-sonnet".to_string(),
                    name: "Claude 3.5 Sonnet".to_string(),
                    provider: AiProvider::Claude,
                    context_length: 200_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "Most intelligent model from Anthropic with excellent nuance"
                        .to_string(),
                    input_price_per_m: Some(3.00),
                    output_price_per_m: Some(15.00),
                },
                ModelInfo {
                    id: "claude-3-haiku".to_string(),
                    name: "Claude 3 Haiku".to_string(),
                    provider: AiProvider::Claude,
                    context_length: 200_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "Fast and lightweight Anthropic model".to_string(),
                    input_price_per_m: Some(0.25),
                    output_price_per_m: Some(1.25),
                },
            ],
            AiProvider::ChatGpt => vec![
                ModelInfo {
                    id: "gpt-4o".to_string(),
                    name: "GPT-4o".to_string(),
                    provider: AiProvider::ChatGpt,
                    context_length: 128_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "OpenAI flagship omni model".to_string(),
                    input_price_per_m: Some(5.00),
                    output_price_per_m: Some(15.00),
                },
                ModelInfo {
                    id: "gpt-4o-mini".to_string(),
                    name: "GPT-4o Mini".to_string(),
                    provider: AiProvider::ChatGpt,
                    context_length: 128_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "Fast, cost-efficient small model from OpenAI".to_string(),
                    input_price_per_m: Some(0.15),
                    output_price_per_m: Some(0.60),
                },
            ],
            AiProvider::OpenRouter => vec![
                ModelInfo {
                    id: "openrouter/auto".to_string(),
                    name: "OpenRouter Auto Router".to_string(),
                    provider: AiProvider::OpenRouter,
                    context_length: 128_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "Dynamically routes to optimal model".to_string(),
                    input_price_per_m: Some(1.00),
                    output_price_per_m: Some(2.00),
                },
                ModelInfo {
                    id: "anthropic/claude-3.5-sonnet".to_string(),
                    name: "Claude 3.5 Sonnet (OpenRouter)".to_string(),
                    provider: AiProvider::OpenRouter,
                    context_length: 200_000,
                    multimodal: true,
                    supports_tools: true,
                    description: "Sonnet routed through OpenRouter".to_string(),
                    input_price_per_m: Some(3.00),
                    output_price_per_m: Some(15.00),
                },
            ],
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_dynamic_model_hub_discovery_and_cache() {
        let hub = DynamicAiModelHub::new();
        let keys = KeyStorage::new();

        // Error if no key
        assert!(hub
            .fetch_models_for_provider(AiProvider::Gemini, &keys, 1000)
            .is_err());

        // Set key
        keys.set_key(AiProvider::Gemini, "test_gemini_key");
        let t0 = 1000u64;
        let models = hub
            .fetch_models_for_provider(AiProvider::Gemini, &keys, t0)
            .expect("Discovery ok");
        assert_eq!(models.len(), 2);
        assert_eq!(models[0].id, "gemini-1.5-flash");

        // Cache valid within 24h
        assert!(hub.is_cache_valid(AiProvider::Gemini, t0 + 3600));
        let models_cached = hub
            .fetch_models_for_provider(AiProvider::Gemini, &keys, t0 + 3600)
            .unwrap();
        assert_eq!(models, models_cached);

        // Cache expired after 86,400s
        assert!(!hub.is_cache_valid(AiProvider::Gemini, t0 + 86401));
    }

    #[test]
    fn test_live_http_models_endpoint_discovery_and_schema_parsing() {
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").expect("bind ephemeral port");
        let addr = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut req_buf = [0u8; 1024];
                let _ = stream.read(&mut req_buf);
                let body = r#"{"data":[{"id":"anthropic/claude-3.5-sonnet","name":"Claude 3.5 Sonnet Live","context_length":200000},{"id":"google/gemini-2.5-flash","name":"Gemini 2.5 Flash Live","context_length":1048576}]}"#;
                let resp = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                    body.len(),
                    body
                );
                let _ = stream.write_all(resp.as_bytes());
                let _ = stream.flush();
            }
        });

        let url = format!("http://127.0.0.1:{}/v1/models", addr.port());
        let discovered = DynamicAiModelHub::fetch_live_models_via_http(
            AiProvider::OpenRouter,
            "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
            Some(&url),
        )
        .expect("live HTTP /models should parse");
        let _ = server.join();
        assert_eq!(discovered.len(), 2);
        assert_eq!(discovered[0].id, "anthropic/claude-3.5-sonnet");
        assert_eq!(discovered[1].id, "google/gemini-2.5-flash");
        assert_eq!(discovered[1].context_length, 1_048_576);
    }

    #[test]
    fn test_model_alias_resolution() {
        let hub = DynamicAiModelHub::new();
        assert_eq!(hub.resolve_alias("gemini-flash"), "gemini-1.5-flash");
        assert_eq!(hub.resolve_alias("sonnet"), "claude-3-5-sonnet");
        assert_eq!(hub.resolve_alias("gpt4"), "gpt-4o");
        assert_eq!(hub.resolve_alias("auto"), "openrouter/auto");
        assert_eq!(hub.resolve_alias("custom-model"), "custom-model");
    }

    #[test]
    fn test_capability_filtering() {
        let hub = DynamicAiModelHub::new();
        let keys = KeyStorage::new();
        keys.set_key(AiProvider::Gemini, "key");
        let models = hub
            .fetch_models_for_provider(AiProvider::Gemini, &keys, 1000)
            .unwrap();

        let filter_2m = ModelFilter {
            min_context: Some(2_000_000),
            requires_multimodal: Some(true),
            requires_tools: Some(true),
        };
        let filtered = hub.filter_models(&models, &filter_2m);
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].id, "gemini-1.5-pro");
    }

    #[test]
    fn test_openrouter_and_gemini_live_pricing_parsing() {
        let or_json = br#"{
            "data": [{
                "id": "openai/gpt-4o-mini",
                "name": "GPT-4o Mini",
                "context_length": 128000,
                "pricing": { "prompt": "0.00000015", "completion": "0.0000006" }
            }]
        }"#;
        let parsed = DynamicAiModelHub::parse_provider_models_json(AiProvider::OpenRouter, or_json)
            .expect("parse OpenRouter pricing");
        assert_eq!(parsed.len(), 1);
        assert_eq!(parsed[0].input_price_per_m, Some(0.15));
        assert_eq!(parsed[0].output_price_per_m, Some(0.60));

        let gem_json = br#"{
            "models": [
                { "name": "models/gemini-1.5-flash", "inputPricePerM": 0.075, "outputPricePerM": 0.30 },
                { "name": "models/gemini-exp" }
            ]
        }"#;
        let g_parsed = DynamicAiModelHub::parse_provider_models_json(AiProvider::Gemini, gem_json)
            .expect("parse Gemini pricing");
        assert_eq!(g_parsed[0].input_price_per_m, Some(0.075));
        assert_eq!(g_parsed[0].output_price_per_m, Some(0.30));
        assert_eq!(g_parsed[1].input_price_per_m, None);
        assert_eq!(g_parsed[1].output_price_per_m, None);
    }

    #[test]
    fn test_pricing_adversarial_edge_cases_and_bounded_curl_timeout() {
        let adv_json = br#"{
            "data": [
                { "id": "openrouter/auto", "pricing": { "prompt": "-1", "completion": "-1" } },
                { "id": "evil/overflow", "pricing": { "prompt": "1e305", "completion": "1e300" } },
                { "id": "fallback/null", "input_per_m": 0.25, "output_per_m": 1.25, "pricing": { "input_per_m": null, "output_per_m": null } }
            ]
        }"#;
        let parsed =
            DynamicAiModelHub::parse_provider_models_json(AiProvider::OpenRouter, adv_json)
                .expect("parse adversarial pricing");
        assert_eq!(parsed[0].input_price_per_m, None);
        assert_eq!(parsed[0].output_price_per_m, None);
        assert_eq!(
            parsed[1].input_price_per_m, None,
            "1e305 * 1e6 must not produce Some(inf)"
        );
        assert_eq!(
            parsed[1].output_price_per_m,
            Some(1e306),
            "finite high value must not overflow via *1e6 rounding"
        );
        assert_eq!(parsed[2].input_price_per_m, Some(0.25));
        assert_eq!(parsed[2].output_price_per_m, Some(1.25));

        let mut slow = if cfg!(target_os = "windows") {
            let mut c = std::process::Command::new("ping.exe");
            c.args(["-n", "10", "127.0.0.1"]);
            c
        } else {
            let mut c = std::process::Command::new("sleep");
            c.arg("10");
            c
        };
        let t0 = std::time::Instant::now();
        assert!(DynamicAiModelHub::run_command_stdout_bounded(&mut slow, 80).is_none());
        assert!(t0.elapsed() < std::time::Duration::from_secs(3));
    }
}
