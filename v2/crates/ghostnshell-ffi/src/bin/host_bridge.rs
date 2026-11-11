//! GhostNShell 2.0 — Native Rust Host Bridge (`host_bridge`)
//!
//! Exposes a zero-external-runtime JSON-RPC 2.0 server over stdio and/or HTTP (`127.0.0.1:<port>`)
//! plus binary character sprite serving (`GET /assets/characters/<shell_id>/<file>`) and an
//! ultra-fast `< 25 ms` `--hook <HookName>` CLI fast-path, backed by `ghostnshell_ffi::host_runtime`.

use std::io::{BufRead, BufReader, Read, Write};
use std::net::{TcpListener, TcpStream};
use std::path::PathBuf;
use std::sync::Arc;
use std::time::{SystemTime, UNIX_EPOCH};

use parking_lot::Mutex;
use serde::Serialize;
use serde_json::{json, Value};

use ghostnshell_ffi::host_runtime::{
    dispatch_rpc, resolve_character_asset_file, resolve_character_preview_sprite, HostRuntime,
};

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

fn handle_http_client(mut stream: TcpStream, runtime: Arc<Mutex<HostRuntime>>) {
    let _ = stream.set_read_timeout(Some(std::time::Duration::from_secs(5)));
    let _ = stream.set_write_timeout(Some(std::time::Duration::from_secs(5)));

    let mut reader = BufReader::new(match stream.try_clone() {
        Ok(s) => s,
        Err(_) => return,
    });

    let mut request_line = String::new();
    if reader.read_line(&mut request_line).is_err() || request_line.is_empty() {
        return;
    }

    let parts: Vec<&str> = request_line.split_whitespace().collect();
    let http_method = parts.first().copied().unwrap_or("GET");
    let raw_path = parts.get(1).copied().unwrap_or("/");
    let clean_path = raw_path
        .split('?')
        .next()
        .unwrap_or(raw_path)
        .replace("%20", " ");

    let mut content_length: usize = 0;
    loop {
        let mut line = String::new();
        if reader.read_line(&mut line).is_err() {
            break;
        }
        let trimmed = line.trim();
        if trimmed.is_empty() {
            break;
        }
        if let Some((k, v)) = trimmed.split_once(':') {
            if k.eq_ignore_ascii_case("content-length") {
                content_length = v.trim().parse::<usize>().unwrap_or(0).min(8 * 1024 * 1024);
            }
        }
    }

    if http_method.eq_ignore_ascii_case("OPTIONS") {
        let resp = "HTTP/1.1 204 No Content\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS\r\nAccess-Control-Allow-Headers: Content-Type\r\nContent-Length: 0\r\nConnection: close\r\n\r\n";
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if http_method.eq_ignore_ascii_case("GET") && clean_path.starts_with("/health") {
        let rt = runtime.lock();
        let body = json!({
            "status": "ok",
            "version": "2.0.0",
            "catalog_count": rt.engine.catalog.len(),
            "companions": rt.engine.companions.len(),
        })
        .to_string();
        let resp = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            body.len(),
            body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    if http_method.eq_ignore_ascii_case("GET") && clean_path.starts_with("/assets/characters/") {
        let rel = clean_path
            .strip_prefix("/assets/characters/")
            .unwrap_or("")
            .trim_matches('/');
        if rel.is_empty() || rel.contains("..") {
            let err_body = "{\"error\":\"Invalid asset path\"}";
            let resp = format!(
                "HTTP/1.1 400 Bad Request\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                err_body.len(),
                err_body
            );
            let _ = stream.write_all(resp.as_bytes());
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
                    "HTTP/1.1 200 OK\r\nContent-Type: {}\r\nAccess-Control-Allow-Origin: *\r\nCache-Control: public, max-age=3600\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                    mime,
                    bytes.len()
                );
                let _ = stream.write_all(header.as_bytes());
                let _ = stream.write_all(&bytes);
                return;
            }
        }

        let err_body = "{\"error\":\"Character sprite not found\"}";
        let resp = format!(
            "HTTP/1.1 404 Not Found\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            err_body.len(),
            err_body
        );
        let _ = stream.write_all(resp.as_bytes());
        return;
    }

    let mut body_buf = vec![0u8; content_length];
    if content_length > 0 && reader.read_exact(&mut body_buf).is_err() {
        return;
    }

    let raw_body = String::from_utf8_lossy(&body_buf);
    let reply = dispatch_rpc(&raw_body, &runtime).unwrap_or_else(|| "{}".to_string());
    let resp = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nAccess-Control-Allow-Origin: *\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        reply.len(),
        reply
    );
    let _ = stream.write_all(resp.as_bytes());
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

    let runtime = Arc::new(Mutex::new(HostRuntime::with_data_dir(
        width,
        height,
        spawn_default,
        effective_data_dir,
        cli_settings_path,
    )));

    let http_handle = if let Some(port) = http_port {
        if let Ok(listener) = TcpListener::bind(("127.0.0.1", port)) {
            let rt_clone = Arc::clone(&runtime);
            Some(std::thread::spawn(move || {
                for stream in listener.incoming().flatten() {
                    let rt_conn = Arc::clone(&rt_clone);
                    std::thread::spawn(move || handle_http_client(stream, rt_conn));
                }
            }))
        } else {
            None
        }
    } else {
        None
    };

    if stdio_enabled {
        let stdin = std::io::stdin();
        let stdout_writer = Arc::new(Mutex::new(std::io::stdout()));
        let mut active_workers: Vec<std::thread::JoinHandle<()>> = Vec::new();
        for line in stdin.lock().lines() {
            let Ok(line) = line else {
                break;
            };
            let trimmed = line.trim();
            if trimmed.is_empty() {
                continue;
            }
            active_workers.retain(|h| !h.is_finished());
            let should_offload = serde_json::from_str::<Value>(trimmed)
                .ok()
                .and_then(|v| v.get("method").and_then(|m| m.as_str()).map(String::from))
                .is_some_and(|method| {
                    matches!(
                        method.as_str(),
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
                    )
                });
            if should_offload {
                let raw_owned = trimmed.to_string();
                let rt_bg = Arc::clone(&runtime);
                let out_bg = Arc::clone(&stdout_writer);
                active_workers.push(std::thread::spawn(move || {
                    if let Some(resp) = dispatch_rpc(&raw_owned, &rt_bg) {
                        let mut out = out_bg.lock();
                        let _ = writeln!(out, "{}", resp);
                        let _ = out.flush();
                    }
                }));
            } else if let Some(resp) = dispatch_rpc(trimmed, &runtime) {
                let mut out = stdout_writer.lock();
                let _ = writeln!(out, "{}", resp);
                let _ = out.flush();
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
}
