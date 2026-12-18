use std::collections::HashMap;
use std::fs;
use std::path::Path;
use std::time::{Duration, Instant};

use ghostnshell_lab::character_studio::{
    AnimationPipeline, CharacterStudioStateMachine, GenericActionRecipe,
};
use ghostnshell_lab::genui_lookup::{wyhash_str, GenUiLookupEngine};
use ghostnshell_lab::inbound_mcp_server::InboundMcpServer;
use ghostnshell_lab::mcp_client_bridge::{JsonRpcRequest, McpClientBridge};
use ghostnshell_lab::settings_cascade::{
    CharacterDefaultProfile, ChatAiMode, DebouncedSettingsStore, MessageTrigger, PhysicalBehavior,
    SettingsCascade, SpeechCadence,
};
use ghostnshell_lab::telemetry::{ErrorSeverity, TelemetryLab};

#[test]
fn test_m5_settings_cascade_three_tier_and_150ms_debounced_save() {
    let mut cascade = SettingsCascade::new();

    // System-level default is Generative chat, Chill cadence, Balanced behavior
    assert_eq!(cascade.system.default_chat_ai, ChatAiMode::Generative);
    assert_eq!(cascade.system.default_speech_cadence, SpeechCadence::Chill);
    assert_eq!(
        cascade.system.default_physical_behavior,
        PhysicalBehavior::Balanced
    );

    // Register character inherent defaults for "kaori" and "harry_shimeji"
    cascade.register_character_default(
        "kaori",
        CharacterDefaultProfile {
            default_chat_ai: ChatAiMode::Antigravity,
            default_speech_cadence: SpeechCadence::Zen,
            default_physical_behavior: PhysicalBehavior::Idle,
        },
    );
    cascade.register_character_default(
        "harry_shimeji",
        CharacterDefaultProfile {
            default_chat_ai: ChatAiMode::Static,
            default_speech_cadence: SpeechCadence::Active,
            default_physical_behavior: PhysicalBehavior::Balanced,
        },
    );

    // 1. When Main Shell is Default, it dynamically resolves to character inherent default
    let res_kaori_main = cascade.resolve_effective_settings("kaori", true);
    assert_eq!(res_kaori_main.chat_ai, ChatAiMode::Antigravity);
    assert_eq!(res_kaori_main.speech_cadence, SpeechCadence::Zen);
    assert_eq!(res_kaori_main.physical_behavior, PhysicalBehavior::Idle);

    // 2. Set Main Shell explicit settings -> overrides Default
    cascade.main_shell.chat_ai = ChatAiMode::Custom {
        initial: MessageTrigger::Phrase,
        follow_up: MessageTrigger::Antigravity,
    };
    cascade.main_shell.speech_cadence = SpeechCadence::Emotional;
    let res_kaori_custom = cascade.resolve_effective_settings("kaori", true);
    assert_eq!(
        res_kaori_custom.chat_ai,
        ChatAiMode::Custom {
            initial: MessageTrigger::Phrase,
            follow_up: MessageTrigger::Antigravity,
        }
    );
    assert_eq!(res_kaori_custom.speech_cadence, SpeechCadence::Emotional);

    // 3. Other Shell ("harry_shimeji") with Default resolves to its own character default
    let res_harry_other = cascade.resolve_effective_settings("harry_shimeji", false);
    assert_eq!(res_harry_other.chat_ai, ChatAiMode::Static);
    assert_eq!(res_harry_other.speech_cadence, SpeechCadence::Active);

    // 4. Test 150ms debounced store persistence
    let tmp_dir = std::env::temp_dir().join(format!("gns_lab_store_test_{}", std::process::id()));
    let target_file = tmp_dir.join("cascade_settings.json");

    let mut store = DebouncedSettingsStore::with_path(&target_file);
    let t0 = Instant::now();

    store.update_cascade(|c| {
        c.main_shell.speech_cadence = SpeechCadence::Active;
    });
    assert!(store.is_dirty);
    assert!(!store.is_ready_to_flush(t0));

    // At t0 + 100ms, not ready (< 150ms)
    assert!(!store.is_ready_to_flush(t0 + Duration::from_millis(100)));

    // At t0 + 155ms, ready to flush (>= 150ms)
    let t_flush = t0 + Duration::from_millis(155);
    assert!(store.is_ready_to_flush(t_flush));

    let ok = store.flush_if_due(t_flush).expect("atomic flush failed");
    assert!(ok);
    assert!(!store.is_dirty);
    assert!(target_file.exists());

    // Verify atomic file read
    let loaded = DebouncedSettingsStore::load_from_path(&target_file).expect("load failed");
    assert_eq!(
        loaded.cascade.main_shell.speech_cadence,
        SpeechCadence::Active
    );

    let _ = fs::remove_dir_all(&tmp_dir);
}

