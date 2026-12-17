//! GhostNShell 2.0 — Native Rust Host Bridge (`host_bridge`)
//!
//! Exposes a zero-external-runtime JSON-RPC 2.0 server over stdio and/or HTTP (`127.0.0.1:<port>`)
//! plus binary character sprite serving (`GET /assets/characters/<shell_id>/<file>`) and an
//! ultra-fast `< 25 ms` `--hook <HookName>` CLI fast-path, backed by `ghostnshell_ffi::host_runtime`.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use parking_lot::Mutex;
use serde::Serialize;
use serde_json::{json, Value};

use ghostnshell_ffi::host_runtime::{
    dispatch_request, dispatch_rpc, resolve_character_asset_file, resolve_character_preview_sprite,
    HostRuntime,
};

const MAX_CONCURRENT_HTTP: usize = 8;
const MAX_HTTP_HEADER_LINES: usize = 64;
const MAX_HTTP_HEADER_BYTES: usize = 8192;
const MAX_HTTP_BODY_BYTES: usize = 16 * 1024 * 1024;
const HTTP_IO_TIMEOUT: std::time::Duration = std::time::Duration::from_secs(10);
static ACTIVE_HTTP_CONNS: AtomicUsize = AtomicUsize::new(0);

struct HttpConnGuard;

impl Drop for HttpConnGuard {
    fn drop(&mut self) {
        ACTIVE_HTTP_CONNS.fetch_sub(1, Ordering::AcqRel);
    }
}

fn try_acquire_http_slot() -> Option<HttpConnGuard> {
    let mut current = ACTIVE_HTTP_CONNS.load(Ordering::Acquire);
    loop {
        if current >= MAX_CONCURRENT_HTTP {
            return None;
        }
        match ACTIVE_HTTP_CONNS.compare_exchange_weak(
            current,
            current + 1,
            Ordering::AcqRel,
            Ordering::Acquire,
        ) {
            Ok(_) => return Some(HttpConnGuard),
            Err(observed) => current = observed,
        }
    }
}

fn send_http_response(stream: &mut TcpStream, status: &str, content_type: &str, body: &[u8]) {
    let header = format!(
        "HTTP/1.1 {}\r\nContent-Type: {}\r\nX-Content-Type-Options: nosniff\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
        status,
        content_type,
        body.len()
    );
    let _ = stream.write_all(header.as_bytes());
    if !body.is_empty() {
        let _ = stream.write_all(body);
    }
    let _ = stream.flush();
    let _ = stream.shutdown(std::net::Shutdown::Write);
    if !status.starts_with('2') {
        // Briefly drain buffered unread body bytes on error responses so Winsock
        // does not issue TCP RST (10054) before the client reads the HTTP error status.
        let _ = stream.set_read_timeout(Some(std::time::Duration::from_millis(25)));
        let mut discard = [0u8; 4096];
        let mut drained = 0usize;
        while drained < 65_536 {
            match stream.read(&mut discard) {
                Ok(0) | Err(_) => break,
                Ok(n) => drained += n,
            }
        }
    }
}

fn send_http_json(stream: &mut TcpStream, status: &str, json_body: &str) {
    send_http_response(stream, status, "application/json", json_body.as_bytes());
}

fn read_line_bounded<R: BufRead>(
    reader: &mut R,
    max_bytes: usize,
) -> std::io::Result<Option<String>> {
    let mut buf = Vec::new();
    let read = reader
        .by_ref()
        .take((max_bytes + 1) as u64)
        .read_until(b'\n', &mut buf)?;
    if read == 0 {
        return Ok(None);
    }
    if buf.len() > max_bytes {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            "HTTP header line exceeded size cap",
        ));
    }
    Ok(Some(String::from_utf8_lossy(&buf).into_owned()))
}

fn is_valid_port_str(port_str: &str) -> bool {
    !port_str.is_empty()
        && port_str.bytes().all(|b| b.is_ascii_digit())
        && port_str.parse::<u16>().is_ok()
}

fn is_allowed_loopback_host(host: Option<&str>) -> bool {
    let Some(raw) = host else {
        return false;
    };
    let h = raw.trim();
    if h.is_empty() {
        return false;
    }
    if let Some(rest) = h.strip_prefix('[') {
        let Some((addr, after)) = rest.split_once(']') else {
            return false;
        };
        if addr != "::1" {
            return false;
        }
        if after.is_empty() {
            return true;
        }
        return after.strip_prefix(':').is_some_and(is_valid_port_str);
    }
    let (name, port_opt) = match h.rsplit_once(':') {
        Some((n, p)) => (n, Some(p)),
        None => (h, None),
    };
    if let Some(port_str) = port_opt {
        if !is_valid_port_str(port_str) {
            return false;
        }
    }
    name.eq_ignore_ascii_case("localhost") || name == "127.0.0.1"
}

fn is_allowed_loopback_origin(origin: &str) -> bool {
    let trimmed = origin.trim();
    if trimmed.is_empty() || trimmed.eq_ignore_ascii_case("null") {
        return false;
    }
    let authority = if trimmed.len() >= 7 && trimmed[..7].eq_ignore_ascii_case("http://") {
        &trimmed[7..]
    } else if trimmed.len() >= 8 && trimmed[..8].eq_ignore_ascii_case("https://") {
        &trimmed[8..]
    } else {
        return false;
    };
    if authority.contains(['/', '?', '#', '@']) {
        return false;
    }
    is_allowed_loopback_host(Some(authority))
}

fn constant_time_eq(a: &[u8], b: &[u8]) -> bool {
    let max_len = a.len().max(b.len());
    let mut diff = a.len() ^ b.len();
    for i in 0..max_len {
        let x = a.get(i).copied().unwrap_or(0);
        let y = b.get(i).copied().unwrap_or(0);
        diff |= (x ^ y) as usize;
    }
    diff == 0
}

