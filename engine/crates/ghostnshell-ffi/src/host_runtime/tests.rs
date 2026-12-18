//! Unit & Integration Tests for `host_runtime` (`tests.rs`).

use std::io::Write;
use std::sync::Arc;
use std::time::{Duration, Instant};

use parking_lot::Mutex;
use serde_json::{json, Value};

use ghostnshell_ai::LocalGemmaStatus;
use ghostnshell_lab::settings_cascade::ChatAiMode;

use super::*;
use ghostnshell_ai::sha256_hex;
use std::io::{BufRead, BufReader, Read};
use std::net::TcpListener;

fn read_http_json_and_reply(listener: TcpListener, response_json: Value) -> Value {
    reply_after_read(listener, response_json, || {})
}

fn reply_after_read(
    listener: TcpListener,
    response_json: Value,
    before_reply: impl FnOnce(),
) -> Value {
    let (mut stream, _) = listener.accept().expect("accept HTTP request");
    let mut reader = BufReader::new(stream.try_clone().expect("clone stream"));
    let mut content_len = 0usize;
    loop {
        let mut line = String::new();
        let n = reader.read_line(&mut line).expect("read header line");
        if n == 0 || line == "\r\n" || line == "\n" {
            break;
        }
        if let Some((k, v)) = line.split_once(':') {
            if k.trim().eq_ignore_ascii_case("content-length") {
                content_len = v.trim().parse::<usize>().unwrap_or(0);
            }
        }
    }
    let mut body_bytes = vec![0u8; content_len];
    reader.read_exact(&mut body_bytes).expect("read HTTP body");
    before_reply();
    let resp_str = response_json.to_string();
    let http = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
        resp_str.len(),
        resp_str
    );
    stream
        .write_all(http.as_bytes())
        .expect("write HTTP response");
    let _ = stream.flush();
    serde_json::from_slice(&body_bytes).expect("parse request JSON")
}

#[test]
fn test_live_multimodal_token_settlement_and_verify_file() {
    let mut rt = HostRuntime::new(1280, 720, false);
    rt.engine.set_hard_budget_cap(5.0);
    let _ = rt
        .engine
        .set_api_key("gemini", "opaque-live-credential-fixture-9f8e7d6c5b4a3210");

    let large_b64 = "QUJD".repeat(10_000); // 40,000 chars (> 32KB CreateProcessW limit)
    let attach_req = json!({
        "jsonrpc": "2.0",
        "id": 1,
        "method": "ui.multimodal",
        "params": {
            "action": "attach_file",
            "filename": "diagram.png",
            "mime_type": "image/png",
            "byte_size": 30000,
            "preview_base64": format!("data:image/png;base64,{}", large_b64)
        }
    });
    let _ = dispatch_rpc_mut(&attach_req.to_string(), &mut rt).unwrap();

    let listener = TcpListener::bind("127.0.0.1:0").expect("bind local listener");
    let addr = listener.local_addr().expect("local addr");
    let server = std::thread::spawn(move || {
        read_http_json_and_reply(
            listener,
            json!({
                "candidates": [{ "content": { "parts": [{ "text": "Saw your diagram!" }] } }],
                "usageMetadata": { "promptTokenCount": 1000, "candidatesTokenCount": 500 }
            }),
        )
    });

    let query_req = json!({
        "jsonrpc": "2.0",
        "id": 2,
        "method": "budget.execute_query",
        "params": {
            "provider": "gemini",
            "model": "gemini-1.5-flash",
            "prompt": "[Attached file: diagram.png] Describe this.",
            "endpoint_override": format!("http://{}", addr)
        }
    });
    let resp_raw = dispatch_rpc_mut(&query_req.to_string(), &mut rt).unwrap();
    let resp: Value = serde_json::from_str(&resp_raw).unwrap();
    let req_body = server.join().expect("server thread");

    let recv_b64 = req_body
        .pointer("/contents/0/parts/1/inlineData/data")
        .and_then(|v| v.as_str())
        .unwrap_or("");
    assert_eq!(recv_b64, large_b64, "full 40KB base64 must arrive intact");

    let expected_cost = rt
        .engine
        .budget_engine
        .pricing_table
        .calculate_cost("gemini-1.5-flash", 1000, 500)
        .unwrap();
    assert_eq!(resp["result"]["actual_input_tokens"], json!(1000));
    assert_eq!(resp["result"]["actual_output_tokens"], json!(500));
    let spent = rt.engine.get_current_budget_spend();
    assert!(
        (spent - expected_cost).abs() < 1e-12,
        "spent={} vs expected={}",
        spent,
        expected_cost
    );

    let tmp_file = std::env::temp_dir().join("gns2_c2_verify_test.gguf");
    let payload = b"GGUF_TEST_WEIGHTS_MICROSLICE_C2";
    std::fs::write(&tmp_file, payload).expect("write temp gguf");
    let expected_sha = sha256_hex(payload);
    let verify_req = json!({
        "jsonrpc": "2.0",
        "id": 3,
        "method": "onboarding.update",
        "params": {
            "action": "verify_file",
            "file_path": tmp_file.to_string_lossy().to_string(),
            "expected_sha256": expected_sha
        }
    });
    let v_raw = dispatch_rpc_mut(&verify_req.to_string(), &mut rt).unwrap();
    let _ = std::fs::remove_file(&tmp_file);
    let v_json: Value = serde_json::from_str(&v_raw).unwrap();
    assert_eq!(v_json["result"]["verify_result"]["verified"], json!(true));
    assert_eq!(
        v_json["result"]["verify_result"]["sha256"],
        json!(expected_sha)
    );

    // Edge case: missing file must return verified == false without panicking
    let miss_req = json!({
        "jsonrpc": "2.0",
        "id": 4,
        "method": "onboarding.update",
        "params": { "action": "verify_file", "file_path": tmp_file.to_string_lossy().to_string() }
    });
    let miss_json: Value =
        serde_json::from_str(&dispatch_rpc_mut(&miss_req.to_string(), &mut rt).unwrap()).unwrap();
    assert_eq!(
        miss_json["result"]["verify_result"]["verified"],
        json!(false)
    );

    // Also verify ai.chat (ChatAiMode::API) with explicit images + OpenRouter image_url + usage settlement
    rt.engine.settings_store.update_cascade(|c| {
        c.main_shell.chat_ai = ChatAiMode::API;
    });
    let _ = rt.engine.set_api_key(
        "openrouter",
        "opaque-test-openrouter-fixture-9f8e7d6c5b4a3210",
    );
    rt.selected_models
        .insert("openrouter".to_string(), "openai/gpt-4o-mini".to_string());
    let listener2 = TcpListener::bind("127.0.0.1:0").expect("bind listener2");
    let addr2 = listener2.local_addr().expect("addr2");
    let srv2 = std::thread::spawn(move || {
        read_http_json_and_reply(
            listener2,
            json!({
                "choices": [{ "message": { "content": "OpenRouter vision reply!" } }],
                "usage": { "prompt_tokens": 1000, "completion_tokens": 500 }
            }),
        )
    });
    let chat_req = json!({
        "jsonrpc": "2.0",
        "id": 5,
        "method": "ai.chat",
        "params": {
            "provider": "openrouter",
            "message": "Check this screenshot",
            "images": [{ "mime_type": "image/jpeg", "data_base64": "data:image/jpeg;base64,/9j/4AAQ" }],
            "endpoint_override": format!("http://{}", addr2)
        }
    });
    let chat_resp: Value =
        serde_json::from_str(&dispatch_rpc_mut(&chat_req.to_string(), &mut rt).unwrap()).unwrap();
    let body2 = srv2.join().expect("srv2");
    assert_eq!(
        body2.pointer("/messages/1/content/1/image_url/url"),
        Some(&json!("data:image/jpeg;base64,/9j/4AAQ"))
    );
    assert_eq!(chat_resp["result"]["actual_input_tokens"], json!(1000));
    assert_eq!(chat_resp["result"]["actual_output_tokens"], json!(500));
}

