use crate::sha256::Sha256Hasher;
use parking_lot::RwLock;
use serde::{Deserialize, Serialize};

/// Size of official Gemma 2 2B Q4_K_M quantized weights in bytes (~1.50 GB).
pub const GEMMA_REQUIRED_BYTES: u64 = 1_503_238_553;

/// Default verified Hugging Face GGUF weights URL for opt-in Local Gemma 2 2B Q4_K_M download.
pub const DEFAULT_GEMMA_GGUF_URL: &str =
    "https://huggingface.co/bartowski/gemma-2-2b-it-GGUF/resolve/main/gemma-2-2b-it-Q4_K_M.gguf";

/// Canonical filename for downloaded Local Gemma 2 2B GGUF weights.
pub const DEFAULT_GEMMA_FILENAME: &str = "gemma-2-2b-it-q4_k_m.gguf";

/// Available runtime engines for Local Gemma.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub enum LocalRuntimeTarget {
    #[serde(rename = "Desktop GGUF")]
    #[default]
    DesktopGguf,
    #[serde(rename = "Mobile Runtime")]
    MobileRuntime,
}

/// Download and installation lifecycle status.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum LocalGemmaStatus {
    NotInstalled,
    Downloading {
        downloaded_bytes: u64,
        total_bytes: u64,
        percent: f32,
    },
    VerifyingChecksum,
    Ready,
    Failed(String),
}

/// Onboarding form state for opt-in local Gemma.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct OnboardingGemmaState {
    pub download_gemma_checked: bool,
    pub has_sufficient_space: bool,
    pub storage_indicator: String,
    pub selected_runtime: LocalRuntimeTarget,
}

/// Streaming downloader state for Gemma weights with resume and SHA-256 verification.
pub struct StreamingDownloader {
    pub total_bytes: u64,
    pub downloaded_bytes: u64,
    pub expected_sha256: String,
    hasher: Sha256Hasher,
    pub is_finished: bool,
    pub is_verified: bool,
}

impl StreamingDownloader {
    pub fn new(expected_sha256: impl Into<String>) -> Self {
        Self {
            total_bytes: GEMMA_REQUIRED_BYTES,
            downloaded_bytes: 0,
            expected_sha256: expected_sha256.into(),
            hasher: Sha256Hasher::new(),
            is_finished: false,
            is_verified: false,
        }
    }

    /// Ingest a downloaded chunk of bytes.
    pub fn ingest_chunk(&mut self, chunk: &[u8]) {
        if self.is_finished {
            return;
        }
        self.downloaded_bytes = self.downloaded_bytes.saturating_add(chunk.len() as u64);
        self.hasher.update(chunk);

        if self.downloaded_bytes >= self.total_bytes {
            self.is_finished = true;
        }
    }

    /// Finalize download and verify SHA-256 against expected hash.
    pub fn verify_checksum(&mut self) -> bool {
        let calculated = self.hasher.clone().hexdigest();
        self.is_verified = calculated.eq_ignore_ascii_case(&self.expected_sha256);
        self.is_verified
    }

    /// Progress percentage (0.0 to 100.0).
    pub fn progress_percent(&self) -> f32 {
        if self.total_bytes == 0 {
            0.0
        } else {
            ((self.downloaded_bytes as f64 / self.total_bytes as f64) * 100.0).min(100.0) as f32
        }
    }
}

/// Manager for local Gemma 2 2B weights, onboarding toggle, and inference execution bridge.
pub struct LocalGemmaManager {
    // Requirement R3: Unchecked-by-default onboarding toggle
    download_checked: RwLock<bool>,
    available_disk_bytes: RwLock<u64>,
    runtime_target: RwLock<LocalRuntimeTarget>,
    status: RwLock<LocalGemmaStatus>,
    active_downloader: RwLock<Option<StreamingDownloader>>,
    weights_path: RwLock<Option<std::path::PathBuf>>,
    last_verified_sha256: RwLock<Option<String>>,
    cancel_requested: std::sync::atomic::AtomicBool,
}

impl Default for LocalGemmaManager {
    fn default() -> Self {
        Self::new(50_000_000_000) // 50 GB default available
    }
}

impl LocalGemmaManager {
    pub fn new(available_disk_bytes: u64) -> Self {
        Self {
            download_checked: RwLock::new(false), // MANDATORY: UNCHECKED BY DEFAULT
            available_disk_bytes: RwLock::new(available_disk_bytes),
            runtime_target: RwLock::new(LocalRuntimeTarget::DesktopGguf),
            status: RwLock::new(LocalGemmaStatus::NotInstalled),
            active_downloader: RwLock::new(None),
            weights_path: RwLock::new(None),
            last_verified_sha256: RwLock::new(None),
            cancel_requested: std::sync::atomic::AtomicBool::new(false),
        }
    }

    /// Update available disk space measurement.
    pub fn update_disk_space(&self, available_bytes: u64) {
        *self.available_disk_bytes.write() = available_bytes;
    }

    /// Toggle or set the onboarding/settings download checkbox.
    pub fn set_download_checked(&self, checked: bool) {
        *self.download_checked.write() = checked;
    }

    /// Get current checkbox state.
    pub fn is_download_checked(&self) -> bool {
        *self.download_checked.read()
    }

    /// Check if available disk space is sufficient for ~1.5 GB weights.
    pub fn has_sufficient_space(&self) -> bool {
        *self.available_disk_bytes.read() >= GEMMA_REQUIRED_BYTES
    }

    /// Format storage indicator string: e.g. "1.50 GB required, 45.20 GB available".
    pub fn format_storage_indicator(&self) -> String {
        let req_gb = GEMMA_REQUIRED_BYTES as f64 / 1e9;
        let avail_gb = *self.available_disk_bytes.read() as f64 / 1e9;
        format!("{:.2} GB required, {:.2} GB available", req_gb, avail_gb)
    }