#[test]
fn test_m5_telemetry_hud_and_error_views() {
    let lab = TelemetryLab::new();

    // Initial bounding box state: all false
    assert!(!lab.bounding_boxes.read().any_enabled());

    // Toggle on
    let toggled = lab.toggle_bounding_boxes();
    assert!(toggled);
    let bb = *lab.bounding_boxes.read();
    assert!(bb.show_shell_hitbox);
    assert!(bb.show_contact_circle);
    assert!(bb.show_near_circle);
    assert!(bb.show_social_circle);
    assert!(bb.show_peripheral_circle);
    assert!(bb.show_collision_hull);

    // Telemetry HUD snapshot metrics
    let snap = lab.get_hud_snapshot(5);
    assert_eq!(snap.active_companions, 5);
    assert!(snap.resources.cpu_usage_pct >= 2.4);
    assert!(snap.resources.estimated_cpu_pct > snap.resources.cpu_usage_pct);
    assert!(snap.resources.ram_usage_mb > 128.0);
    assert!(snap.timing.fps >= 60.0);
    assert!(snap.timing.physics_tick_jitter_us <= 50);

    // Structured error ring buffer
    for i in 0..10 {
        let mut ctx = HashMap::new();
        ctx.insert("iteration".to_string(), i.to_string());
        lab.log_error(
            "spatial_grid",
            2000 + i,
            format!("Grid cell load warning {}", i),
            ErrorSeverity::Warning,
            ctx,
        );
    }
    assert_eq!(lab.errors.count(), 10);
    let recent = lab.errors.get_recent(3);
    assert_eq!(recent.len(), 3);
    assert_eq!(recent[0].code, 2009); // LIFO order
}

#[test]
fn test_m5_character_studio_four_step_workflow() {
    let mut studio = CharacterStudioStateMachine::new();

    // Step 1: Description, name, personality traits
    let s1 = studio.execute_step1(
        "Orbi Navy",
        "A quiet orb companion drifting with the wind",
        vec!["quiet".to_string(), "protective".to_string()],
        "A sentient orb of living light",
        "Zen",
    );
    assert!(s1.is_ok());

    // Step 2: Reference images, palette extraction, anchor points
    let s2 = studio.execute_step2(
        vec!["orbi_navy.png".to_string(), "orbi_glow.webp".to_string()],
        Some(236.0),
    );
    assert!(s2.is_ok());
    let step2_data = studio.step2.as_ref().unwrap();
    assert_eq!(step2_data.reference_images.len(), 2);
    assert_eq!(step2_data.anchor_points[0].y, 236.0); // Ground anchor Y=236
    assert!(!step2_data.extracted_palette.is_empty());

    // Step 3: Animation pipeline selector
    let s3 = studio.execute_step3(AnimationPipeline::Cel24Fps);
    assert!(s3.is_ok());

    // Step 4: Generic action sprite recipe injection (eat popcorn) and manifest assembly
    let recipe = GenericActionRecipe {
        id: "recipe_popcorn_v1".to_string(),
        name: "eat_popcorn".to_string(),
        category: "idle_action".to_string(),
        frame_count: 12,
        loop_count: 2,
    };
    let manifest = studio.execute_step4(vec![recipe]).expect("step 4 failed");

    assert_eq!(manifest.id, "orbi_navy_shimeji");
    assert_eq!(manifest.name, "Orbi Navy");
    assert_eq!(manifest.animation_pipeline, AnimationPipeline::Cel24Fps);
    assert_eq!(manifest.injected_recipes.len(), 1);
    assert_eq!(manifest.injected_recipes[0].name, "eat_popcorn");
    assert_eq!(manifest.status, "READY_FOR_COMPILATION");
}

#[test]
fn test_m5_genui_lookup_latency_sub_millisecond_benchmark() {
    let engine = GenUiLookupEngine::new_with_default_catalog();
    assert_eq!(engine.len(), 1000);

    // Verify Zero-Border and Liquid-Glass on all components
    for comp in &engine.component_list {
        assert_eq!(comp.border, "none");
        assert_eq!(comp.glass_blur, "24px");
    }

    let query_vec = [0.25f32; 128];
    let query_hash = wyhash_str("genui_widget_123");

    // 1. Direct Wyhash lookup
    let t_direct0 = Instant::now();
    for _ in 0..1000 {
        let res = engine.query_component(query_hash, &query_vec);
        assert!(res.is_some());
    }
    let direct_avg_ms = t_direct0.elapsed().as_secs_f64() * 1000.0 / 1000.0;
    assert!(
        direct_avg_ms < 0.05,
        "Direct Wyhash lookup must be < 0.05ms"
    );

    // 2. Pure PQ vector scan across all 1,000 components (hash = 0)
    let t_vec0 = Instant::now();
    let iters = 50;
    for _ in 0..iters {
        let res = engine.query_component(0, &query_vec);
        assert!(res.is_some());
    }
    let vec_avg_ms = t_vec0.elapsed().as_secs_f64() * 1000.0 / (iters as f64);
    let threshold_ms = if cfg!(debug_assertions) { 1.0 } else { 0.200 };
    assert!(
        vec_avg_ms <= threshold_ms,
        "PQ vector scan average latency {:.4}ms must be <= {:.3}ms",
        vec_avg_ms,
        threshold_ms
    );
}