#[test]
fn test_adversarial_early_large_413_no_pipe_deadlock_and_endpoint_error_refund() {
    let mut rt = HostRuntime::new(1280, 720, false);
    rt.engine.set_hard_budget_cap(2.0);
    rt.engine.settings_store.update_cascade(|c| {
        c.main_shell.chat_ai = ChatAiMode::API;
    });
    let _ = rt.engine.set_api_key(
        "openrouter",
        "opaque-test-openrouter-fixture-9f8e7d6c5b4a3210",
    );

    let listener = TcpListener::bind("127.0.0.1:0").expect("bind 413 listener");
    let addr = listener.local_addr().expect("addr");
    let srv = std::thread::spawn(move || {
        let (mut stream, _) = listener.accept().expect("accept");
        let big_err = format!("{{\"error\":\"{}\"}}", "X".repeat(131_072));
        let http = format!(
            "HTTP/1.1 413 Payload Too Large\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
            big_err.len(),
            big_err
        );
        let _ = stream.write_all(http.as_bytes());
        let _ = stream.flush();
    });

    let huge_b64 = "QUJD".repeat(65_536); // 256KB vision body (> OS pipe buffer)
    let req = json!({
        "jsonrpc": "2.0",
        "id": 10,
        "method": "ai.chat",
        "params": {
            "provider": "openrouter",
            "message": "Inspect huge frame",
            "images": [{ "mime_type": "IMAGE/PNG", "data_base64": format!("DATA:IMAGE/PNG;BASE64,\r\n{}\r\n", huge_b64) }],
            "endpoint_override": format!("http://{}", addr)
        }
    });
    let resp: Value =
        serde_json::from_str(&dispatch_rpc_mut(&req.to_string(), &mut rt).unwrap()).unwrap();
    let _ = srv.join();
    assert_eq!(
        resp["result"]["used_paid_api"],
        json!(false),
        "HTTP 413 on endpoint_override must refund, not charge"
    );
    assert!(resp["result"]["settled_usd"].is_null());
    assert_eq!(rt.engine.get_current_budget_spend(), 0.0);
    assert_eq!(rt.engine.budget_engine.total_reserved_usd(), 0.0);
}

#[test]
fn test_adversarial_mid_settlement_cap_claude_thinking_and_attachment_isolation() {
    let mut rt = HostRuntime::new(1280, 720, false);
    rt.engine.set_hard_budget_cap(0.01); // Small cap: cmax passes, but 50k out tokens exceeds $0.01

    // Record an old screenshot, then attach a text file -> [Attached file:] must NOT leak screenshot
    let _ = dispatch_rpc_mut(&json!({"jsonrpc":"2.0","id":1,"method":"ui.multimodal","params":{"action":"screenshot","base64_jpeg":"U0hPVA=="}}).to_string(), &mut rt);
    let _ = dispatch_rpc_mut(&json!({"jsonrpc":"2.0","id":2,"method":"ui.multimodal","params":{"action":"attach_file","filename":"notes.txt","mime_type":"text/plain","preview_base64":"aGVsbG8="}}).to_string(), &mut rt);

    let listener = TcpListener::bind("127.0.0.1:0").expect("bind claude listener");
    let addr = listener.local_addr().expect("addr");
    let srv = std::thread::spawn(move || {
        read_http_json_and_reply(
            listener,
            json!({
                "content": [
                    { "type": "thinking", "thinking": "Analyzing..." },
                    { "type": "text", "text": "Read your notes!" }
                ],
                "usage": { "input_tokens": 1000, "output_tokens": 50_000 }
            }),
        )
    });

    let q = json!({"jsonrpc":"2.0","id":3,"method":"budget.execute_query","params":{
        "provider":"claude","model":"sonnet","input_tokens":100,"output_tokens":50,
        "prompt":"[Attached file: notes.txt (text/plain, 5 bytes)] Summarize.","endpoint_override":format!("http://{}", addr)
    }});
    let r: Value =
        serde_json::from_str(&dispatch_rpc_mut(&q.to_string(), &mut rt).unwrap()).unwrap();
    let claude_req = srv.join().expect("srv");
    assert!(
        claude_req["messages"][0]["content"].is_string(),
        "text/plain attachment must not leak stale screenshot"
    );
    assert_eq!(r["result"]["reply"], json!("Read your notes!"));
    assert!(
        (r["result"]["settled_usd"].as_f64().unwrap() - 0.01).abs() < 1e-12,
        "settled_usd must clamp to hard_cap_usd"
    );
    assert!((rt.engine.get_current_budget_spend() - 0.01).abs() < 1e-12);

    // Exhausted cap -> fallback must report settled_usd == 0.0
    let fb: Value = serde_json::from_str(&dispatch_rpc_mut(&json!({"jsonrpc":"2.0","id":4,"method":"budget.execute_query","params":{"provider":"gemini","model":"gemini-1.5-flash","prompt":"Hi"}}).to_string(), &mut rt).unwrap()).unwrap();
    assert_eq!(fb["result"]["used_paid_api"], json!(false));
    assert_eq!(fb["result"]["settled_usd"], json!(0.0));

    // Directory path passed to verify_file -> verified == false
    let dv: Value = serde_json::from_str(&dispatch_rpc_mut(&json!({"jsonrpc":"2.0","id":5,"method":"onboarding.update","params":{"action":"verify_file","file_path":std::env::temp_dir().to_string_lossy()}}).to_string(), &mut rt).unwrap()).unwrap();
    assert_eq!(dv["result"]["verify_result"]["verified"], json!(false));
}