fn percent_decode_lossy(input: &str) -> String {
    let bytes = input.as_bytes();
    let mut out = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            let hi = (bytes[i + 1] as char).to_digit(16);
            let lo = (bytes[i + 2] as char).to_digit(16);
            if let (Some(h), Some(l)) = (hi, lo) {
                out.push(((h << 4) | l) as u8);
                i += 3;
                continue;
            }
        }
        out.push(bytes[i]);
        i += 1;
    }
    String::from_utf8_lossy(&out).into_owned()
}

fn mime_for_asset(path: &std::path::Path) -> &'static str {
    match path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase()
        .as_str()
    {
        "png" => "image/png",
        "gif" => "image/gif",
        "webp" => "image/webp",
        "svg" => "image/svg+xml",
        "jpg" | "jpeg" => "image/jpeg",
        _ => "application/octet-stream",
    }
}

fn handle_http_client(
    mut stream: TcpStream,
    runtime: Arc<Mutex<HostRuntime>>,
    bridge_token: Option<Arc<str>>,
    _conn_guard: HttpConnGuard,
) {
    let _ = stream.set_read_timeout(Some(HTTP_IO_TIMEOUT));
    let _ = stream.set_write_timeout(Some(HTTP_IO_TIMEOUT));

    let mut reader = BufReader::new(match stream.try_clone() {
        Ok(s) => s,
        Err(_) => return,
    });

    let request_line = match read_line_bounded(&mut reader, 4096) {
        Ok(Some(line)) => line,
        Ok(None) => return,
        Err(_) => {
            send_http_json(
                &mut stream,
                "414 URI Too Long",
                "{\"error\":\"Request line too large\"}",
            );
            return;
        }
    };

    let parts: Vec<&str> = request_line.split_whitespace().collect();
    if parts.len() != 3 {
        send_http_json(
            &mut stream,
            "400 Bad Request",
            "{\"error\":\"Malformed HTTP request line\"}",
        );
        return;
    }
    let http_method = parts[0];
    let raw_path = parts[1];
    let raw_no_query = raw_path.split('?').next().unwrap_or(raw_path);
    let clean_path = percent_decode_lossy(raw_no_query);

    let mut header_lines = 0usize;
    let mut header_bytes = request_line.len();
    let mut content_length: Option<usize> = None;
    let mut host_header: Option<String> = None;
    let mut origin_header: Option<String> = None;
    let mut auth_bearer: Option<String> = None;
    let mut custom_token: Option<String> = None;

    loop {
        let line = match read_line_bounded(&mut reader, MAX_HTTP_HEADER_BYTES) {
            Ok(Some(l)) => l,
            Ok(None) => break,
            Err(_) => {
                send_http_json(
                    &mut stream,
                    "431 Request Header Fields Too Large",
                    "{\"error\":\"Header line too large\"}",
                );
                return;
            }
        };
        header_bytes = header_bytes.saturating_add(line.len());
        if header_bytes > MAX_HTTP_HEADER_BYTES {
            send_http_json(
                &mut stream,
                "431 Request Header Fields Too Large",
                "{\"error\":\"Headers exceeded 8192 bytes\"}",
            );
            return;
        }
        let trimmed = line.trim();
        if trimmed.is_empty() {
            break;
        }
        header_lines += 1;
        if header_lines > MAX_HTTP_HEADER_LINES {
            send_http_json(
                &mut stream,
                "431 Request Header Fields Too Large",
                "{\"error\":\"Too many header lines\"}",
            );
            return;
        }
        let Some((k, v)) = trimmed.split_once(':') else {
            send_http_json(
                &mut stream,
                "400 Bad Request",
                "{\"error\":\"Malformed HTTP header\"}",
            );
            return;
        };
        let key = k.trim();
        let val = v.trim();

        if key.eq_ignore_ascii_case("transfer-encoding") {
            send_http_json(
                &mut stream,
                "400 Bad Request",
                "{\"error\":\"Transfer-Encoding is not supported\"}",
            );
            return;
        } else if key.eq_ignore_ascii_case("content-length") {
            if val.is_empty() || !val.bytes().all(|b| b.is_ascii_digit()) {
                send_http_json(
                    &mut stream,
                    "400 Bad Request",
                    "{\"error\":\"Invalid Content-Length\"}",
                );
                return;
            }
            let Ok(parsed_len) = val.parse::<usize>() else {
                send_http_json(
                    &mut stream,
                    "413 Payload Too Large",
                    "{\"error\":\"Content-Length overflow\"}",
                );
                return;
            };
            if let Some(prev) = content_length {
                if prev != parsed_len {
                    send_http_json(
                        &mut stream,
                        "400 Bad Request",
                        "{\"error\":\"Conflicting Content-Length headers\"}",
                    );
                    return;
                }
            }
            content_length = Some(parsed_len);
        } else if key.eq_ignore_ascii_case("host") {
            host_header = Some(val.to_string());
        } else if key.eq_ignore_ascii_case("origin") {
            origin_header = Some(val.to_string());
        } else if key.eq_ignore_ascii_case("authorization") {
            if let Some((scheme, creds)) = val.split_once(char::is_whitespace) {
                if scheme.eq_ignore_ascii_case("bearer") {
                    auth_bearer = Some(creds.trim().to_string());
                }
            }
        } else if key.eq_ignore_ascii_case("x-ghostshell-token") {
            custom_token = Some(val.to_string());
        }
    }

    if !is_allowed_loopback_host(host_header.as_deref()) {
        send_http_json(
            &mut stream,
            "403 Forbidden",
            "{\"error\":\"Invalid or non-loopback Host header\"}",
        );
        return;
    }

    if let Some(len) = content_length {
        if len > MAX_HTTP_BODY_BYTES {
            send_http_json(
                &mut stream,
                "413 Payload Too Large",
                "{\"error\":\"Request body exceeded 16 MiB cap\"}",
            );
            return;
        }
    }

    if http_method.eq_ignore_ascii_case("OPTIONS") {
        let resp = "HTTP/1.1 204 No Content\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        let _ = stream.write_all(resp.as_bytes());
        let _ = stream.flush();
        return;
    }

    if http_method.eq_ignore_ascii_case("GET") && clean_path.starts_with("/health") {
        let rt = runtime.lock();
        let body = json!({
            "status": "ok",
            "version": "2.0.0",
            "catalog_count": rt.engine.catalog.len(),
            "companions": rt.engine.companions.len(),
            "auth_required": true,
        })
        .to_string();
        send_http_json(&mut stream, "200 OK", &body);
        return;
    }

    if http_method.eq_ignore_ascii_case("GET") && clean_path.starts_with("/assets/characters/") {
        let rel = clean_path
            .strip_prefix("/assets/characters/")
            .unwrap_or("")
            .trim_matches('/');
        if rel.is_empty() || rel.contains("..") || rel.contains('\\') || rel.contains('\0') {
            send_http_json(
                &mut stream,
                "400 Bad Request",
                "{\"error\":\"Invalid asset path\"}",
            );
            return;
        }
        let (shell_id, file_part) = match rel.split_once('/') {
            Some((s, f)) => (s.trim(), f.trim()),
            None => (rel.trim(), ""),
        };
        let data_dir = runtime.lock().data_dir.clone();
        let resolved = if file_part.is_empty() || file_part.eq_ignore_ascii_case("preview") {
            resolve_character_preview_sprite(shell_id, data_dir.as_deref())
        } else {
            resolve_character_asset_file(shell_id, file_part, data_dir.as_deref())
                .or_else(|| resolve_character_preview_sprite(shell_id, data_dir.as_deref()))
        };

        if let Some(asset_path) = resolved {
            if let Ok(bytes) = std::fs::read(&asset_path) {
                let mime = mime_for_asset(&asset_path);
                let header = format!(
                    "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nX-Content-Type-Options: nosniff\r\nCache-Control: public, max-age=3600\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    mime,
                    bytes.len()
                );
                let _ = stream.write_all(header.as_bytes());
                let _ = stream.write_all(&bytes);
                let _ = stream.flush();
                return;
            }
        }

        send_http_json(
            &mut stream,
            "404 Not Found",
            "{\"error\":\"Character sprite not found\"}",
        );
        return;
    }

    if !http_method.eq_ignore_ascii_case("POST") {
        let status = if http_method.eq_ignore_ascii_case("GET") {
            "404 Not Found"
        } else {
            "405 Method Not Allowed"
        };
        send_http_json(
            &mut stream,
            status,
            "{\"error\":\"Unsupported HTTP method or route\"}",
        );
        return;
    }

    if let Some(ref origin) = origin_header {
        if !is_allowed_loopback_origin(origin) {
            send_http_json(
                &mut stream,
                "403 Forbidden",
                "{\"error\":\"Cross-origin RPC POST rejected\"}",
            );
            return;
        }
    }

    let Some(ref expected_token) = bridge_token else {
        send_http_json(
            &mut stream,
            "401 Unauthorized",
            "{\"error\":\"GHOSTSHELL_BRIDGE_TOKEN not configured\"}",
        );
        return;
    };

    let token_valid = match (auth_bearer.as_deref(), custom_token.as_deref()) {
        (Some(b), Some(c)) => {
            constant_time_eq(b.as_bytes(), expected_token.as_bytes())
                && constant_time_eq(c.as_bytes(), expected_token.as_bytes())
        }
        (Some(b), None) => constant_time_eq(b.as_bytes(), expected_token.as_bytes()),
        (None, Some(c)) => constant_time_eq(c.as_bytes(), expected_token.as_bytes()),
        (None, None) => false,
    };

    if !token_valid {
        send_http_json(
            &mut stream,
            "401 Unauthorized",
            "{\"error\":\"Invalid or missing bearer token\"}",
        );
        return;
    }

    let body_len = content_length.unwrap_or(0);
    let mut body_buf = vec![0u8; body_len];
    if body_len > 0 && reader.read_exact(&mut body_buf).is_err() {
        send_http_json(
            &mut stream,
            "400 Bad Request",
            "{\"error\":\"Incomplete HTTP request body\"}",
        );
        return;
    }

    let raw_body = String::from_utf8_lossy(&body_buf);
    let reply = dispatch_rpc(&raw_body, &runtime).unwrap_or_else(|| "{}".to_string());
    send_http_json(&mut stream, "200 OK", &reply);
}