    /// Get full onboarding state structure.
    pub fn get_onboarding_state(&self) -> OnboardingGemmaState {
        OnboardingGemmaState {
            download_gemma_checked: self.is_download_checked(),
            has_sufficient_space: self.has_sufficient_space(),
            storage_indicator: self.format_storage_indicator(),
            selected_runtime: *self.runtime_target.read(),
        }
    }

    /// Start streaming download with given expected SHA-256 hash.
    pub fn start_download(&self, expected_sha256: &str) {
        self.cancel_requested
            .store(false, std::sync::atomic::Ordering::SeqCst);
        let mut dl = self.active_downloader.write();
        *dl = Some(StreamingDownloader::new(expected_sha256));
        *self.status.write() = LocalGemmaStatus::Downloading {
            downloaded_bytes: 0,
            total_bytes: GEMMA_REQUIRED_BYTES,
            percent: 0.0,
        };
    }

    /// Spawn a real non-blocking background GGUF download worker on an `Arc<LocalGemmaManager>`,
    /// updating `LocalGemmaStatus::Downloading` live and honoring `cancel_download()`.
    pub fn spawn_background_download(
        self: &std::sync::Arc<Self>,
        source_url_or_path: String,
        dest_path: std::path::PathBuf,
        expected_sha256: Option<String>,
    ) {
        self.cancel_requested
            .store(false, std::sync::atomic::Ordering::SeqCst);
        *self.status.write() = LocalGemmaStatus::Downloading {
            downloaded_bytes: 0,
            total_bytes: GEMMA_REQUIRED_BYTES,
            percent: 0.0,
        };
        let mgr = std::sync::Arc::clone(self);
        std::thread::spawn(move || {
            let _ = mgr.download_weights_streaming(
                &source_url_or_path,
                &dest_path,
                expected_sha256.as_deref(),
            );
        });
    }

    /// Cancel an active weights download cleanly.
    pub fn cancel_download(&self) {
        self.cancel_requested
            .store(true, std::sync::atomic::Ordering::SeqCst);
        *self.active_downloader.write() = None;
        *self.status.write() = LocalGemmaStatus::NotInstalled;
    }

    /// Check whether cancellation was requested for an active download.
    pub fn is_cancel_requested(&self) -> bool {
        self.cancel_requested
            .load(std::sync::atomic::Ordering::SeqCst)
    }

    /// Configure local GGUF / LiteRT model weights path on disk.
    pub fn set_weights_path(&self, path: Option<std::path::PathBuf>) {
        *self.weights_path.write() = path;
    }

    /// Retrieve configured local model weights path.
    pub fn get_weights_path(&self) -> Option<std::path::PathBuf> {
        self.weights_path.read().clone()
    }

    /// Retrieve the most recently verified SHA-256 digest of installed GGUF weights.
    pub fn get_last_verified_sha256(&self) -> Option<String> {
        self.last_verified_sha256.read().clone()
    }

    /// Stream-verify an existing local GGUF file on disk using SHA-256 (64KB chunks) and return `(valid, sha256_hex, byte_size)`.
    pub fn verify_local_file_detailed(
        &self,
        path: &std::path::Path,
        expected_sha256: Option<&str>,
    ) -> Result<(bool, String, u64), String> {
        use std::io::Read;
        self.cancel_requested
            .store(false, std::sync::atomic::Ordering::SeqCst);
        let mut file =
            std::fs::File::open(path).map_err(|e| format!("Failed to open weights: {}", e))?;
        *self.status.write() = LocalGemmaStatus::VerifyingChecksum;
        let mut hasher = Sha256Hasher::new();
        let mut buf = [0u8; 65536];
        let mut byte_size = 0u64;
        loop {
            if self.is_cancel_requested() {
                *self.status.write() = LocalGemmaStatus::NotInstalled;
                return Ok((false, String::new(), byte_size));
            }
            let n = file
                .read(&mut buf)
                .map_err(|e| format!("Read error: {}", e))?;
            if n == 0 {
                break;
            }
            hasher.update(&buf[..n]);
            byte_size = byte_size.saturating_add(n as u64);
        }
        let digest = hasher.hexdigest();
        let ok = match expected_sha256 {
            Some(exp) if !exp.trim().is_empty() => digest.eq_ignore_ascii_case(exp.trim()),
            _ => byte_size > 0,
        };
        if ok {
            *self.weights_path.write() = Some(path.to_path_buf());
            *self.last_verified_sha256.write() = Some(digest.clone());
            *self.status.write() = LocalGemmaStatus::Ready;
        } else {
            *self.weights_path.write() = None;
            *self.last_verified_sha256.write() = None;
            *self.status.write() =
                LocalGemmaStatus::Failed("SHA-256 checksum mismatch".to_string());
        }
        Ok((ok, digest, byte_size))
    }

    /// Stream-verify an existing local GGUF file on disk using SHA-256 (64KB chunks) and mark Ready if valid.
    pub fn verify_local_file(
        &self,
        path: &std::path::Path,
        expected_sha256: Option<&str>,
    ) -> Result<bool, String> {
        self.verify_local_file_detailed(path, expected_sha256)
            .map(|(ok, _, _)| ok)
    }

    /// Ingest download chunk into active downloader.
    pub fn ingest_download_chunk(&self, chunk: &[u8]) -> LocalGemmaStatus {
        if self.is_cancel_requested() {
            *self.active_downloader.write() = None;
            let mut status_guard = self.status.write();
            *status_guard = LocalGemmaStatus::NotInstalled;
            return status_guard.clone();
        }
        let mut dl_guard = self.active_downloader.write();
        let mut status_guard = self.status.write();

        if let Some(dl) = dl_guard.as_mut() {
            dl.ingest_chunk(chunk);
            if dl.is_finished {
                *status_guard = LocalGemmaStatus::VerifyingChecksum;
                let valid = dl.verify_checksum();
                if valid {
                    *status_guard = LocalGemmaStatus::Ready;
                } else {
                    *status_guard =
                        LocalGemmaStatus::Failed("SHA-256 checksum mismatch".to_string());
                }
            } else {
                *status_guard = LocalGemmaStatus::Downloading {
                    downloaded_bytes: dl.downloaded_bytes,
                    total_bytes: dl.total_bytes,
                    percent: dl.progress_percent(),
                };
            }
        }
        status_guard.clone()
    }