#[test]
fn test_p0_1_and_p1_6_and_p1_10_cloud_auto_promote_model_override_and_multiturn_history() {
    let mut rt = HostRuntime::new(1280, 720, false);
    rt.engine.set_hard_budget_cap(5.0);

    // [P0-1]: Out-of-the-box cascade defaults to Static, yet setting a valid cloud API key
    // MUST auto-promote un-overridden companions to ChatAiMode::API!
    let _ = rt.engine.set_api_key(
        "openrouter",
        "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
    );
    assert!(
        !is_synthetic_or_offline_key("opaque-live-credential-fixture-9f8e7d6c5b4a3210"),
        "[P3-19] Non-test key must never be treated as synthetic"
    );
    assert!(
        is_synthetic_or_offline_key("opaque-test-openrouter-fixture-9f8e7d6c5b4a3210"),
        "[P3-19] Synthetic test fixture key must be treated as synthetic"
    );
    assert!(
        !is_synthetic_or_offline_key("abc12345"),
        "[P3-19] Short typo key must never be treated as synthetic paid key"
    );

    // [P1-6]: Set model_override at main_shell tier
    let upd: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 10,
                "method": "settings.update_cascade",
                "params": {
                    "tier": "main_shell",
                    "model_override": "anthropic/claude-3.5-haiku"
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        upd["result"]["effective"]["model_override"],
        json!("anthropic/claude-3.5-haiku")
    );

    // Turn 1 against local HTTP server
    let l1 = TcpListener::bind("127.0.0.1:0").expect("bind turn1");
    let a1 = l1.local_addr().unwrap();
    let s1 = std::thread::spawn(move || {
        read_http_json_and_reply(
            l1,
            json!({
                "choices": [{ "message": { "content": "Hello! I remember your secret word Cobalt." } }],
                "usage": { "prompt_tokens": 40, "completion_tokens": 12 }
            }),
        )
    });
    let r1: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 11,
                "method": "talk_bar.send",
                "params": {
                    "message": "My secret word is Cobalt.",
                    "endpoint_override": format!("http://{}", a1)
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    let b1 = s1.join().unwrap();
    assert_eq!(r1["result"]["route_used"], json!("Api"));
    assert_eq!(r1["result"]["used_paid_api"], json!(true));
    assert_eq!(b1["model"], json!("anthropic/claude-3.5-haiku"));

    // Turn 2 ([P1-10]): Must include prior user + assistant turns in `messages`!
    let l2 = TcpListener::bind("127.0.0.1:0").expect("bind turn2");
    let a2 = l2.local_addr().unwrap();
    let s2 = std::thread::spawn(move || {
        read_http_json_and_reply(
            l2,
            json!({
                "choices": [{ "message": { "content": "Your secret word is Cobalt!" } }],
                "usage": { "prompt_tokens": 70, "completion_tokens": 10 }
            }),
        )
    });
    let _r2: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 12,
                "method": "talk_bar.send",
                "params": {
                    "message": "What was my secret word?",
                    "endpoint_override": format!("http://{}", a2)
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    let b2 = s2.join().unwrap();
    let msgs = b2["messages"].as_array().expect("messages array");
    assert!(
        msgs.len() >= 4,
        "Turn 2 must carry system + prior user + prior assistant + current user (got {})",
        msgs.len()
    );
    assert_eq!(msgs[1]["content"], json!("My secret word is Cobalt."));
    assert_eq!(
        msgs[2]["content"],
        json!("Hello! I remember your secret word Cobalt.")
    );
    assert_eq!(msgs[3]["content"], json!("What was my secret word?"));

    // Explicit user override back to Static must still be respected even with cloud key set
    let _ = dispatch_rpc_mut(
        &json!({
            "jsonrpc": "2.0",
            "id": 13,
            "method": "settings.update_cascade",
            "params": { "tier": "main_shell", "chat_ai": "Static" }
        })
        .to_string(),
        &mut rt,
    );
    let r3: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 14,
                "method": "talk_bar.send",
                "params": { "message": "Static check" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(r3["result"]["route_used"], json!("Phrase"));
}

#[test]
fn test_p0_2_concurrent_physics_tick_never_stalls_during_slow_http_chat() {
    let rt = HostRuntime::new(1280, 720, false);
    rt.engine.set_hard_budget_cap(5.0);
    let _ = rt
        .engine
        .set_api_key("gemini", "opaque-live-credential-fixture-9f8e7d6c5b4a3210");
    let shared = Arc::new(Mutex::new(rt));

    let listener = TcpListener::bind("127.0.0.1:0").expect("bind slow http");
    let addr = listener.local_addr().unwrap();
    let (ready, received) = std::sync::mpsc::channel();
    let srv = std::thread::spawn(move || {
        let body = json!({
            "candidates": [{ "content": { "parts": [{ "text": "Slow cloud reply!" }] } }],
            "usageMetadata": { "promptTokenCount": 32, "candidatesTokenCount": 8 }
        });
        reply_after_read(listener, body, || {
            ready.send(()).unwrap();
            std::thread::sleep(Duration::from_millis(260));
        })
    });

    let shared_chat = Arc::clone(&shared);
    let ep = format!("http://{}", addr);
    let chat_handle = std::thread::spawn(move || {
        let req = json!({
            "jsonrpc": "2.0",
            "id": 1,
            "method": "ai.chat",
            "params": {
                "message": "Think carefully!",
                "endpoint_override": ep
            }
        });
        dispatch_rpc(&req.to_string(), &shared_chat).unwrap()
    });

    // Measure ticks during the simulated delay, even when the test host is busy.
    received
        .recv_timeout(Duration::from_secs(3))
        .expect("chat request body");

    // Measure 5 physics ticks while HTTP I/O is actively blocking!
    let mut max_tick_call_ms = 0.0f64;
    for i in 0..5 {
        let t0 = Instant::now();
        let tick_raw = dispatch_rpc(
            &json!({
                "jsonrpc": "2.0",
                "id": 100 + i,
                "method": "engine.tick",
                "params": { "dt_seconds": 0.0166 }
            })
            .to_string(),
            &shared,
        )
        .unwrap();
        let elapsed_ms = t0.elapsed().as_secs_f64() * 1000.0;
        if elapsed_ms > max_tick_call_ms {
            max_tick_call_ms = elapsed_ms;
        }
        let tick_val: Value = serde_json::from_str(&tick_raw).unwrap();
        assert!(tick_val["result"]["companions"].is_array());
        std::thread::sleep(Duration::from_millis(12));
    }

    assert!(
        max_tick_call_ms < 25.0,
        "engine.tick must NOT block on 260ms network I/O (max_tick_call_ms = {:.3}ms)",
        max_tick_call_ms
    );

    let chat_raw = chat_handle.join().unwrap();
    let _ = srv.join();
    let chat_val: Value = serde_json::from_str(&chat_raw).unwrap();
    assert_eq!(chat_val["result"]["reply"], json!("Slow cloud reply!"));
}

#[test]
fn test_p0_4_and_p1_7_and_p1_11_gemma_async_download_no_echo_120_models_and_honest_vision() {
    let mut rt = HostRuntime::new(1280, 720, false);

    // [P0-4]: Generative chat without llama-cli must synthesize an in-character reply, NEVER echoing "[Gemma-2-2B-Local]: <prompt>"
    rt.engine.settings_store.update_cascade(|c| {
        c.main_shell.chat_ai = ChatAiMode::Generative;
    });
    let gen_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 20,
                "method": "talk_bar.send",
                "params": { "message": "How are we feeling today?" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    let gen_reply = gen_resp["result"]["reply"].as_str().unwrap_or("");
    assert!(
        !gen_reply.contains("[Gemma-2-2B-Local]"),
        "Generative mode must never echo raw '[Gemma-2-2B-Local]' prefix: got {}",
        gen_reply
    );

    // [P0-4]: Async background download over pure-Rust ureq HTTP + SHA-256 verify
    let gguf_bytes = b"GGUF\x03\x00\x00\x00TEST_ASYNC_GEMMA_STREAM_PAYLOAD";
    let expected_sha = sha256_hex(gguf_bytes);
    let dl_listener = TcpListener::bind("127.0.0.1:0").expect("bind gguf server");
    let dl_addr = dl_listener.local_addr().unwrap();
    let payload_vec = gguf_bytes.to_vec();
    let dl_srv = std::thread::spawn(move || {
        let (mut stream, _) = dl_listener.accept().expect("accept gguf");
        let mut req_buf = [0u8; 2048];
        let _ = std::io::Read::read(&mut stream, &mut req_buf);
        let hdr = format!(
            "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
            payload_vec.len()
        );
        let _ = stream.write_all(hdr.as_bytes());
        let _ = stream.write_all(&payload_vec);
    });
    let dest_file = std::env::temp_dir().join("gns2_async_dl_test.gguf");
    let _ = std::fs::remove_file(&dest_file);
    let _ = dispatch_rpc_mut(
        &json!({
            "jsonrpc": "2.0",
            "id": 21,
            "method": "onboarding.update",
            "params": {
                "action": "start_download",
                "async_download": true,
                "download_url": format!("http://{}/gemma.gguf", dl_addr),
                "dest_path": dest_file.to_string_lossy(),
                "expected_sha256": expected_sha
            }
        })
        .to_string(),
        &mut rt,
    );
    let _ = dl_srv.join();
    for _ in 0..40 {
        if matches!(rt.engine.get_gemma_status(), LocalGemmaStatus::Ready) {
            break;
        }
        std::thread::sleep(Duration::from_millis(25));
    }
    assert_eq!(rt.engine.get_gemma_status(), LocalGemmaStatus::Ready);
    let ver_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 22,
                "method": "onboarding.update",
                "params": { "action": "verify_file" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(ver_resp["result"]["verify_result"]["verified"], json!(true));
    let _ = std::fs::remove_file(&dest_file);

    // [P1-7]: `ai.list_models` with live_refresh returns > 64 models (110 models) without truncation!
    let _ = rt.engine.set_api_key(
        "openrouter",
        "opaque-live-credential-fixture-9f8e7d6c5b4a3210",
    );
    let m_listener = TcpListener::bind("127.0.0.1:0").expect("bind models server");
    let m_addr = m_listener.local_addr().unwrap();
    let m_srv = std::thread::spawn(move || {
        let items: Vec<Value> = (0..110)
            .map(|i| {
                json!({
                    "id": format!("org/model-{}", i),
                    "name": format!("Model Number {}", i),
                    "context_length": 128000,
                    "pricing": { "prompt": "0.000001", "completion": "0.000002" }
                })
            })
            .collect();
        read_http_json_and_reply(m_listener, json!({ "data": items }))
    });
    let list_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 23,
                "method": "ai.list_models",
                "params": {
                    "provider": "openrouter",
                    "live_refresh": true,
                    "endpoint_override": format!("http://{}", m_addr)
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    let _ = m_srv.join();
    assert_eq!(list_resp["result"]["count"], json!(110));

    // [P1-11]: `/vision` with no real screenshot must be honest (never claim "scanned ... crisp!")
    let vis_no_shot: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 24,
                "method": "talk_bar.send",
                "params": { "message": "/vision" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(vis_no_shot["result"]["honest_no_capture"], json!(true));
    assert_eq!(vis_no_shot["result"]["trigger_vision_capture"], json!(true));
    assert!(
        !vis_no_shot["result"]["reply"]
            .as_str()
            .unwrap_or("")
            .contains("everything looks crisp"),
        "/vision without pixels must never lie"
    );
}

#[test]
fn test_p1_8_p1_12_p1_13_p1_14_p2_15_store_compose_luffy24_and_http_mcp_handshake() {
    let tmp_dir = std::env::temp_dir().join("gns2_audit_r1_store_mcp");
    let _ = std::fs::remove_dir_all(&tmp_dir);
    let mut rt = HostRuntime::with_data_dir(1280, 720, false, Some(tmp_dir.clone()), None);

    // [P1-12] + [P1-13]: Compose a brand-new shell in Composable Store & materialize sprites
    let comp_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 30,
                "method": "catalog.create_shell",
                "params": {
                    "name": "Nova Prism",
                    "bio": "A luminous crystal navigator.",
                    "quote": "Refracting starlight!",
                    "recipe_ids": ["eat_popcorn"],
                    "action_ids": ["jump", "wave"],
                    "behavior_pack_id": "zen_focus",
                    "spawn": true
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(comp_resp["result"]["success"], json!(true));
    let new_sid = comp_resp["result"]["shell_id"]
        .as_str()
        .unwrap()
        .to_string();
    assert!(tmp_dir
        .join("studio_shells")
        .join(&new_sid)
        .join("shime1.png")
        .is_file());
    assert!(tmp_dir
        .join("studio_shells")
        .join(&new_sid)
        .join("sheets")
        .join("idle_strip.png")
        .is_file());

    // [P1-14]: `luffy_24fps` + `zoro` proximity must trigger canonical Straw Hat dialogue
    let lid = rt.spawn_shell("luffy_24fps", Some(400.0), Some(656.0));
    let zid = rt.spawn_shell("zoro", Some(430.0), Some(656.0));
    for _ in 0..4 {
        rt.engine.tick(0.016);
    }
    assert!(
        rt.engine.active_speeches.contains_key(&lid)
            || rt.engine.active_speeches.contains_key(&zid),
        "luffy_24fps + zoro within 96px must trigger Straw Hat pair dialogue"
    );

    // [P1-8] + [P2-15]: Outbound MCP HTTP upstream handshake (`initialize` -> `notifications/initialized` -> `tools/call`)
    // AND top-level field mirroring (`tasks`, `draft_id`, `opened_url`)
    let local_mcp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 31,
                "method": "mcp.client_call",
                "params": { "mcp_method": "tasks.list_tasks", "mcp_params": {} }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert!(
        local_mcp["result"]["tasks"].is_array(),
        "[P1-8] top-level tasks array must exist for Android JNI"
    );
    assert!(
        local_mcp["result"]["result"]["tasks"].is_array(),
        "nested result.tasks must remain intact for Desktop"
    );

    let mcp_listener = TcpListener::bind("127.0.0.1:0").expect("bind mcp upstream");
    let mcp_addr = mcp_listener.local_addr().unwrap();
    let mcp_srv = std::thread::spawn(move || {
        let mut methods_seen = Vec::new();
        for step in 0..3 {
            let (mut stream, _) = mcp_listener.accept().expect("accept mcp req");
            stream
                .set_read_timeout(Some(Duration::from_millis(1500)))
                .ok();
            let mut acc = Vec::with_capacity(4096);
            let mut chunk = [0u8; 2048];
            let mut expected_total: Option<usize> = None;
            loop {
                match std::io::Read::read(&mut stream, &mut chunk) {
                    Ok(0) => break,
                    Ok(n) => {
                        acc.extend_from_slice(&chunk[..n]);
                        if expected_total.is_none() {
                            if let Some(hdr_end) = acc.windows(4).position(|w| w == b"\r\n\r\n") {
                                let hdr_str = String::from_utf8_lossy(&acc[..hdr_end]);
                                let content_len = hdr_str
                                    .lines()
                                    .find_map(|l| {
                                        let lower = l.to_ascii_lowercase();
                                        lower
                                            .strip_prefix("content-length:")
                                            .and_then(|v| v.trim().parse::<usize>().ok())
                                    })
                                    .unwrap_or(0);
                                expected_total = Some(hdr_end + 4 + content_len);
                            }
                        }
                        if let Some(tot) = expected_total {
                            if acc.len() >= tot {
                                break;
                            }
                        }
                    }
                    Err(_) => break,
                }
            }
            let raw_http = String::from_utf8_lossy(&acc);
            let body_str = raw_http.split("\r\n\r\n").nth(1).unwrap_or("{}");
            let j: Value = serde_json::from_str(body_str).unwrap_or_else(|_| json!({}));
            let m = j
                .get("method")
                .and_then(|v| v.as_str())
                .unwrap_or("")
                .to_string();
            methods_seen.push(m);
            let reply_json = match step {
                0 => {
                    json!({ "jsonrpc": "2.0", "id": 1, "result": { "protocolVersion": "2024-11-05", "capabilities": {} } })
                }
                1 => json!({ "ok": true }),
                _ => {
                    json!({ "jsonrpc": "2.0", "id": 2, "result": { "tasks": [{ "id": "live_http_1", "title": "Live HTTP MCP Task", "completed": false }] } })
                }
            };
            let b = reply_json.to_string();
            let resp = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{}",
                b.len(),
                b
            );
            let _ = stream.write_all(resp.as_bytes());
        }
        methods_seen
    });

    let _ = dispatch_rpc_mut(
        &json!({
            "jsonrpc": "2.0",
            "id": 32,
            "method": "mcp.configure_upstream",
            "params": {
                "namespace": "tasks",
                "endpoint_url": format!("http://{}", mcp_addr)
            }
        })
        .to_string(),
        &mut rt,
    );
    let live_mcp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 33,
                "method": "mcp.client_call",
                "params": { "mcp_method": "tasks.list_tasks", "mcp_params": {} }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    let seen = mcp_srv.join().unwrap();
    assert_eq!(
        seen,
        vec!["initialize", "notifications/initialized", "tools/call"],
        "[P2-15] Outbound MCP HTTP client must execute full spec handshake"
    );
    assert_eq!(live_mcp["result"]["tasks"][0]["id"], json!("live_http_1"));

    let _ = std::fs::remove_dir_all(&tmp_dir);
}

#[test]
fn test_sanitize_speech_text_multitier_tags() {
    assert_eq!(
        sanitize_speech_text("[OODA Workspace Shift hash=9f82d1a4 · code] I noticed you switched to VS Code. <thought>User is coding.</thought> Happy coding!"),
        "I noticed you switched to VS Code. Happy coding!"
    );
    assert_eq!(
        sanitize_speech_text("[claude]: [Desktop Screenshot] <think>Screen shows terminal</think> Great progress so far!"),
        "Great progress so far!"
    );
    assert_eq!(
        sanitize_speech_text("[gemini-1.5-flash]: Hello there!"),
        "Hello there!"
    );
    assert_eq!(
        sanitize_speech_text("[OODA Workspace Shift hash=abc12345]"),
        ""
    );
    assert_eq!(
        sanitize_speech_text("<thought>Incomplete streaming thought..."),
        ""
    );
    assert_eq!(
        sanitize_speech_text("Normal array[0] and [1, 2] reference"),
        "Normal array[0] and [1, 2] reference"
    );
}

#[test]
fn test_corrupt_persisted_json_quarantines_to_bak_and_recovers_cleanly() {
    let tmp_dir = std::env::temp_dir().join(format!(
        "gns2_corrupt_quarantine_test_{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&tmp_dir);
    std::fs::create_dir_all(&tmp_dir).expect("create temp data_dir");

    let state_path = tmp_dir.join("state_store.json");
    let bak_path = tmp_dir.join("state_store.json.corrupt.bak");
    let corrupt_payload = "{ \"onboarding_completed\": true, CORRUPT_JSON_TRUNCATED !!!";
    std::fs::write(&state_path, corrupt_payload).expect("seed corrupt state_store.json");

    // Loading must NOT panic and must NOT silently destroy the corrupt payload without backup
    let mut rt = HostRuntime::with_data_dir(1280, 720, true, Some(tmp_dir.clone()), None);
    assert!(
        bak_path.is_file(),
        "Corrupt state_store.json must be quarantined to state_store.json.corrupt.bak"
    );
    assert_eq!(
        std::fs::read_to_string(&bak_path).expect("read .corrupt.bak"),
        corrupt_payload,
        "Quarantined backup must preserve exact corrupt user bytes"
    );
    assert!(
        !rt.onboarding_completed,
        "Runtime must recover cleanly to default state"
    );
    assert_eq!(
        rt.engine.companions.len(),
        2,
        "Default companions must still spawn cleanly after recovery"
    );
    let recent_errors = rt.engine.telemetry_lab.errors.get_recent(10);
    assert!(
        recent_errors
            .iter()
            .any(|e| e.code == RpcErrorCode::StorageFallbackRecovered.code()),
        "Telemetry lab must log StorageFallbackRecovered (-32030)"
    );

    // Subsequent atomic save writes valid JSON via .tmp sibling while preserving .corrupt.bak
    rt.onboarding_completed = true;
    rt.save_persisted_state();
    assert!(
        state_path.is_file(),
        "Fresh state_store.json must be written"
    );
    assert!(
        !tmp_dir.join("state_store.json.tmp").exists(),
        "Temporary .tmp sibling must be atomically renamed away"
    );
    assert!(
        bak_path.is_file(),
        "Quarantined .corrupt.bak must remain untouched after fresh save"
    );

    let rt_reloaded = HostRuntime::with_data_dir(1280, 720, false, Some(tmp_dir.clone()), None);
    assert!(rt_reloaded.onboarding_completed);

    let _ = std::fs::remove_dir_all(&tmp_dir);
}

#[test]
fn test_rpc_typed_error_codes_and_unknown_method_fallback() {
    let expected_codes = [
        (RpcErrorCode::ParseError, -32700, "parse_error"),
        (RpcErrorCode::InvalidRequest, -32600, "invalid_request"),
        (RpcErrorCode::MethodNotFound, -32601, "method_not_found"),
        (RpcErrorCode::InvalidParams, -32602, "invalid_params"),
        (RpcErrorCode::InternalError, -32603, "internal_error"),
        (RpcErrorCode::NotFound, -32004, "not_found"),
        (RpcErrorCode::Conflict, -32009, "conflict"),
        (
            RpcErrorCode::BudgetHardCapExceeded,
            -32020,
            "budget_hard_cap_exceeded",
        ),
        (
            RpcErrorCode::StorageFallbackRecovered,
            -32030,
            "storage_fallback_recovered",
        ),
    ];
    for (variant, num, slug) in expected_codes {
        assert_eq!(variant.code(), num);
        assert_eq!(variant.slug(), slug);
        assert_eq!(RpcErrorCode::from_code(num), Some(variant));
        let env = rpc_typed_err(json!(99), variant, "typed failure");
        assert_eq!(env["error"]["code"], json!(num));
        assert_eq!(env["error"]["data"]["kind"], json!(slug));
    }

    let mut rt = HostRuntime::new(1280, 720, false);

    // 1. ParseError (-32700)
    let parse_err: Value =
        serde_json::from_str(&dispatch_rpc_mut("{not_valid_json", &mut rt).unwrap()).unwrap();
    assert_eq!(
        parse_err["error"]["code"],
        json!(RpcErrorCode::ParseError.code())
    );
    assert_eq!(parse_err["error"]["data"]["kind"], json!("parse_error"));

    // 2. InvalidRequest (-32600)
    let invalid_req: Value = serde_json::from_str(
        &dispatch_rpc_mut(&json!({ "jsonrpc": "2.0", "id": 2 }).to_string(), &mut rt).unwrap(),
    )
    .unwrap();
    assert_eq!(
        invalid_req["error"]["code"],
        json!(RpcErrorCode::InvalidRequest.code())
    );
    assert_eq!(
        invalid_req["error"]["data"]["kind"],
        json!("invalid_request")
    );

    // 3. MethodNotFound (-32601)
    let unknown_method: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 3,
                "method": "nonexistent.domain_method",
                "params": {}
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        unknown_method["error"]["code"],
        json!(RpcErrorCode::MethodNotFound.code())
    );
    assert_eq!(
        unknown_method["error"]["data"]["kind"],
        json!("method_not_found")
    );

    // 4. InvalidParams (-32602)
    let bad_params: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 4,
                "method": "budget.set_hard_cap",
                "params": { "hard_cap_usd": -5.0 }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        bad_params["error"]["code"],
        json!(RpcErrorCode::InvalidParams.code())
    );
    assert_eq!(bad_params["error"]["data"]["kind"], json!("invalid_params"));

    // 5. BudgetHardCapExceeded (-32020) when strict_error=true vs default graceful fallback
    rt.engine.set_hard_budget_cap(0.0);
    let strict_cap: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 5,
                "method": "budget.execute_query",
                "params": {
                    "provider": "gemini",
                    "model": "gemini-1.5-flash",
                    "prompt": "Check strict cap",
                    "strict_error": true
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        strict_cap["error"]["code"],
        json!(RpcErrorCode::BudgetHardCapExceeded.code())
    );
    assert_eq!(
        strict_cap["error"]["data"]["kind"],
        json!("budget_hard_cap_exceeded")
    );
}

#[test]
fn test_catalog_pack_crud_roundtrip_and_missing_pack_error() {
    let tmp_dir = std::env::temp_dir().join(format!(
        "gns2_catalog_pack_crud_test_{}",
        std::process::id()
    ));
    let _ = std::fs::remove_dir_all(&tmp_dir);
    let pack_src_dir = tmp_dir.join("aurora_pack_src");
    std::fs::create_dir_all(&pack_src_dir).expect("create pack source dir");

    let rgba = vec![180u8; 64 * 64 * 4];
    let png_bytes = ghostnshell_anim::PipelineSdk::encode_rgba_png(&rgba, 64, 64);
    let png_sha = ghostnshell_catalog::sha256_hex(&png_bytes);
    std::fs::write(pack_src_dir.join("idle.png"), &png_bytes).expect("write idle.png");

    let manifest = json!({
        "schema_version": 1,
        "pack": "indie_guild",
        "slug": "aurora_wisp",
        "name": "Aurora Wisp",
        "role_tags": ["companion"],
        "sprites": { "idle": "idle.png" },
        "checksums": { "idle.png": png_sha }
    });
    std::fs::write(
        pack_src_dir.join("manifest.json"),
        serde_json::to_string_pretty(&manifest).unwrap(),
    )
    .expect("write manifest.json");

    let data_dir = tmp_dir.join("runtime_data");
    let mut rt = HostRuntime::with_data_dir(1280, 720, false, Some(data_dir), None);

    // 1. Create / Import BYO pack
    let import_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "catalog.import_pack",
                "params": { "path": pack_src_dir.to_string_lossy() }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(import_resp["result"]["success"], json!(true));
    assert_eq!(
        import_resp["result"]["shell_id"],
        json!("indie_guild/aurora_wisp")
    );
    assert_eq!(import_resp["result"]["slug"], json!("aurora_wisp"));

    // Reopen the same profile before listing and removing the import.
    drop(rt);
    let mut rt =
        HostRuntime::with_data_dir(1280, 720, false, Some(tmp_dir.join("runtime_data")), None);
    let sibling = tmp_dir.join("runtime_data/packs/indie_guild__aurora_wisp_hd_012345abcdef");
    std::fs::create_dir_all(&sibling).unwrap();
    std::fs::write(sibling.join("manifest.json"), "{}").unwrap();

    // 2. Read / List installed packs + spawn companion with imported pack
    let list_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "catalog.list_packs",
                "params": {}
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(list_resp["result"]["count"], json!(1));
    assert_eq!(
        list_resp["result"]["packs"][0]["shell_id"],
        json!("indie_guild/aurora_wisp")
    );

    let spawned_cid = rt.spawn_shell("aurora_wisp", Some(320.0), Some(640.0));
    assert_eq!(
        rt.companion_shells.get(&spawned_cid).map(String::as_str),
        Some("aurora_wisp")
    );

    // 3. Delete / Remove installed pack -> active companion migrates to fallback shell
    let remove_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 3,
                "method": "catalog.remove_pack",
                "params": { "shell_id": "indie_guild/aurora_wisp" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert!(sibling.join("manifest.json").is_file());
    assert!(!std::path::Path::new(import_resp["result"]["install_dir"].as_str().unwrap()).exists());
    assert_eq!(remove_resp["result"]["success"], json!(true));
    assert_eq!(
        remove_resp["result"]["fallback_shell_id"],
        json!("ghostshell")
    );
    assert_eq!(
        rt.companion_shells.get(&spawned_cid).map(String::as_str),
        Some("ghostshell")
    );

    // 4. Removing a missing pack returns typed NotFound (-32004)
    let missing_remove: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 4,
                "method": "catalog.remove_pack",
                "params": { "shell_id": "indie_guild/aurora_wisp" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        missing_remove["error"]["code"],
        json!(RpcErrorCode::NotFound.code())
    );
    assert_eq!(missing_remove["error"]["data"]["kind"], json!("not_found"));

    // 5. Removing a protected core shell returns typed Conflict (-32009)
    let protected_remove: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 5,
                "method": "catalog.remove_pack",
                "params": { "shell_id": "builtin/ghostshell" }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        protected_remove["error"]["code"],
        json!(RpcErrorCode::Conflict.code())
    );
    assert_eq!(protected_remove["error"]["data"]["kind"], json!("conflict"));

    // 6. Importing a nonexistent pack path returns typed NotFound (-32004)
    let missing_import: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 6,
                "method": "catalog.import_pack",
                "params": { "path": tmp_dir.join("does_not_exist_pack").to_string_lossy() }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(
        missing_import["error"]["code"],
        json!(RpcErrorCode::NotFound.code())
    );

    let _ = std::fs::remove_dir_all(&tmp_dir);
}

#[test]
fn test_m2_studio_pipeline_rpc_methods() {
    let mut rt = HostRuntime::new(1280, 720, false);

    // 1. studio.build_prompt (action and turnaround)
    let prompt_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 101,
                "method": "studio.build_prompt",
                "params": {
                    "action": "walk",
                    "style": "cyber_ta",
                    "turnaround": false
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(prompt_resp["id"], 101);
    let prompt_str = prompt_resp["result"]["prompt"].as_str().unwrap();
    assert!(prompt_str.contains("[4x4_GREEN_GRID_LOCK]"));
    assert!(prompt_str.contains("FLOOR_Y=236"));
    assert_eq!(prompt_resp["result"]["fps"], 24);

    // 2. studio.map_pose
    let w = 64u32;
    let h = 64u32;
    let mut raw_bytes = vec![0u8; (w * h * 4) as usize];
    for y in 10..60 {
        for x in 20..44 {
            let idx = (y * w + x) as usize * 4;
            raw_bytes[idx] = 255;
            raw_bytes[idx + 1] = 200;
            raw_bytes[idx + 2] = 180;
            raw_bytes[idx + 3] = 255;
        }
    }
    let hex_str: String = raw_bytes.iter().map(|b| format!("{:02x}", b)).collect();

    let pose_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 102,
                "method": "studio.map_pose",
                "params": {
                    "image_rgba": hex_str,
                    "width": w,
                    "height": h
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(pose_resp["id"], 102);
    let joints_list = pose_resp["result"]["joints_list"].as_array().unwrap();
    assert_eq!(joints_list.len(), 18);
    let joints = pose_resp["result"]["joints"].as_object().unwrap();
    assert!(joints.contains_key("Crown"));
    assert!(joints.contains_key("AnkleL"));
    let expected_floor_y = (236.0 / 256.0) * (h as f64);
    assert_eq!(pose_resp["result"]["planted_y"], expected_floor_y);
    let soles = &pose_resp["result"]["planted_soles"];
    assert!(soles["left"]["planted"].as_bool().unwrap());
    assert!(soles["right"]["planted"].as_bool().unwrap());

    // 3. studio.preview_secondary_motion (enforcing DualTrackShowcase and SHA-256 bit-identity)
    let cels = vec![
        "cel_base_0".to_string(),
        "cel_base_1".to_string(),
        "cel_base_2".to_string(),
    ];
    let motion_resp: Value = serde_json::from_str(
        &dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 103,
                "method": "studio.preview_secondary_motion",
                "params": {
                    "cels": cels,
                    "width": w,
                    "height": h,
                    "dt": 0.0416667
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap(),
    )
    .unwrap();
    assert_eq!(motion_resp["id"], 103);
    let res = &motion_resp["result"];
    assert_eq!(res["frame_count"], 3);
    assert_eq!(res["verified_bit_identical"], true);
    assert_eq!(res["raw_base_cels"].as_array().unwrap().len(), 3);
    assert_eq!(res["raw_base_sha256"].as_str().unwrap().len(), 64);
    assert_eq!(res["raw_base_sha256_list"].as_array().unwrap().len(), 3);
    assert_eq!(res["transformed_cels"].as_array().unwrap().len(), 3);
}

#[test]
fn capture_never_falls_back_to_another_actor() {
    let mut rt = HostRuntime::new(1280, 720, false);
    let cid = rt.spawn_shell("aria", None, None);
    for method in ["ai.chat", "ai.vision_ooda"] {
        let request = json!({
            "jsonrpc": "2.0", "id": 1, "method": method,
            "params": {"companion_id": cid + 99, "require_companion": true, "message": "@aria hello"}
        });
        let reply: Value =
            serde_json::from_str(&dispatch_rpc_mut(&request.to_string(), &mut rt).unwrap())
                .unwrap();
        assert_eq!(reply["error"]["code"], RpcErrorCode::NotFound.code());
        assert!(rt.chat_history.is_empty());
        assert_eq!(rt.engine.companions.len(), 1);
    }
}

#[test]
fn provider_writes_preserve_the_last_working_route_on_failure_and_restart() {
    let mut rt = HostRuntime::with_data_dir(1280, 720, false, None, None);
    let model = json!({"provider":"gemini", "model":"baseline", "make_active":true});
    rt.engine.set_api_key("gemini", "test-placeholder").unwrap();
    let reply = handle_method_mut(json!(1), "ai.select_model", &model, &mut rt);
    assert_eq!(reply["result"]["persisted"], false);

    let dir = std::env::temp_dir().join(format!("ghost-settings-{}", std::process::id()));
    std::fs::create_dir_all(&dir).unwrap();
    let state = dir.join("state.json");
    rt.state_store_path = Some(state.clone());
    let reply = handle_method_mut(json!(2), "ai.select_model", &model, &mut rt);
    assert_eq!(reply["result"]["persisted"], true);
    let original = std::fs::read(&state).unwrap();
    let previous_models = rt.selected_models.clone();

    // A regular file cannot be a parent directory, even in a privileged test run.
    rt.state_store_path = Some(state.join("unwritable.json"));
    rt.engine.set_api_key("claude", "test-other").unwrap();
    for (method, params) in [
        ("ai.set_key", json!({"provider":"gemini","key":""})),
        (
            "ai.set_api_key",
            json!({"provider":"gemini","key":"test-replacement"}),
        ),
        (
            "ai.select_model",
            json!({"provider":"gemini","model":"replacement"}),
        ),
        (
            "ai.select_model",
            json!({"provider":"claude","model":"other","make_active":true}),
        ),
    ] {
        let reply = handle_method_mut(json!(3), method, &params, &mut rt);
        assert_eq!(reply["error"]["code"], RpcErrorCode::InternalError.code());
        assert!(!reply.to_string().contains("test-replacement"));
        assert_eq!(rt.preferred_provider.as_deref(), Some("gemini"));
        assert_eq!(rt.selected_models["gemini"], "baseline");
        assert_eq!(rt.selected_models, previous_models);
        assert_eq!(
            rt.engine.get_api_key("gemini").as_deref(),
            Some("test-placeholder")
        );
    }

    let shared = Arc::new(Mutex::new(rt));
    let failed = dispatch_set_key_unlocked(
        json!(4),
        &json!({"provider":"gemini","key":"test-change"}),
        &shared,
    );
    assert_eq!(failed["error"]["code"], RpcErrorCode::InternalError.code());
    assert_eq!(std::fs::read(&state).unwrap(), original);
    let mut reload = HostRuntime::with_data_dir(1280, 720, false, None, None);
    reload.state_store_path = Some(state.clone());
    reload.load_persisted_state();
    assert_eq!(reload.preferred_provider.as_deref(), Some("gemini"));
    assert_eq!(reload.selected_models["gemini"], "baseline");
    assert_eq!(
        reload.engine.get_api_key("gemini").as_deref(),
        Some("test-placeholder")
    );
    std::fs::remove_file(state).unwrap();
    let _ = std::fs::remove_dir(dir);
}

#[test]
fn pack_lookup_does_not_capture_an_hd_variant() {
    let root = std::env::temp_dir().join(format!("ghost-variants-{}", std::process::id()));
    let packs = root.join("packs");
    let base = packs.join("studio__test_actor_123456abcdef");
    let hd = packs.join("studio__test_actor_hd_abcdef123456");
    for dir in [&base, &hd] {
        std::fs::create_dir_all(dir).unwrap();
    }
    assert_eq!(candidate_byo_pack_dirs("test_actor", Some(&root)), [base]);
    assert_eq!(
        candidate_byo_pack_dirs("studio/test_actor_hd", Some(&root)),
        [hd]
    );
    std::fs::remove_dir_all(root).unwrap();
}