fn read_checkpoint_raw(explicit_override: Option<&str>) -> Option<String> {
    if let Some(p) = explicit_override {
        let trimmed = p.trim();
        if trimmed.is_empty() {
            return None;
        }
        return std::fs::read_to_string(trimmed).ok();
    }
    if let Ok(env_p) = std::env::var("GHOSTNSHELL_CHECKPOINT_PATH") {
        let trimmed = env_p.trim();
        if !trimmed.is_empty() {
            return std::fs::read_to_string(trimmed).ok();
        }
    }

    // Primary fast-path: resolve relative to the host_bridge binary (`<workspace>/target/<profile>/host_bridge`)
    // in a single file-open syscall without pre-statting CWD, guaranteeing 1:1 parity with `bridge.js`
    // regardless of the caller's working directory.
    if let Ok(exe) = std::env::current_exe() {
        if let Some(exe_dir) = exe.parent() {
            if let Some(ws_dir) = exe_dir.parent().and_then(|p| p.parent()) {
                let primary = ws_dir.join("PROGRESS_CHECKPOINT.json");
                if let Ok(raw) = std::fs::read_to_string(&primary) {
                    return Some(raw);
                }
            }
            let mut cur = Some(exe_dir);
            for depth in 0..6 {
                let Some(dir) = cur else { break };
                if depth != 2 {
                    let cand = dir.join("PROGRESS_CHECKPOINT.json");
                    if cand.is_file() {
                        if let Ok(raw) = std::fs::read_to_string(&cand) {
                            return Some(raw);
                        }
                    }
                }
                cur = dir.parent();
            }
        }
    }

    // Fallback when binary is installed standalone outside the workspace tree
    let direct_candidates = [
        PathBuf::from("PROGRESS_CHECKPOINT.json"),
        PathBuf::from("GhostNShell 2.0").join("PROGRESS_CHECKPOINT.json"),
    ];
    for cand in direct_candidates {
        if cand.is_file() {
            if let Ok(raw) = std::fs::read_to_string(&cand) {
                return Some(raw);
            }
        }
    }

    if let Ok(cwd) = std::env::current_dir() {
        let mut cur = cwd.parent();
        for _ in 0..5 {
            let Some(dir) = cur else { break };
            let cand = dir.join("PROGRESS_CHECKPOINT.json");
            if cand.is_file() {
                if let Ok(raw) = std::fs::read_to_string(&cand) {
                    return Some(raw);
                }
            }
            cur = dir.parent();
        }
    }

    None
}