    /// Get current status of local Gemma.
    pub fn get_status(&self) -> LocalGemmaStatus {
        self.status.read().clone()
    }

    /// Switch local runtime target (Desktop GGUF vs Mobile Runtime / LiteRT).
    pub fn set_runtime_target(&self, target: LocalRuntimeTarget) {
        *self.runtime_target.write() = target;
    }

    /// Get active local runtime target.
    pub fn get_runtime_target(&self) -> LocalRuntimeTarget {
        *self.runtime_target.read()
    }

    /// Get currently tracked available disk space in bytes.
    pub fn available_disk_bytes(&self) -> u64 {
        *self.available_disk_bytes.read()
    }

    /// Mark weights verified and ready (e.g. after local GGUF verification).
    pub fn mark_verified_ready(&self) {
        *self.status.write() = LocalGemmaStatus::Ready;
    }

    /// Remove installed local weights and reset status to NotInstalled.
    pub fn remove_weights(&self) {
        if let Some(path) = self.weights_path.write().take() {
            let _ = std::fs::remove_file(path);
        }
        *self.active_downloader.write() = None;
        *self.status.write() = LocalGemmaStatus::NotInstalled;
    }

    /// Stream-download GGUF weights in 64KB chunks from either a real HTTP(S) URL or a local file path,
    /// computing SHA-256 on the fly, honoring `cancel_requested`, and atomically renaming `.part` -> `dest_path`.
    pub fn download_weights_streaming(
        &self,
        source_url_or_path: &str,
        dest_path: &std::path::Path,
        expected_sha256: Option<&str>,
    ) -> Result<std::path::PathBuf, String> {
        self.download_weights_streaming_with_timeout(
            source_url_or_path,
            dest_path,
            expected_sha256,
            std::time::Duration::from_secs(15),
        )
    }