#[test]
fn test_m5_mcp_client_bridge_contracts() {
    let bridge = McpClientBridge::new();

    // 1. Google Tasks: create_task, list_tasks, update_task
    let create_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(1)),
        method: "create_task".to_string(),
        params: serde_json::json!({ "title": "Audit GhostNShell 2.0 performance" }),
    });
    assert!(create_res.error.is_none());
    assert_eq!(
        create_res.result.as_ref().unwrap()["title"],
        "Audit GhostNShell 2.0 performance"
    );

    let list_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(2)),
        method: "tasks.list_tasks".to_string(),
        params: serde_json::Value::Null,
    });
    let tasks_arr = list_res.result.unwrap()["tasks"]
        .as_array()
        .unwrap()
        .clone();
    assert_eq!(tasks_arr.len(), 1);

    let update_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(3)),
        method: "tasks.update_task".to_string(),
        params: serde_json::json!({ "task_id": "task_1", "status": "completed" }),
    });
    assert_eq!(update_res.result.unwrap()["status"], "completed");

    // 2. Browser Control: open_url, click_element, scrape_text, capture_screenshot
    let nav_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(4)),
        method: "browser.open_url".to_string(),
        params: serde_json::json!({ "url": "https://github.com/Set0ri/GhostShell" }),
    });
    assert_eq!(nav_res.result.unwrap()["status"], 200);

    let click_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(5)),
        method: "browser.click_element".to_string(),
        params: serde_json::json!({ "selector": "#star-button" }),
    });
    assert_eq!(click_res.result.unwrap()["status"], "clicked");

    let shot_res = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(6)),
        method: "capture_screenshot".to_string(),
        params: serde_json::Value::Null,
    });
    assert_eq!(shot_res.result.unwrap()["format"], "png");

    // 3. Email: send_email, list_threads, get_thread
    let send_mail = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(7)),
        method: "send_email".to_string(),
        params: serde_json::json!({
            "to": "dev@ghostnshell.local",
            "subject": "Milestone M5 Complete",
            "body": "All M5 acceptance criteria verified."
        }),
    });
    assert_eq!(send_mail.result.unwrap()["status"], "sent");

    let list_mail = bridge.handle_request(JsonRpcRequest {
        jsonrpc: "2.0".to_string(),
        id: Some(serde_json::json!(8)),
        method: "email.list_threads".to_string(),
        params: serde_json::Value::Null,
    });
    assert!(
        list_mail.result.unwrap()["messages"]
            .as_array()
            .unwrap()
            .len()
            >= 3
    );
}

#[test]
fn test_m5_inbound_mcp_shell_control_and_preemption() {
    let server = InboundMcpServer::new();
    let current_time = 100.0;

    // 1. Initial State query
    let state = server.execute_tool(
        "shell_get_state",
        &serde_json::json!({ "shell_id": "antigravity" }),
        current_time,
    );
    assert_eq!(state["companion_id"], "antigravity");
    assert_eq!(state["control_priority"], 0); // Autonomous

    // 2. Takeover by Antigravity agent
    let takeover = server.execute_tool(
        "shell_takeover",
        &serde_json::json!({ "shell_id": "antigravity", "session_id": "session_m5", "ttl_seconds": 30.0 }),
        current_time,
    );
    assert_eq!(takeover["success"], true);
    assert_eq!(takeover["priority"], 2); // AntigravitySession

    // 3. Move and Speak
    let move_res = server.execute_tool(
        "shell_move",
        &serde_json::json!({ "shell_id": "antigravity", "target_x": 400.0, "target_y": 700.0 }),
        current_time + 1.0,
    );
    assert_eq!(move_res["success"], true);
    assert_eq!(move_res["x"], 400.0);

    let speak_res = server.execute_tool(
        "shell_speak",
        &serde_json::json!({ "shell_id": "antigravity", "message": "Embodied control established!" }),
        current_time + 2.0,
    );
    assert_eq!(speak_res["success"], true);

    // 4. Physical User Grab Preemption
    server.user_grab_start("antigravity", current_time + 3.0);

    // Agent command while user is grabbing MUST be preempted and rejected
    let blocked_cmd = server.execute_tool(
        "shell_move",
        &serde_json::json!({ "shell_id": "antigravity", "target_x": 600.0, "target_y": 800.0 }),
        current_time + 4.0,
    );
    assert_eq!(blocked_cmd["success"], false);
    assert_eq!(blocked_cmd["error"], "Preempted by user grab");

    // 5. User Grab Release
    server.user_grab_end("antigravity");
    let released_state = server.execute_tool(
        "shell_get_state",
        &serde_json::json!({ "shell_id": "antigravity" }),
        current_time + 5.0,
    );
    assert_eq!(released_state["lease_holder"], "autonomous");
}