fn parse_checkpoint_summary(raw: &str) -> Option<Value> {
    let cp: Value = serde_json::from_str(raw).ok()?;
    let obj = cp.as_object()?;
    let milestones = obj
        .get("completed_milestones")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    let active_tasks = obj
        .get("active_tasks")
        .and_then(|v| v.as_array())
        .cloned()
        .unwrap_or_default();
    let seq = obj
        .get("checkpoint_seq")
        .and_then(|v| {
            v.as_i64()
                .or_else(|| v.as_u64().and_then(|u| i64::try_from(u).ok()))
                .or_else(|| {
                    v.as_f64()
                        .filter(|f| f.is_finite())
                        .map(|f| f.trunc() as i64)
                })
        })
        .unwrap_or(0);
    let ts = obj
        .get("timestamp_utc")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    let sha = obj
        .get("latest_git_commit_sha")
        .and_then(|v| v.as_str())
        .unwrap_or("uncommitted");
    let last_milestone = milestones.last().cloned().unwrap_or(Value::Null);
    let sha256 = obj.get("sha256_checksum").cloned().unwrap_or(Value::Null);

    Some(json!({
        "checkpoint_seq": seq,
        "timestamp_utc": ts,
        "latest_git_commit_sha": sha,
        "completed_milestones_count": milestones.len(),
        "last_milestone": last_milestone,
        "active_tasks": active_tasks,
        "sha256_checksum": sha256,
    }))
}

#[derive(Clone, Copy, Serialize)]
struct HookTelemetryMeta {
    phase: &'static str,
    #[serde(rename = "companionReaction")]
    companion_reaction: &'static str,
    #[serde(rename = "slaBudgetMs")]
    sla_budget_ms: u64,
}

fn hook_reaction_meta(hook_name: &str) -> (HookTelemetryMeta, Option<&'static str>) {
    let lower = hook_name.to_ascii_lowercase();
    let (phase, companion_reaction, decision) = match lower.as_str() {
        "sessionstart" | "session-start" => ("session_init", "greet_rehydrate", None),
        "pretooluse" | "pre-tool-use" => ("tool_prepare", "attentive_cast", Some("allow")),
        "posttooluse" | "post-tool-use" => ("tool_complete", "nod_acknowledge", None),
        "preinvocation" | "pre-invocation" => ("turn_prepare", "focus_listen", None),
        "stop" => ("session_stop", "rest_settle", Some("allow")),
        _ => ("custom_hook", "idle_pulse", None),
    };
    (
        HookTelemetryMeta {
            phase,
            companion_reaction,
            sla_budget_ms: 150,
        },
        decision,
    )
}

#[derive(Serialize)]
struct InjectSystemMessageBody {
    #[serde(rename = "systemMessage")]
    system_message: String,
}

#[derive(Serialize)]
struct InjectStepOut {
    #[serde(rename = "systemMessage")]
    system_message: InjectSystemMessageBody,
}

#[derive(Serialize)]
struct FastOfflineHookResponse<'a> {
    hook: &'a str,
    timestamp: u64,
    #[serde(rename = "offlineSafe")]
    offline_safe: bool,
    result: &'static str,
    status: &'static str,
    telemetry: HookTelemetryMeta,
    #[serde(skip_serializing_if = "Option::is_none")]
    decision: Option<&'static str>,
    #[serde(rename = "checkpointSummary", skip_serializing_if = "Option::is_none")]
    checkpoint_summary: Option<Value>,
    #[serde(rename = "injectSteps", skip_serializing_if = "Option::is_none")]
    inject_steps: Option<[InjectStepOut; 1]>,
}

fn append_hook_telemetry_line(telemetry_path_override: Option<&str>, line: &[u8]) {
    let env_val;
    let raw = match telemetry_path_override {
        Some(p) => p,
        None => match std::env::var("GHOSTNSHELL_HOOK_TELEMETRY_PATH") {
            Ok(v) => {
                env_val = v;
                env_val.as_str()
            }
            Err(_) => return,
        },
    };
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return;
    }
    let mut opts = std::fs::OpenOptions::new();
    opts.create(true).append(true);
    match opts.open(trimmed) {
        Ok(mut file) => {
            let _ = file.write_all(line);
        }
        Err(err) if err.kind() == std::io::ErrorKind::NotFound => {
            if let Some(parent) = std::path::Path::new(trimmed).parent() {
                if !parent.as_os_str().is_empty() && std::fs::create_dir_all(parent).is_ok() {
                    if let Ok(mut file) = opts.open(trimmed) {
                        let _ = file.write_all(line);
                    }
                }
            }
        }
        Err(_) => {}
    }
}