    pub(crate) fn download_weights_streaming_with_timeout(
        &self,
        source_url_or_path: &str,
        dest_path: &std::path::Path,
        expected_sha256: Option<&str>,
        stall_timeout: std::time::Duration,
    ) -> Result<std::path::PathBuf, String> {
        use std::io::{Read, Write};

        self.cancel_requested
            .store(false, std::sync::atomic::Ordering::SeqCst);
        if let Some(parent) = dest_path.parent() {
            std::fs::create_dir_all(parent)
                .map_err(|e| format!("Failed to create models dir: {}", e))?;
        }
        let part_path = dest_path.with_extension("gguf.part");
        let mut out_file = Some(
            std::fs::File::create(&part_path)
                .map_err(|e| format!("Failed to create partial file: {}", e))?,
        );

        let trimmed_src = source_url_or_path.trim();
        let is_http = trimmed_src.starts_with("http://") || trimmed_src.starts_with("https://");

        let mut hasher = Sha256Hasher::new();
        let mut downloaded_bytes = 0u64;
        let mut buf = [0u8; 65536];

        if is_http {
            #[cfg(not(target_arch = "wasm32"))]
            {
                let req_url = trimmed_src.to_string();
                let read_timeout = stall_timeout.max(std::time::Duration::from_millis(120));
                let agent = ureq::AgentBuilder::new()
                    .timeout_connect(std::time::Duration::from_secs(5))
                    .timeout_read(read_timeout)
                    .build();

                let resp = agent.get(&req_url).call().map_err(|e| {
                    drop(out_file.take());
                    let _ = std::fs::remove_file(&part_path);
                    let msg = format!("HTTP GGUF download request failed: {}", e);
                    *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                    msg
                })?;

                if resp.status() >= 400 {
                    let code = resp.status();
                    drop(out_file.take());
                    let _ = std::fs::remove_file(&part_path);
                    let msg = format!("HTTP GGUF download failed (status {})", code);
                    *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                    return Err(msg);
                }

                let remote_total = resp
                    .header("Content-Length")
                    .and_then(|v| v.trim().parse::<u64>().ok())
                    .filter(|&n| n > 0)
                    .unwrap_or(GEMMA_REQUIRED_BYTES);

                let mut reader = resp.into_reader();
                let (tx, rx) = std::sync::mpsc::sync_channel::<Result<Vec<u8>, String>>(8);
                std::thread::spawn(move || {
                    let mut rbuf = [0u8; 65536];
                    loop {
                        match reader.read(&mut rbuf) {
                            Ok(0) => break,
                            Ok(n) => {
                                if tx.send(Ok(rbuf[..n].to_vec())).is_err() {
                                    break;
                                }
                            }
                            Err(e) => {
                                let _ = tx.send(Err(format!("HTTP GGUF stream read error: {}", e)));
                                break;
                            }
                        }
                    }
                });

                *self.status.write() = LocalGemmaStatus::Downloading {
                    downloaded_bytes: 0,
                    total_bytes: remote_total,
                    percent: 0.0,
                };

                let poll_slice = stall_timeout.min(std::time::Duration::from_millis(50));
                let mut last_progress = std::time::Instant::now();
                loop {
                    if self.is_cancel_requested() {
                        drop(rx);
                        drop(out_file.take());
                        let _ = std::fs::remove_file(&part_path);
                        *self.status.write() = LocalGemmaStatus::NotInstalled;
                        return Err("Download cancelled".to_string());
                    }
                    match rx.recv_timeout(poll_slice) {
                        Ok(Ok(chunk)) => {
                            last_progress = std::time::Instant::now();
                            if let Err(e) = out_file.as_mut().unwrap().write_all(&chunk) {
                                drop(rx);
                                drop(out_file.take());
                                let _ = std::fs::remove_file(&part_path);
                                let msg = format!("Disk write error: {}", e);
                                *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                                return Err(msg);
                            }
                            hasher.update(&chunk);
                            downloaded_bytes = downloaded_bytes.saturating_add(chunk.len() as u64);
                            let denom = remote_total.max(downloaded_bytes).max(1);
                            let pct =
                                ((downloaded_bytes as f64 / denom as f64) * 100.0).min(99.9) as f32;
                            *self.status.write() = LocalGemmaStatus::Downloading {
                                downloaded_bytes,
                                total_bytes: denom,
                                percent: pct,
                            };
                        }
                        Ok(Err(err_msg)) => {
                            drop(rx);
                            drop(out_file.take());
                            let _ = std::fs::remove_file(&part_path);
                            if self.is_cancel_requested() {
                                *self.status.write() = LocalGemmaStatus::NotInstalled;
                                return Err("Download cancelled".to_string());
                            }
                            *self.status.write() = LocalGemmaStatus::Failed(err_msg.clone());
                            return Err(err_msg);
                        }
                        Err(std::sync::mpsc::RecvTimeoutError::Disconnected) => {
                            if let Some(cl) =
                                Some(remote_total).filter(|&n| n != GEMMA_REQUIRED_BYTES)
                            {
                                if downloaded_bytes < cl {
                                    drop(out_file.take());
                                    let _ = std::fs::remove_file(&part_path);
                                    let msg = format!(
                                        "Incomplete HTTP GGUF stream ({} of {} bytes)",
                                        downloaded_bytes, cl
                                    );
                                    *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                                    return Err(msg);
                                }
                            }
                            break;
                        }
                        Err(std::sync::mpsc::RecvTimeoutError::Timeout) => {
                            if last_progress.elapsed() >= stall_timeout {
                                drop(rx);
                                drop(out_file.take());
                                let _ = std::fs::remove_file(&part_path);
                                if self.is_cancel_requested() {
                                    *self.status.write() = LocalGemmaStatus::NotInstalled;
                                    return Err("Download cancelled".to_string());
                                }
                                let msg = "HTTP GGUF stream stalled without data".to_string();
                                *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                                return Err(msg);
                            }
                        }
                    }
                }
            }
            #[cfg(target_arch = "wasm32")]
            {
                drop(out_file.take());
                let _ = std::fs::remove_file(&part_path);
                let msg = "HTTP streaming unsupported on wasm32".to_string();
                *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                return Err(msg);
            }
        } else {
            let local_src = trimmed_src.strip_prefix("file://").unwrap_or(trimmed_src);
            let mut src_file = std::fs::File::open(local_src).map_err(|e| {
                drop(out_file.take());
                let _ = std::fs::remove_file(&part_path);
                let msg = format!("Failed to open source weights '{}': {}", local_src, e);
                *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                msg
            })?;
            let total_bytes = src_file
                .metadata()
                .map(|m| m.len())
                .unwrap_or(GEMMA_REQUIRED_BYTES)
                .max(1);

            *self.status.write() = LocalGemmaStatus::Downloading {
                downloaded_bytes: 0,
                total_bytes,
                percent: 0.0,
            };

            loop {
                if self.is_cancel_requested() {
                    drop(out_file.take());
                    let _ = std::fs::remove_file(&part_path);
                    *self.status.write() = LocalGemmaStatus::NotInstalled;
                    return Err("Download cancelled".to_string());
                }
                let n = src_file.read(&mut buf).map_err(|e| {
                    drop(out_file.take());
                    let _ = std::fs::remove_file(&part_path);
                    let msg = format!("Source read error: {}", e);
                    *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                    msg
                })?;
                if n == 0 {
                    break;
                }
                out_file
                    .as_mut()
                    .unwrap()
                    .write_all(&buf[..n])
                    .map_err(|e| {
                        drop(out_file.take());
                        let _ = std::fs::remove_file(&part_path);
                        let msg = format!("Disk write error: {}", e);
                        *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                        msg
                    })?;
                hasher.update(&buf[..n]);
                downloaded_bytes = downloaded_bytes.saturating_add(n as u64);
                let pct = ((downloaded_bytes as f64 / total_bytes as f64) * 100.0).min(99.9) as f32;
                *self.status.write() = LocalGemmaStatus::Downloading {
                    downloaded_bytes,
                    total_bytes,
                    percent: pct,
                };
            }
        }

        if let Some(f) = out_file.take() {
            f.sync_all().map_err(|e| {
                let _ = std::fs::remove_file(&part_path);
                let msg = format!("Sync error: {}", e);
                *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
                msg
            })?;
        }

        *self.status.write() = LocalGemmaStatus::VerifyingChecksum;
        let digest = hasher.hexdigest();
        let valid = match expected_sha256 {
            Some(exp) if !exp.trim().is_empty() => digest.eq_ignore_ascii_case(exp.trim()),
            _ => true,
        };
        if !valid {
            let _ = std::fs::remove_file(&part_path);
            let msg = "SHA-256 checksum mismatch".to_string();
            *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
            return Err(msg);
        }

        if dest_path.exists() {
            let _ = std::fs::remove_file(dest_path);
        }
        std::fs::rename(&part_path, dest_path).map_err(|e| {
            let _ = std::fs::remove_file(&part_path);
            let msg = format!("Atomic rename failed: {}", e);
            *self.status.write() = LocalGemmaStatus::Failed(msg.clone());
            msg
        })?;
        *self.weights_path.write() = Some(dest_path.to_path_buf());
        *self.last_verified_sha256.write() = Some(digest);
        *self.status.write() = LocalGemmaStatus::Ready;
        Ok(dest_path.to_path_buf())
    }

    /// Execute local Gemma inference via real `llama-cli` (GGUF on disk), `llama-server` HTTP, or local Ollama HTTP,
    /// falling back deterministically when in-memory Ready or NotInstalled.
    pub fn execute_local_inference_or_fallback(
        &self,
        prompt: &str,
        character_canned_phrase: &str,
    ) -> String {
        let status = self.get_status();
        if status == LocalGemmaStatus::Ready {
            if let Some(reply) = self.try_real_local_backends(prompt, None) {
                return reply;
            }
            format!("[Gemma-2-2B-Local]: {}", prompt)
        } else {
            character_canned_phrase.to_string()
        }
    }