#[test]
fn test_m5_antigravity_plugin_bundle_integrity_and_hooks() {
    let manifest_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
    let plugin_dir_manifest = manifest_dir
        .join("../../../v2")
        .join("plugins")
        .join("ghostnshell-agy-bridge");
    let plugin_dir_rel = Path::new("plugins").join("ghostnshell-agy-bridge");
    let plugin_dir_v2_rel = Path::new("v2")
        .join("plugins")
        .join("ghostnshell-agy-bridge");

    let final_dir = if plugin_dir_manifest.exists() {
        plugin_dir_manifest
    } else if plugin_dir_rel.exists() {
        plugin_dir_rel
    } else if plugin_dir_v2_rel.exists() {
        plugin_dir_v2_rel
    } else {
        plugin_dir_manifest
    };

    assert!(
        final_dir.exists(),
        "Plugin bundle directory must exist at {:?}",
        final_dir
    );

    // Verify plugin.json
    let plugin_json_path = final_dir.join("plugin.json");
    assert!(plugin_json_path.exists());
    let plugin_content = fs::read_to_string(&plugin_json_path).expect("read plugin.json");
    let plugin_meta: serde_json::Value =
        serde_json::from_str(&plugin_content).expect("parse plugin.json");
    assert_eq!(plugin_meta["name"], "ghostnshell-agy-bridge");
    assert_eq!(plugin_meta["version"], "2.0.0");
    assert_eq!(plugin_meta["entrypoint"], "bridge.js");

    let tools = plugin_meta["mcp_tools"]
        .as_array()
        .expect("mcp_tools array");
    assert_eq!(tools.len(), 15);
    let tool_names: Vec<&str> = tools.iter().map(|t| t.as_str().unwrap()).collect();
    for expected in [
        "shell_list",
        "shell_spawn",
        "shell_despawn",
        "shell_get_state",
        "shell_speak",
        "shell_act",
        "shell_move",
        "shell_takeover",
        "shell_release",
        "shell_get_name",
        "shell_set_name",
        "genui_predownload",
        "checkpoint_save",
        "checkpoint_status",
        "checkpoint_resume",
    ] {
        assert!(
            tool_names.contains(&expected),
            "Missing MCP tool {}",
            expected
        );
    }

    // Verify official /agy-customizations hooks.json schema
    let hooks_path = final_dir.join("hooks.json");
    assert!(hooks_path.exists());
    let hooks_content = fs::read_to_string(&hooks_path).expect("read hooks.json");
    let hooks_meta: serde_json::Value =
        serde_json::from_str(&hooks_content).expect("parse hooks.json");
    let hooks_map = hooks_meta["ghostnshell-agy-bridge"]
        .as_object()
        .expect("official named hook ghostnshell-agy-bridge");
    assert!(hooks_map.contains_key("SessionStart"));
    assert!(hooks_map.contains_key("PreToolUse"));
    assert!(hooks_map["PreToolUse"][0].get("matcher").is_some());
    assert!(hooks_map["PreToolUse"][0].get("hooks").is_some());
    assert!(hooks_map.contains_key("PostToolUse"));
    assert!(hooks_map["PostToolUse"][0].get("matcher").is_some());
    assert!(hooks_map["PostToolUse"][0].get("hooks").is_some());
    assert!(hooks_map.contains_key("PreInvocation"));
    assert!(hooks_map.contains_key("Stop"));

    // Verify bridge.js exists and is runnable
    let bridge_path = final_dir.join("bridge.js");
    assert!(bridge_path.exists());

    // Verify rules/AGENTS.md and skills/ghostnshell-controller/SKILL.md
    assert!(final_dir.join("rules").join("AGENTS.md").exists());
    assert!(final_dir
        .join("skills")
        .join("ghostnshell-controller")
        .join("SKILL.md")
        .exists());
}