fn build_fast_offline_hook_response<'a>(
    hook_name: &'a str,
    checkpoint_override: Option<&str>,
) -> FastOfflineHookResponse<'a> {
    let timestamp = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0);
    let (telemetry, decision) = hook_reaction_meta(hook_name);
    let is_session_start = hook_name.eq_ignore_ascii_case("sessionstart")
        || hook_name.eq_ignore_ascii_case("session-start");

    let mut checkpoint_summary = None;
    let mut inject_steps = None;
    if is_session_start {
        if let Some(summary) = read_checkpoint_raw(checkpoint_override)
            .as_deref()
            .and_then(parse_checkpoint_summary)
        {
            let seq = summary
                .get("checkpoint_seq")
                .and_then(|v| v.as_i64())
                .unwrap_or(0);
            let commit = summary
                .get("latest_git_commit_sha")
                .and_then(|v| v.as_str())
                .unwrap_or("uncommitted");
            let milestones_cnt = summary
                .get("completed_milestones_count")
                .and_then(|v| v.as_u64())
                .unwrap_or(0);
            let active_cnt = summary
                .get("active_tasks")
                .and_then(|v| v.as_array())
                .map(|a| a.len())
                .unwrap_or(0);
            let msg = format!(
                "[GhostNShell 2.0 Checkpoint Rehydration] seq={}, commit={}, milestones={}, active_tasks={}",
                seq, commit, milestones_cnt, active_cnt
            );
            checkpoint_summary = Some(summary);
            inject_steps = Some([InjectStepOut {
                system_message: InjectSystemMessageBody {
                    system_message: msg,
                },
            }]);
        }
    }

    FastOfflineHookResponse {
        hook: hook_name,
        timestamp,
        offline_safe: true,
        result: "continue",
        status: "ok",
        telemetry,
        decision,
        checkpoint_summary,
        inject_steps,
    }
}

#[cfg(test)]
fn build_offline_hook_payload(hook_name: &str, checkpoint_override: Option<&str>) -> Value {
    serde_json::to_value(build_fast_offline_hook_response(
        hook_name,
        checkpoint_override,
    ))
    .unwrap_or(Value::Null)
}