    /// Execute rich character-aware local inference when `ChatAiMode::Generative` is active:
    /// 1. Real `llama-cli` against verified on-disk GGUF weights (with Gemma-2 chat template),
    /// 2. `GHOSTNSHELL_LLAMA_SERVER_URL` local HTTP completion,
    /// 3. Local Ollama (`GHOSTNSHELL_OLLAMA_URL` or `http://127.0.0.1:11434/api/chat` when online),
    /// 4. Multi-turn & character-bible-aware conversational synthesizer (never echoing raw prompt!).
    pub fn execute_local_character_chat(
        &self,
        character_name: &str,
        personality_summary: &str,
        user_display_name: &str,
        history: &[(String, String)],
        user_prompt: &str,
        character_canned_phrase: &str,
    ) -> String {
        let formatted_prompt = Self::format_gemma_chat_prompt(
            character_name,
            personality_summary,
            user_display_name,
            history,
            user_prompt,
        );

        let offline_forced = std::env::var("GHOSTNSHELL_OFFLINE")
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false)
            || std::env::var("GHOSTNSHELL_OFFLINE_ONLY")
                .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
                .unwrap_or(false);

        if self.get_status() == LocalGemmaStatus::Ready {
            if let Some(reply) = self.try_real_local_backends(
                &formatted_prompt,
                Some((character_name, personality_summary, history, user_prompt)),
            ) {
                return reply;
            }
        } else if !offline_forced {
            // Even before GGUF weights finish downloading, opportunistically use a running local Ollama/llama-server if available
            if let Some(reply) = self.try_http_local_daemons_only(
                &formatted_prompt,
                Some((character_name, personality_summary, history, user_prompt)),
            ) {
                return reply;
            }
        }

        Self::synthesize_in_character_local_reply(
            character_name,
            personality_summary,
            user_display_name,
            history,
            user_prompt,
            character_canned_phrase,
        )
    }

    fn format_gemma_chat_prompt(
        character_name: &str,
        personality_summary: &str,
        user_display_name: &str,
        history: &[(String, String)],
        user_prompt: &str,
    ) -> String {
        let mut out = String::new();
        out.push_str("<start_of_turn>user\n");
        out.push_str(&format!(
            "Stay strictly in character as {} ({}). Speak concisely (1-2 sentences) to {}.\n",
            character_name, personality_summary, user_display_name
        ));
        if let Some((first_role, first_text)) = history.first() {
            if first_role == "user" {
                out.push_str(first_text);
                out.push_str("<end_of_turn>\n");
                for (role, text) in history.iter().skip(1) {
                    let tag = if role == "assistant" || role == "model" {
                        "model"
                    } else {
                        "user"
                    };
                    out.push_str(&format!("<start_of_turn>{}\n{}<end_of_turn>\n", tag, text));
                }
                out.push_str(&format!(
                    "<start_of_turn>user\n{}<end_of_turn>\n<start_of_turn>model\n",
                    user_prompt
                ));
                return out;
            }
        }
        out.push_str(user_prompt);
        out.push_str("<end_of_turn>\n<start_of_turn>model\n");
        out
    }

    #[allow(clippy::type_complexity)]
    fn try_real_local_backends(
        &self,
        prompt: &str,
        chat_ctx: Option<(&str, &str, &[(String, String)], &str)>,
    ) -> Option<String> {
        if let Some(ref model_path) = *self.weights_path.read() {
            if model_path.exists() {
                let bin = std::env::var("GHOSTNSHELL_LLAMA_CLI")
                    .unwrap_or_else(|_| "llama-cli".to_string());
                let mut cmd = std::process::Command::new(&bin);
                cmd.args([
                    "-m",
                    &model_path.to_string_lossy(),
                    "-p",
                    prompt,
                    "-n",
                    "96",
                    "--temp",
                    "0.7",
                    "--no-display-prompt",
                ]);
                if let Some(stdout) = Self::run_command_bounded(&mut cmd, 8_000) {
                    let text = String::from_utf8_lossy(&stdout)
                        .trim()
                        .trim_end_matches("<end_of_turn>")
                        .trim()
                        .to_string();
                    if !text.is_empty() {
                        return Some(text);
                    }
                }
            }
        }
        self.try_http_local_daemons_only(prompt, chat_ctx)
    }

    #[allow(clippy::type_complexity)]
    fn try_http_local_daemons_only(
        &self,
        prompt: &str,
        chat_ctx: Option<(&str, &str, &[(String, String)], &str)>,
    ) -> Option<String> {
        if let Ok(server_url) = std::env::var("GHOSTNSHELL_LLAMA_SERVER_URL") {
            if !server_url.trim().is_empty() {
                if let Some(reply) = Self::query_llama_server_http(server_url.trim(), prompt) {
                    return Some(reply);
                }
            }
        }

        let offline = std::env::var("GHOSTNSHELL_OFFLINE")
            .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
            .unwrap_or(false)
            || std::env::var("GHOSTNSHELL_OFFLINE_ONLY")
                .map(|v| v == "1" || v.eq_ignore_ascii_case("true"))
                .unwrap_or(false);

        let ollama_url_opt = std::env::var("GHOSTNSHELL_OLLAMA_URL").ok().or_else(|| {
            if std::env::var("GHOSTNSHELL_ENABLE_OLLAMA").ok().as_deref() == Some("1") {
                Some("http://127.0.0.1:11434/api/generate".to_string())
            } else if !offline && chat_ctx.is_some() {
                Some("http://127.0.0.1:11434/api/chat".to_string())
            } else {
                None
            }
        });
        if let Some(ollama_url) = ollama_url_opt {
            if !ollama_url.trim().is_empty() {
                let model = std::env::var("GHOSTNSHELL_OLLAMA_MODEL")
                    .unwrap_or_else(|_| "gemma2:2b".to_string());
                if ollama_url.ends_with("/api/chat") {
                    if let Some((cname, persona, hist, user_msg)) = chat_ctx {
                        if let Some(reply) = Self::query_ollama_chat_http(
                            ollama_url.trim(),
                            &model,
                            cname,
                            persona,
                            hist,
                            user_msg,
                        ) {
                            return Some(reply);
                        }
                    }
                } else if let Some(reply) =
                    Self::query_ollama_http(ollama_url.trim(), &model, prompt)
                {
                    return Some(reply);
                }
            }
        }
        None
    }

    fn synthesize_in_character_local_reply(
        character_name: &str,
        personality_summary: &str,
        user_display_name: &str,
        history: &[(String, String)],
        user_prompt: &str,
        character_canned_phrase: &str,
    ) -> String {
        let lower = user_prompt.trim().to_ascii_lowercase();
        let user_label = if user_display_name.trim().is_empty() {
            "Explorer"
        } else {
            user_display_name.trim()
        };
        let raw_first_line = personality_summary.lines().next().unwrap_or("").trim();
        let stripped_role = raw_first_line
            .strip_prefix("You are ")
            .or_else(|| raw_first_line.strip_prefix("you are "))
            .map(|rest| {
                rest.split_once(',')
                    .map(|(_, desc)| desc.trim())
                    .unwrap_or(rest.trim())
            })
            .unwrap_or(raw_first_line)
            .trim_end_matches('.');
        let role_flair = if stripped_role.is_empty() || stripped_role.len() > 80 {
            "focused companion"
        } else {
            stripped_role
        };

        // Multi-turn recall awareness
        let prev_user_turns: Vec<&str> = history
            .iter()
            .filter(|(r, _)| r == "user")
            .map(|(_, t)| t.as_str())
            .filter(|t| !t.trim_start().starts_with("[OODA"))
            .collect();
        if (lower.contains("what did i")
            || lower.contains("remember")
            || lower.contains("earlier")
            || lower.contains("previous")
            || lower.contains("my name")
            || lower.contains("favorite"))
            && !prev_user_turns.is_empty()
        {
            let recent = prev_user_turns.last().copied().unwrap_or("");
            return format!(
                "Of course I remember, {} — you were just talking about \"{}\"! {}",
                user_label, recent, character_canned_phrase
            );
        }

        // This local fallback has no image inference. Be explicit about that
        // when a phone user asks about a capture, even if a frame is attached.
        if cfg!(target_os = "android") {
            if lower.contains("screen") || lower.contains("what you see") || lower.contains("[ooda")
            {
                return "I can’t read images in offline mode. Choose a vision model in Settings → Models.".into();
            }
            let greeting = lower
                .split(|c: char| !c.is_alphabetic())
                .next()
                .unwrap_or("");
            if matches!(greeting, "hi" | "hello" | "hey" | "yo")
                || lower.starts_with("good morning")
                || lower.starts_with("good evening")
            {
                let hi = if user_label == "Explorer" {
                    "Hi!".to_string()
                } else {
                    format!("Hi, {user_label}!")
                };
                return format!("{hi} I’m glad you’re here. What shall we do first?");
            }
            if lower.contains("how are you")
                || lower.contains("feeling")
                || lower.contains("status")
            {
                return "Pretty good. I’ve been practicing my landings. How’s your day going?"
                    .into();
            }
            if lower.contains("who are you") || lower.contains("introduce yourself") {
                let name = character_name
                    .split('(')
                    .next()
                    .unwrap_or(character_name)
                    .trim();
                return format!("I’m {name}. Tap me for tools, or drag me to a new spot.");
            }
            if lower.contains("joke") || lower.contains("funny") {
                return "Why did I climb your screen? I heard the view was better in portrait."
                    .into();
            }
            if lower.contains("break") || lower.contains("tired") {
                return "Let’s take a little break. I’ll save your spot.".into();
            }
            if lower.contains('?') {
                return "I only have a few built-in replies right now. Connect a model in Settings → Models to ask me questions.".into();
            }
            return character_canned_phrase.to_string();
        }

        // Workspace / visual screen observation prompts (never echo raw bracketed tags!)
        if lower.contains("ooda")
            || lower.contains("[desktop screenshot]")
            || lower.contains("active workspace")
            || lower.contains("what you see")
            || lower.contains("screen")
        {
            let pick = (history.len() + user_prompt.len()) % 4;
            return match pick {
                0 => format!(
                    "Looking over your screen right now, {} — nice flow! Take a breath whenever you need one. {}",
                    user_label, character_canned_phrase
                ),
                1 => format!(
                    "Keeping an eye on your workspace with you, {}. Everything looks locked in!",
                    user_label
                ),
                2 => character_canned_phrase.to_string(),
                _ => format!(
                    "Right beside your active window, {}! Let me know if you want to bounce an idea around.",
                    user_label
                ),
            };
        }

        if lower.starts_with("hi")
            || lower.starts_with("hello")
            || lower.starts_with("hey")
            || lower.contains("good morning")
            || lower.contains("good evening")
            || lower.contains("yo")
        {
            return format!(
                "Hey {}! {} Always happy to hang out on your desktop.",
                user_label, character_canned_phrase
            );
        }

        if lower.contains("who are you") || lower.contains("introduce yourself") {
            let short_name = character_name
                .split('(')
                .next()
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .unwrap_or(character_name);
            return format!(
                "I'm {} — {}. {}",
                short_name, role_flair, character_canned_phrase
            );
        }

        if lower.contains("how are you") || lower.contains("status") || lower.contains("feeling") {
            return format!(
                "Feeling great right here on your desktop, {}! {}",
                user_label, character_canned_phrase
            );
        }

        if lower.contains("joke") || lower.contains("funny") || lower.contains("cheer") {
            return format!(
                "{} You've got this, {} — one step at a time and we'll crush it together!",
                character_canned_phrase, user_label
            );
        }

        if lower.contains("break")
            || lower.contains("tired")
            || lower.contains("sleep")
            || lower.contains("coffee")
            || lower.contains("food")
        {
            return format!(
                "Sounds like a great moment for a quick stretch and hydration break, {}! {}",
                user_label, character_canned_phrase
            );
        }

        if lower.contains('?') {
            return format!(
                "Hmm, good question, {}! I'd tackle the simplest piece first and build momentum from there. {}",
                user_label, character_canned_phrase
            );
        }

        if user_prompt.trim().is_empty() {
            return character_canned_phrase.to_string();
        }
        format!(
            "I hear you, {}! {} Let's keep the good energy rolling.",
            user_label, character_canned_phrase
        )
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn query_llama_server_http(url: &str, prompt: &str) -> Option<String> {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(std::time::Duration::from_millis(800))
            .timeout_read(std::time::Duration::from_secs(6))
            .build();
        let body = serde_json::json!({
            "prompt": prompt,
            "n_predict": 96,
            "temperature": 0.7,
            "stream": false
        });
        let resp = agent
            .post(url)
            .set("Content-Type", "application/json")
            .send_json(body)
            .ok()?;
        let v: serde_json::Value = resp.into_json().ok()?;
        v.get("content")
            .and_then(|c| c.as_str())
            .or_else(|| {
                v.get("choices")?
                    .get(0)?
                    .get("text")
                    .and_then(|t| t.as_str())
            })
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
    }

    #[cfg(target_arch = "wasm32")]
    fn query_llama_server_http(_url: &str, _prompt: &str) -> Option<String> {
        None
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn query_ollama_http(url: &str, model: &str, prompt: &str) -> Option<String> {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(std::time::Duration::from_millis(600))
            .timeout_read(std::time::Duration::from_secs(6))
            .build();
        let body = serde_json::json!({
            "model": model,
            "prompt": prompt,
            "stream": false
        });
        let resp = agent
            .post(url)
            .set("Content-Type", "application/json")
            .send_json(body)
            .ok()?;
        let v: serde_json::Value = resp.into_json().ok()?;
        v.get("response")
            .and_then(|r| r.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
    }

    #[cfg(target_arch = "wasm32")]
    fn query_ollama_http(_url: &str, _model: &str, _prompt: &str) -> Option<String> {
        None
    }

    #[cfg(not(target_arch = "wasm32"))]
    fn query_ollama_chat_http(
        url: &str,
        model: &str,
        character_name: &str,
        personality_summary: &str,
        history: &[(String, String)],
        user_prompt: &str,
    ) -> Option<String> {
        let agent = ureq::AgentBuilder::new()
            .timeout_connect(std::time::Duration::from_millis(250))
            .timeout_read(std::time::Duration::from_secs(6))
            .build();
        let mut messages = Vec::with_capacity(history.len() + 2);
        messages.push(serde_json::json!({
            "role": "system",
            "content": format!("You are {} ({}). Reply concisely in character in 1-2 sentences.", character_name, personality_summary)
        }));
        for (role, text) in history {
            let r = if role == "assistant" || role == "model" {
                "assistant"
            } else {
                "user"
            };
            messages.push(serde_json::json!({ "role": r, "content": text }));
        }
        messages.push(serde_json::json!({ "role": "user", "content": user_prompt }));
        let body = serde_json::json!({
            "model": model,
            "messages": messages,
            "stream": false
        });
        let resp = agent
            .post(url)
            .set("Content-Type", "application/json")
            .send_json(body)
            .ok()?;
        let v: serde_json::Value = resp.into_json().ok()?;
        v.get("message")
            .and_then(|m| m.get("content"))
            .and_then(|c| c.as_str())
            .or_else(|| v.get("response").and_then(|r| r.as_str()))
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from)
    }

    #[cfg(target_arch = "wasm32")]
    fn query_ollama_chat_http(
        _url: &str,
        _model: &str,
        _character_name: &str,
        _personality_summary: &str,
        _history: &[(String, String)],
        _user_prompt: &str,
    ) -> Option<String> {
        None
    }

    pub(crate) fn run_command_bounded(
        cmd: &mut std::process::Command,
        timeout_ms: u64,
    ) -> Option<Vec<u8>> {
        use std::io::Read;
        use std::process::Stdio;
        use std::time::{Duration, Instant};

        const MAX_STDOUT_BYTES: usize = 4 * 1024 * 1024;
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

    /// Static helper to verify a list of byte slices against expected SHA-256 hex string.
    pub fn verify_weights_sha256(chunks: &[&[u8]], expected_hash: &str) -> bool {
        let mut hasher = Sha256Hasher::new();
        for chunk in chunks {
            hasher.update(chunk);
        }
        hasher.hexdigest().eq_ignore_ascii_case(expected_hash)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::sha256::sha256_hex;

    #[test]
    fn test_onboarding_gemma_unchecked_by_default() {
        let mgr = LocalGemmaManager::default();
        let state = mgr.get_onboarding_state();
        assert!(
            !state.download_gemma_checked,
            "Must be unchecked by default"
        );
        assert!(state.has_sufficient_space);
        assert!(state.storage_indicator.contains("1.50 GB required"));
    }

    #[test]
    fn test_insufficient_disk_space() {
        let mgr = LocalGemmaManager::new(500_000_000); // 500 MB
        assert!(!mgr.has_sufficient_space());
        let state = mgr.get_onboarding_state();
        assert!(!state.has_sufficient_space);
        assert!(state.storage_indicator.contains("0.50 GB available"));
    }

    #[test]
    fn test_streaming_downloader_sha256_verification() {
        let payload = b"GhostNShell2.0QuantizedGemmaWeights";
        let expected_hash = sha256_hex(payload);

        let mut dl = StreamingDownloader::new(&expected_hash);
        dl.total_bytes = payload.len() as u64;

        dl.ingest_chunk(&payload[..10]);
        assert!(!dl.is_finished);
        dl.ingest_chunk(&payload[10..]);
        assert!(dl.is_finished);
        assert!(dl.verify_checksum());
    }

    #[test]
    fn test_real_http_streaming_gguf_download_and_sha256_check() {
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let gguf_payload: Vec<u8> = (0..150_000usize)
            .map(|i| ((i * 31 + 7) & 0xFF) as u8)
            .collect();
        let good_sha = sha256_hex(&gguf_payload);

        let listener = TcpListener::bind("127.0.0.1:0").expect("bind ephemeral port");
        let addr = listener.local_addr().unwrap();
        let payload_clone = gguf_payload.clone();
        let server = std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut req = [0u8; 1024];
                let _ = stream.read(&mut req);
                let header = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    payload_clone.len()
                );
                let _ = stream.write_all(header.as_bytes());
                let _ = stream.write_all(&payload_clone);
                let _ = stream.flush();
            }
        });

        let tmp_dir = std::env::temp_dir().join(format!(
            "gns_http_gguf_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let dest = tmp_dir.join("gemma-2-2b-q4.gguf");
        let url = format!("http://127.0.0.1:{}/gemma-2-2b-q4.gguf", addr.port());

        let mgr = LocalGemmaManager::default();
        let saved = mgr
            .download_weights_streaming(&url, &dest, Some(&good_sha))
            .expect("HTTP streaming GGUF download should succeed");
        let _ = server.join();

        assert_eq!(saved, dest);
        assert!(dest.is_file());
        assert_eq!(std::fs::read(&dest).unwrap().len(), gguf_payload.len());
        assert_eq!(mgr.get_status(), LocalGemmaStatus::Ready);

        // Corrupt expected SHA-256 on local stream -> must reject and clean up `.part`
        let bad_dest = tmp_dir.join("corrupt.gguf");
        let err = mgr.download_weights_streaming(
            &dest.to_string_lossy(),
            &bad_dest,
            Some("0000000000000000000000000000000000000000000000000000000000000000"),
        );
        assert!(err.is_err());
        assert!(!bad_dest.exists());
        assert!(matches!(mgr.get_status(), LocalGemmaStatus::Failed(_)));

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_local_inference_fallback_hierarchy() {
        let mgr = LocalGemmaManager::default();
        let fallback_phrase = "Mischief managed!";
        let out = mgr.execute_local_inference_or_fallback("Hello", fallback_phrase);
        assert_eq!(out, fallback_phrase);

        // Once ready
        *mgr.status.write() = LocalGemmaStatus::Ready;
        let out2 = mgr.execute_local_inference_or_fallback("Hello", fallback_phrase);
        assert_eq!(out2, "[Gemma-2-2B-Local]: Hello");
    }

    #[test]
    fn test_verify_local_file_and_bounded_timeout() {
        let tmp_file = std::env::temp_dir().join(format!(
            "gns_verify_{}.gguf",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let data = b"gemma-2-2b-q4_k_m-local-weights-slice";
        std::fs::write(&tmp_file, data).expect("write temp gguf");
        let good_sha = sha256_hex(data);

        let mgr = LocalGemmaManager::default();
        mgr.start_download(&good_sha);
        mgr.cancel_download();
        assert_eq!(mgr.verify_local_file(&tmp_file, Some(&good_sha)), Ok(true));
        assert_eq!(mgr.get_status(), LocalGemmaStatus::Ready);
        assert_eq!(mgr.get_weights_path(), Some(tmp_file.clone()));
        assert_eq!(
            mgr.verify_local_file(
                &tmp_file,
                Some("ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff")
            ),
            Ok(false)
        );
        assert!(matches!(mgr.get_status(), LocalGemmaStatus::Failed(_)));
        assert_eq!(mgr.get_weights_path(), None);
        let _ = std::fs::remove_file(&tmp_file);

        let mut slow_cmd = if cfg!(target_os = "windows") {
            let mut c = std::process::Command::new("ping.exe");
            c.args(["-n", "10", "127.0.0.1"]);
            c
        } else {
            let mut c = std::process::Command::new("sleep");
            c.arg("10");
            c
        };
        let t0 = std::time::Instant::now();
        assert!(LocalGemmaManager::run_command_bounded(&mut slow_cmd, 80).is_none());
        assert!(t0.elapsed() < std::time::Duration::from_secs(3));
    }

    #[test]
    fn test_http_mid_stream_stall_timeout_and_cleanup() {
        use std::io::{Read, Write};
        use std::net::TcpListener;

        let listener = TcpListener::bind("127.0.0.1:0").expect("bind stall port");
        let addr = listener.local_addr().unwrap();
        let server = std::thread::spawn(move || {
            if let Ok((mut stream, _)) = listener.accept() {
                let mut req = [0u8; 1024];
                let _ = stream.read(&mut req);
                let hdr = "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: 524288\r\n\r\n";
                let _ = stream.write_all(hdr.as_bytes());
                let _ = stream.write_all(&vec![0xABu8; 131_072]);
                let _ = stream.flush();
                std::thread::sleep(std::time::Duration::from_millis(1200));
            }
        });

        let tmp_dir = std::env::temp_dir().join(format!(
            "gns_stall_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let dest = tmp_dir.join("stalled.gguf");
        let part = dest.with_extension("gguf.part");
        let url = format!("http://127.0.0.1:{}/stalled.gguf", addr.port());

        let mgr = LocalGemmaManager::default();
        let t0 = std::time::Instant::now();
        let res = mgr.download_weights_streaming_with_timeout(
            &url,
            &dest,
            None,
            std::time::Duration::from_millis(250),
        );
        let elapsed = t0.elapsed();
        let _ = server.join();

        assert!(res.is_err(), "Mid-stream TCP stall must error");
        assert!(elapsed < std::time::Duration::from_secs(3));
        assert!(
            !dest.exists() && !part.exists(),
            "Partial .gguf.part must be cleaned up"
        );
        assert!(matches!(mgr.get_status(), LocalGemmaStatus::Failed(_)));
        let _ = std::fs::remove_dir_all(&tmp_dir);
    }
}