fn parse_hook_cli_args(args: &[String]) -> (bool, Option<String>, Option<String>) {
    let mut hook_arg_present = false;
    let mut hook_name: Option<String> = None;
    let mut checkpoint_override: Option<String> = None;
    let mut k = 0;
    while k < args.len() {
        let arg = args[k].as_str();
        if arg == "--hook" {
            hook_arg_present = true;
            if let Some(val) = args.get(k + 1) {
                if !val.starts_with('-') {
                    hook_name = Some(val.clone());
                    k += 1;
                }
            }
        } else if let Some(rest) = arg.strip_prefix("--hook=") {
            hook_arg_present = true;
            hook_name = Some(rest.to_string());
        } else if arg == "--checkpoint-path" {
            if let Some(val) = args.get(k + 1) {
                if !val.starts_with('-') {
                    checkpoint_override = Some(val.clone());
                    k += 1;
                } else {
                    checkpoint_override = Some(String::new());
                }
            } else {
                checkpoint_override = Some(String::new());
            }
        } else if let Some(rest) = arg.strip_prefix("--checkpoint-path=") {
            checkpoint_override = Some(rest.to_string());
        }
        k += 1;
    }
    (hook_arg_present, hook_name, checkpoint_override)
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();

    // Ultra-fast <25ms native `--hook <HookName>` fast-path (bypasses full engine startup & teardown)
    let (hook_arg_present, hook_name, checkpoint_override) = parse_hook_cli_args(&args);

    if hook_arg_present {
        let Some(ref name) = hook_name else {
            let _ = std::io::stderr().write_all(b"Error: --hook requires a non-empty hook name\n");
            std::process::exit(2);
        };
        if name.trim().is_empty() {
            let _ = std::io::stderr().write_all(b"Error: --hook requires a non-empty hook name\n");
            std::process::exit(2);
        };

        let mut buf = Vec::with_capacity(896);
        let resp = build_fast_offline_hook_response(name, checkpoint_override.as_deref());
        let _ = serde_json::to_writer(&mut buf, &resp);
        buf.push(b'\n');

        append_hook_telemetry_line(None, &buf);

        {
            let mut stdout = std::io::stdout().lock();
            let _ = stdout.write_all(&buf);
            let _ = stdout.flush();
        }
        std::process::exit(0);
    }

    let mut http_port: Option<u16> = None;
    let mut stdio_enabled = true;
    let mut width = 1920u32;
    let mut height = 1080u32;
    let mut spawn_default = true;
    let mut cli_data_dir: Option<PathBuf> = None;
    let mut cli_settings_path: Option<PathBuf> = None;
    let mut ephemeral = false;
    let mut cli_bridge_token: Option<String> = None;

    let mut i = 0;
    while i < args.len() {
        match args[i].as_str() {
            "--http" => {
                if let Some(p) = args.get(i + 1) {
                    http_port = p.parse::<u16>().ok();
                    i += 1;
                }
            }
            "--http-only" => {
                stdio_enabled = false;
                if let Some(p) = args.get(i + 1) {
                    http_port = p.parse::<u16>().ok();
                    i += 1;
                }
            }
            "--token" => {
                if let Some(tok) = args.get(i + 1) {
                    if !tok.trim().is_empty() && !tok.starts_with("--") {
                        cli_bridge_token = Some(tok.trim().to_string());
                        i += 1;
                    }
                }
            }
            "--width" => {
                if let Some(w) = args.get(i + 1).and_then(|s| s.parse::<u32>().ok()) {
                    width = w;
                    i += 1;
                }
            }
            "--height" => {
                if let Some(h) = args.get(i + 1).and_then(|s| s.parse::<u32>().ok()) {
                    height = h;
                    i += 1;
                }
            }
            "--no-default-spawn" => {
                spawn_default = false;
            }
            "--ephemeral" => {
                ephemeral = true;
            }
            "--settings-path" => {
                if let Some(p) = args.get(i + 1) {
                    if !p.trim().is_empty() {
                        cli_settings_path = Some(PathBuf::from(p));
                    }
                    i += 1;
                }
            }
            "--data-dir" => {
                if let Some(d) = args.get(i + 1) {
                    if !d.trim().is_empty() {
                        cli_data_dir = Some(PathBuf::from(d));
                    }
                    i += 1;
                }
            }
            _ => {}
        }
        i += 1;
    }

    let env_data_dir = std::env::var("GHOSTNSHELL_DATA_DIR")
        .ok()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(PathBuf::from);

    let effective_data_dir = if ephemeral {
        None
    } else {
        cli_data_dir
            .or(env_data_dir)
            .or_else(|| {
                cli_settings_path
                    .as_ref()
                    .and_then(|p| p.parent().map(|d| d.to_path_buf()))
            })
            .or_else(|| {
                if http_port.is_some() {
                    Some(HostRuntime::default_persistent_data_dir())
                } else {
                    None
                }
            })
    };

    let runtime = std::sync::LazyLock::new(|| {
        Arc::new(Mutex::new(HostRuntime::with_data_dir(
            width,
            height,
            spawn_default,
            effective_data_dir,
            cli_settings_path,
        )))
    });
    if !ephemeral || spawn_default {
        std::sync::LazyLock::force(&runtime);
    }

    let bridge_token: Option<Arc<str>> = cli_bridge_token
        .or_else(|| {
            std::env::var("GHOSTSHELL_BRIDGE_TOKEN")
                .ok()
                .map(|s| s.trim().to_string())
                .filter(|s| !s.is_empty())
        })
        .map(Arc::<str>::from);

    let http_handle = if let Some(port) = http_port {
        match TcpListener::bind(("127.0.0.1", port)) {
            Ok(listener) => {
                if let Ok(local_addr) = listener.local_addr() {
                    let mut err = std::io::stderr().lock();
                    let _ = writeln!(err, "GHOSTSHELL_HTTP_BOUND=127.0.0.1:{}", local_addr.port());
                    let _ = err.flush();
                }
                let rt_clone = Arc::clone(&runtime);
                let tok_clone = bridge_token.clone();
                Some(std::thread::spawn(move || {
                    for mut stream in listener.incoming().flatten() {
                        let Some(guard) = try_acquire_http_slot() else {
                            send_http_json(
                                &mut stream,
                                "503 Service Unavailable",
                                "{\"error\":\"Too many concurrent HTTP connections\"}",
                            );
                            continue;
                        };
                        let rt_conn = Arc::clone(&rt_clone);
                        let tok_conn = tok_clone.clone();
                        std::thread::spawn(move || {
                            handle_http_client(stream, rt_conn, tok_conn, guard);
                        });
                    }
                }))
            }
            Err(_) => None,
        }
    } else {
        None
    };

    if stdio_enabled {
        let stdin = std::io::stdin();
        let stdout_writer = Arc::new(Mutex::new(std::io::stdout()));
        let mut active_workers: Vec<std::thread::JoinHandle<()>> = Vec::new();
        // One desktop stage can advance at a time. Keep its serialized reply
        // on this stdio connection only, including already-drained hooks.
        let mut last_step: Option<(u64, String)> = None;
        for line in stdin.lock().lines() {
            let Ok(line) = line else {
                break;
            };
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            active_workers.retain(|h| !h.is_finished());
            let Ok(request) = serde_json::from_str::<Value>(trimmed) else {
                let mut out = stdout_writer.lock();
                let _ = writeln!(
                    out,
                    "{}",
                    json!({"jsonrpc":"2.0","id":null,"error":{"code":-32700,"message":"Parse error"}})
                );
                let _ = out.flush();
                continue;
            };
            let method = request.get("method").and_then(Value::as_str).unwrap_or("");
            let ticket = request["params"]["stage_receipt"].as_u64();
            // Reject repeated or reordered tickets without consuming hooks twice.
            // Callers can still retrieve the original bytes with recover_stage_tick.
            if method == "engine.tick"
                && ticket
                    .zip(last_step.as_ref())
                    .is_some_and(|(next, (previous, _))| next <= *previous)
            {
                let error = json!({"jsonrpc":"2.0", "id":request["id"],
                    "error":{"code":-32009, "message":"Stage ticket already consumed"}});
                let mut out = stdout_writer.lock();
                let _ = writeln!(out, "{}", error);
                let _ = out.flush();
                continue;
            }
            if method == "bridge.recover_stage_tick" {
                // No dispatch on this path. A miss must never re-execute the tick.
                // Keep the original number spellings. A second parse in Rust
                // can round an f64 differently from the renderer's JSON parser.
                let reply = match &last_step {
                    Some((saved, raw)) if Some(*saved) == ticket => json!({
                        "jsonrpc": "2.0", "id": request["id"], "result": raw
                    }),
                    _ => json!({
                        "jsonrpc": "2.0", "id": request["id"],
                        "error": {"code": -32004, "message": "Stage reply unavailable"}
                    }),
                };
                let mut out = stdout_writer.lock();
                let _ = writeln!(out, "{}", reply);
                let _ = out.flush();
                continue;
            }
            let should_offload = matches!(
                method,
                "talk_bar.send"
                    | "ai.chat"
                    | "ai.vision_ooda"
                    | "budget.execute_query"
                    | "budget.query_provider_usage"
                    | "ai.sync_provider_usage"
                    | "ai.get_hub_state"
                    | "ai.list_models"
                    | "ai.set_key"
                    | "ai.set_api_key"
                    | "mcp.client_call"
                    | "onboarding.update"
            );
            let is_tick = method == "engine.tick";
            if should_offload {
                let rt_bg = Arc::clone(&runtime);
                let out_bg = Arc::clone(&stdout_writer);
                active_workers.push(std::thread::spawn(move || {
                    if let Some(resp) = dispatch_request(request, || &rt_bg) {
                        let mut out = out_bg.lock();
                        let _ = writeln!(out, "{}", resp);
                        let _ = out.flush();
                    }
                }));
            } else if let Some(resp) = dispatch_request(request, || &runtime) {
                let mut out = stdout_writer.lock();
                let _ = writeln!(out, "{}", resp);
                let _ = out.flush();
                if is_tick {
                    last_step = ticket.map(|id| (id, resp));
                }
            }
        }
        for handle in active_workers {
            let _ = handle.join();
        }
    } else if let Some(h) = http_handle {
        let _ = h.join();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_offline_hook_fast_path_contracts() {
        let tmp_dir = std::env::temp_dir().join("ghostnshell_host_bridge_hook_unit");
        let _ = std::fs::create_dir_all(&tmp_dir);
        let cp_file = tmp_dir.join("PROGRESS_CHECKPOINT.json");
        std::fs::write(
            &cp_file,
            r#"{
                "checkpoint_seq": 9,
                "timestamp_utc": "2026-10-27T04:30:00Z",
                "latest_git_commit_sha": "bf8fc26c1cc5ae7cd45a9f71161ee69bf68446cb",
                "completed_milestones": ["M1", "M2", "M8 → 完璧 🚀"],
                "active_tasks": null,
                "sha256_checksum": "deadbeef"
            }"#,
        )
        .unwrap();

        let cp_str = cp_file.to_string_lossy().to_string();
        let s_out = build_offline_hook_payload("SessionStart", Some(&cp_str));
        assert_eq!(s_out["hook"], "SessionStart");
        assert_eq!(s_out["offlineSafe"], true);
        assert_eq!(s_out["result"], "continue");
        assert_eq!(s_out["status"], "ok");
        assert_eq!(s_out["checkpointSummary"]["checkpoint_seq"], 9);
        assert_eq!(s_out["checkpointSummary"]["completed_milestones_count"], 3);
        assert_eq!(s_out["checkpointSummary"]["last_milestone"], "M8 → 完璧 🚀");
        assert_eq!(s_out["checkpointSummary"]["active_tasks"], json!([]));
        let injected = s_out["injectSteps"][0]["systemMessage"]["systemMessage"]
            .as_str()
            .unwrap();
        assert!(injected.contains("seq=9"));
        assert!(injected.contains("commit=bf8fc26c1cc5ae7cd45a9f71161ee69bf68446cb"));

        let missing_cp = tmp_dir
            .join("DOES_NOT_EXIST.json")
            .to_string_lossy()
            .to_string();
        let s_missing = build_offline_hook_payload("SessionStart", Some(&missing_cp));
        assert_eq!(s_missing["offlineSafe"], true);
        assert_eq!(s_missing["result"], "continue");
        assert!(s_missing.get("checkpointSummary").is_none());
        assert!(s_missing.get("injectSteps").is_none());

        // Non-object JSON roots (`null`, `[]`, `123`, `"str"`, `false`) must NOT fabricate seq=0
        for non_obj in ["null", "[]", "123", "\"str\"", "false"] {
            assert!(
                parse_checkpoint_summary(non_obj).is_none(),
                "Non-object JSON {} should be rejected",
                non_obj
            );
        }

        // CLI argument parser guards against swallowing adjacent flags
        let flag_collision = vec![
            "--hook".to_string(),
            "--checkpoint-path".to_string(),
            cp_str.clone(),
        ];
        let (present, name, _) = parse_hook_cli_args(&flag_collision);
        assert!(present);
        assert!(name.is_none());

        let rev_collision = vec![
            "--checkpoint-path".to_string(),
            "--hook".to_string(),
            "SessionStart".to_string(),
        ];
        let (present2, name2, cp2) = parse_hook_cli_args(&rev_collision);
        assert!(present2);
        assert_eq!(name2.as_deref(), Some("SessionStart"));
        assert_eq!(cp2.as_deref(), Some(""));

        for (allow_hook, exp_phase, exp_reaction) in [
            ("PreToolUse", "tool_prepare", "attentive_cast"),
            ("pre-tool-use", "tool_prepare", "attentive_cast"),
            ("Stop", "session_stop", "rest_settle"),
            ("stop", "session_stop", "rest_settle"),
        ] {
            let p = build_offline_hook_payload(allow_hook, None);
            assert_eq!(p["hook"], allow_hook);
            assert_eq!(p["offlineSafe"], true);
            assert_eq!(p["result"], "continue");
            assert_eq!(p["status"], "ok");
            assert_eq!(p["decision"], "allow");
            assert_eq!(p["telemetry"]["phase"], exp_phase);
            assert_eq!(p["telemetry"]["companionReaction"], exp_reaction);
            assert_eq!(p["telemetry"]["slaBudgetMs"], 150);
        }

        let raw_session = serde_json::to_string(&build_fast_offline_hook_response(
            "SessionStart",
            Some(&cp_str),
        ))
        .unwrap();
        assert!(raw_session.starts_with("{\"hook\":\"SessionStart\",\"timestamp\":"));

        for (passthrough_hook, exp_phase, exp_reaction) in [
            ("SessionStart", "session_init", "greet_rehydrate"),
            ("session-start", "session_init", "greet_rehydrate"),
            ("PostToolUse", "tool_complete", "nod_acknowledge"),
            ("post-tool-use", "tool_complete", "nod_acknowledge"),
            ("PreInvocation", "turn_prepare", "focus_listen"),
            ("pre-invocation", "turn_prepare", "focus_listen"),
            ("CustomPing", "custom_hook", "idle_pulse"),
        ] {
            let p = build_offline_hook_payload(passthrough_hook, Some(&missing_cp));
            assert_eq!(p["hook"], passthrough_hook);
            assert_eq!(p["offlineSafe"], true);
            assert_eq!(p["result"], "continue");
            assert_eq!(p["status"], "ok");
            assert!(p.get("decision").is_none());
            assert_eq!(p["telemetry"]["phase"], exp_phase);
            assert_eq!(p["telemetry"]["companionReaction"], exp_reaction);
            assert_eq!(p["telemetry"]["slaBudgetMs"], 150);
        }

        let telem_file = tmp_dir.join("hook_telemetry.jsonl");
        let telem_str = format!("  {}  ", telem_file.to_string_lossy());
        append_hook_telemetry_line(Some("   "), b"{\"ignored\":true}\n");
        assert!(!telem_file.exists());
        append_hook_telemetry_line(Some(&telem_str), b"{\"hook\":\"Stop\"}\n");
        append_hook_telemetry_line(Some(&telem_str), b"{\"hook\":\"PreToolUse\"}\n");
        let written = std::fs::read_to_string(&telem_file).unwrap();
        assert_eq!(written.lines().count(), 2);

        // Nested missing parent directory is created lazily; existing directory target is non-blocking no-op
        let nested_telem = tmp_dir
            .join("nested_a")
            .join("nested_b")
            .join("hooks.jsonl");
        append_hook_telemetry_line(
            Some(&nested_telem.to_string_lossy()),
            b"{\"hook\":\"Stop\"}\n",
        );
        assert_eq!(
            std::fs::read_to_string(&nested_telem)
                .unwrap()
                .lines()
                .count(),
            1
        );
        append_hook_telemetry_line(Some(&tmp_dir.to_string_lossy()), b"{\"ignored\":true}\n");

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    fn send_raw_http_over_loopback(
        runtime: &Arc<Mutex<HostRuntime>>,
        token: Option<&str>,
        raw_request: &[u8],
    ) -> String {
        let listener = TcpListener::bind(("127.0.0.1", 0)).unwrap();
        let addr = listener.local_addr().unwrap();
        let rt_clone = Arc::clone(runtime);
        let tok_arc = token.map(Arc::<str>::from);
        let server_thread = std::thread::spawn(move || {
            if let Ok((stream, _)) = listener.accept() {
                if let Some(guard) = try_acquire_http_slot() {
                    handle_http_client(stream, rt_clone, tok_arc, guard);
                }
            }
        });
        let mut client = TcpStream::connect(addr).unwrap();
        client.write_all(raw_request).unwrap();
        client.flush().unwrap();
        let mut response = String::new();
        let _ = client.read_to_string(&mut response);
        let _ = server_thread.join();
        response
    }

    #[test]
    fn test_http_loopback_guards_and_bearer_auth() {
        assert!(is_allowed_loopback_host(Some("127.0.0.1")));
        assert!(is_allowed_loopback_host(Some("127.0.0.1:4173")));
        assert!(is_allowed_loopback_host(Some("localhost:8080")));
        assert!(is_allowed_loopback_host(Some("[::1]:9000")));
        assert!(!is_allowed_loopback_host(None));
        assert!(!is_allowed_loopback_host(Some("evil.example:80")));
        assert!(!is_allowed_loopback_host(Some("127.0.0.1.evil.example:80")));

        assert!(is_allowed_loopback_origin("http://127.0.0.1:4173"));
        assert!(is_allowed_loopback_origin("http://localhost:4173"));
        assert!(is_allowed_loopback_origin("https://[::1]:8443"));
        assert!(!is_allowed_loopback_origin("null"));
        assert!(!is_allowed_loopback_origin("https://evil.example"));
        assert!(!is_allowed_loopback_origin("http://localhost.evil.example"));
        assert!(!is_allowed_loopback_origin("http://127.0.0.1@evil.example"));

        assert!(constant_time_eq(b"secret-abc", b"secret-abc"));
        assert!(!constant_time_eq(b"secret-abc", b"secret-abd"));
        assert!(!constant_time_eq(b"secret-abc", b"secret-ab"));

        let runtime = Arc::new(Mutex::new(HostRuntime::with_data_dir(
            1280, 720, false, None, None,
        )));

        // 1. Bad Host rejected with 403
        let bad_host = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"GET /health HTTP/1.1\r\nHost: evil.example\r\n\r\n",
        );
        assert!(bad_host.starts_with("HTTP/1.1 403 Forbidden"));
        assert!(!bad_host.contains("Access-Control-Allow-Origin: *"));

        // 2. Transfer-Encoding smuggling attempt rejected with 400
        let te_smuggle = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nTransfer-Encoding: chunked\r\n\r\n0\r\n\r\n",
        );
        assert!(te_smuggle.starts_with("HTTP/1.1 400 Bad Request"));

        // 3. Conflicting duplicate Content-Length rejected with 400
        let dup_cl = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 2\r\nContent-Length: 5\r\n\r\n{}",
        );
        assert!(dup_cl.starts_with("HTTP/1.1 400 Bad Request"));

        // 4. Oversized body (> 16 MiB) rejected with 413
        let big_cl = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nContent-Length: 16777217\r\n\r\n",
        );
        assert!(big_cl.starts_with("HTTP/1.1 413 Payload Too Large"));

        // 5. Cross-origin POST rejected with 403
        let bad_origin = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nOrigin: https://evil.example\r\nAuthorization: Bearer tok-123\r\nContent-Length: 2\r\n\r\n{}",
        );
        assert!(bad_origin.starts_with("HTTP/1.1 403 Forbidden"));

        // 6. Missing or wrong token rejected with 401
        let unauth = send_raw_http_over_loopback(
            &runtime,
            Some("tok-123"),
            b"POST / HTTP/1.1\r\nHost: 127.0.0.1\r\nAuthorization: Bearer wrong\r\nContent-Length: 2\r\n\r\n{}",
        );
        assert!(unauth.starts_with("HTTP/1.1 401 Unauthorized"));

        // 7. Valid bearer token + loopback Origin succeeds with 200 and no wildcard CORS
        let rpc_body = b"{\"jsonrpc\":\"2.0\",\"id\":7,\"method\":\"engine.get_snapshots\"}";
        let ok_req = format!(
            "POST / HTTP/1.1\r\nHost: 127.0.0.1:4173\r\nOrigin: http://127.0.0.1:4173\r\nAuthorization: Bearer tok-123\r\nContent-Length: {}\r\n\r\n{}",
            rpc_body.len(),
            std::str::from_utf8(rpc_body).unwrap()
        );
        let ok_resp = send_raw_http_over_loopback(&runtime, Some("tok-123"), ok_req.as_bytes());
        assert!(ok_resp.starts_with("HTTP/1.1 200 OK"));
        assert!(!ok_resp.contains("Access-Control-Allow-Origin: *"));
        assert!(ok_resp.contains("\"id\":7"));
    }
}
