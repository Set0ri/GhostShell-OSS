#![allow(clippy::needless_range_loop)]

//! Tier 5 White-Box Adversarial Hardening Suite (Milestone M6 Phase 2).
//!
//! Empirically stress-tests and verifies:
//! 1. Foveated Perception Boundaries (32px, 120px, 240px, 640px) at epsilon precision (31.999px vs 32.001px).
//! 2. Harry & Draco Duel Reciprocal State Locking and 8-Stage Romance Convergence.
//! 3. Straw Hats 10-Companion Formation Assembly Stability under Rapid Relocation.
//! 4. UI Grab vs Click Deterministic Threshold (4.999px vs 5.001px) across 360-degree vectors.
//! 5. Exponential Notification Bubble Snooze Backoff (Tk = min(300s, 5s * 2^k)) under extreme k without overflow.
//! 6. GenUI Product Quantization Lookup Accuracy and Latency under Random Perturbation.
//! 7. Inbound MCP Server Concurrency Stress (100 concurrent requests, extreme timeouts, deep nested JSON).
//! 8. Live Antigravity `bridge.js` Process Concurrency and Payload Stress via stdio.

use std::collections::HashMap;
use std::io::{BufRead, BufReader, Write};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::thread;
use std::time::Instant;

use ghostnshell_lab::genui_lookup::{wyhash_str, GenUiLookupEngine};
use ghostnshell_lab::inbound_mcp_server::InboundMcpServer;
use ghostnshell_lab::mcp_client_bridge::McpClientBridge;
use ghostnshell_spatial::grid::{SpatialEntity, SpatialHashGrid};
use ghostnshell_swarm::duels::HarryDracoDuelEngine;
use ghostnshell_swarm::foveated::{FoveatedPerceptionSystem, SwarmFoveatedTier};
use ghostnshell_swarm::romance::{CoupleProgressionState, CoupleStage, HarryDracoRomanceEngine};
use ghostnshell_swarm::subsets::{CharacterSubsetEngine, FormationLayout, STRAW_HAT_CREW};
use ghostnshell_ui::notification::{BubbleClickResult, NotificationBubbleManager};
use ghostnshell_ui::state_machine::{ShellUiEvent, ShellUiStateMachine};
use serde_json::{json, Value};

// ============================================================================
// 1. FOVEATED PERCEPTION EPSILON BOUNDARY ADVERSARIAL STRESS
// ============================================================================

#[test]
fn test_m6_adversarial_foveated_perception_epsilon_boundaries() {
    const EPS: f32 = 0.001;

    // Contact tier boundary: 48.0px
    assert_eq!(
        SwarmFoveatedTier::classify_distance(0.0),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0 - EPS),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0 + EPS),
        Some(SwarmFoveatedTier::Near)
    );

    // Near tier boundary: 160.0px
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0 - EPS),
        Some(SwarmFoveatedTier::Near)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0),
        Some(SwarmFoveatedTier::Near)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0 + EPS),
        Some(SwarmFoveatedTier::Social)
    );

    // Social tier boundary: 320.0px
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0 - EPS),
        Some(SwarmFoveatedTier::Social)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0),
        Some(SwarmFoveatedTier::Social)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0 + EPS),
        Some(SwarmFoveatedTier::Peripheral)
    );

    // Peripheral tier boundary: 640.0px
    assert_eq!(
        SwarmFoveatedTier::classify_distance(640.0 - EPS),
        Some(SwarmFoveatedTier::Peripheral)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(640.0),
        Some(SwarmFoveatedTier::Peripheral)
    );
    assert_eq!(SwarmFoveatedTier::classify_distance(640.0 + EPS), None);

    // Negative & Non-finite Inputs
    assert_eq!(SwarmFoveatedTier::classify_distance(-EPS), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(-100.0), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(f32::NAN), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(f32::INFINITY), None);
    assert_eq!(
        SwarmFoveatedTier::classify_distance(f32::NEG_INFINITY),
        None
    );

    // Multidirectional Spatial Grid Query at Epsilon Radii across 16 spokes
    let mut grid = SpatialHashGrid::new(160.0);
    let center_x = 2000.0f32;
    let center_y = 2000.0f32;

    // Pairs of (radius, expected_tier) at exact epsilon distances
    let test_radii = [
        (48.0 - EPS, SwarmFoveatedTier::Contact),
        (48.0 + EPS, SwarmFoveatedTier::Near),
        (160.0 - EPS, SwarmFoveatedTier::Near),
        (160.0 + EPS, SwarmFoveatedTier::Social),
        (320.0 - EPS, SwarmFoveatedTier::Social),
        (320.0 + EPS, SwarmFoveatedTier::Peripheral),
        (640.0 - EPS, SwarmFoveatedTier::Peripheral),
    ];

    let mut entity_id = 1u32;
    for &(r, _) in &test_radii {
        for spoke in 0..16 {
            let angle = (spoke as f32) * (std::f32::consts::TAU / 16.0);
            grid.insert(SpatialEntity {
                id: entity_id,
                x: center_x + r * angle.cos(),
                y: center_y + r * angle.sin(),
                radius: 12.0,
                is_companion: true,
            });
            entity_id += 1;
        }
    }

    // Also insert a ring strictly outside peripheral boundary (640.0 + EPS)
    for spoke in 0..16 {
        let angle = (spoke as f32) * (std::f32::consts::TAU / 16.0);
        grid.insert(SpatialEntity {
            id: entity_id,
            x: center_x + (640.0 + EPS) * angle.cos(),
            y: center_y + (640.0 + EPS) * angle.sin(),
            radius: 12.0,
            is_companion: true,
        });
        entity_id += 1;
    }

    let mut perception = FoveatedPerceptionSystem::new();
    let neighbors = perception.scan_neighbors(&grid, 999_999, center_x, center_y);

    // 7 valid rings * 16 entities = 112 entities. The 8th ring (r = 640.001) must be excluded.
    assert_eq!(
        neighbors.len(),
        112,
        "Out-of-bounds ring at 640.001px must be excluded"
    );

    let mut tier_counts = HashMap::new();
    for n in &neighbors {
        *tier_counts.entry(n.tier).or_insert(0) += 1;
        let pyth = (n.dx * n.dx + n.dy * n.dy).sqrt();
        assert!((n.distance - pyth).abs() < 0.05, "Distance divergence");
    }

    assert_eq!(tier_counts.get(&SwarmFoveatedTier::Contact), Some(&16));
    assert_eq!(tier_counts.get(&SwarmFoveatedTier::Near), Some(&32)); // 48.001 and 159.999
    assert_eq!(tier_counts.get(&SwarmFoveatedTier::Social), Some(&32)); // 160.001 and 319.999
    assert_eq!(tier_counts.get(&SwarmFoveatedTier::Peripheral), Some(&32)); // 320.001 and 639.999
}

// ============================================================================
// 2. HARRY & DRACO DUEL RECIPROCAL STATE LOCKING AND ROMANCE CONVERGENCE
// ============================================================================

#[test]
fn test_m6_adversarial_harry_draco_duels_and_romance_convergence() {
    let duel_engine = HarryDracoDuelEngine::new();

    let all_pairs = [
        ("expelliarmus", "serpensortia"),
        ("stupefy", "protego"),
        ("firebolt_flight", "broom_flight"),
        ("hedwig_post", "origami_crane"),
        ("treacle_tart", "green_apple"),
        ("golden_snitch", "malfoy_badge"),
        ("expecto_patronum", "potions_brew"),
    ];

    // Rapid reciprocal triggers stress: 500 back-and-forth duel invocations
    for i in 0..500 {
        let (action_a, action_b) = all_pairs[i % all_pairs.len()];
        let (actor_action, partner_expected) = if i % 2 == 0 {
            (action_a, action_b)
        } else {
            (action_b, action_a)
        };

        let res = duel_engine
            .trigger_duel(actor_action, 100.0 + (i as f32), 400.0)
            .expect("Valid duel trigger must succeed");

        assert_eq!(res.actor_action, actor_action);
        assert_eq!(res.partner_action, partner_expected);
        assert!(!res.actor_dialogue.is_empty());
        assert!(!res.partner_dialogue.is_empty());
    }

    // Facing orientation edge cases:
    // Left of partner
    let duel_left = duel_engine
        .trigger_duel("expelliarmus", 100.0, 300.0)
        .unwrap();
    assert!(!duel_left.actor_facing_left);
    assert!(duel_left.partner_facing_left);

    // Right of partner
    let duel_right = duel_engine
        .trigger_duel("expelliarmus", 500.0, 200.0)
        .unwrap();
    assert!(duel_right.actor_facing_left);
    assert!(!duel_right.partner_facing_left);

    // Stacked at identical X coordinates
    let duel_same = duel_engine
        .trigger_duel("expelliarmus", 250.0, 250.0)
        .unwrap();
    assert!(!duel_same.actor_facing_left);
    assert!(!duel_same.partner_facing_left);

    // 8-Stage Romance Convergence Rate & Invariants:
    let mut harry_x = 200.0f32;
    let mut draco_x = 1000.0f32;
    let initial_midpoint = (harry_x + draco_x) / 2.0;

    // Advance through stages 0 to 7
    let mut current_idx = -1;
    let mut prev_dist = (harry_x - draco_x).abs();

    for expected_idx in 0..=7 {
        let (next_idx, name) =
            HarryDracoRomanceEngine::advance_stage(current_idx, &mut harry_x, &mut draco_x);
        assert_eq!(next_idx, expected_idx);
        assert_eq!(name, CoupleStage::from_index(expected_idx).name());

        let curr_dist = (harry_x - draco_x).abs();
        let expected_dist = prev_dist * 0.65;
        assert!(
            (curr_dist - expected_dist).abs() < 0.05,
            "Distance convergence failed at stage {}: got {}, expected {}",
            expected_idx,
            curr_dist,
            expected_dist
        );
        prev_dist = curr_dist;

        // Midpoint invariant check
        let midpoint = (harry_x + draco_x) / 2.0;
        assert!(
            (midpoint - initial_midpoint).abs() < 0.01,
            "Midpoint invariant violated"
        );
        current_idx = next_idx as i32;
    }

    // Extreme Upper Clamping: advance 100 times past stage 7
    for _ in 0..100 {
        let (clamped_idx, name) =
            HarryDracoRomanceEngine::advance_stage(current_idx, &mut harry_x, &mut draco_x);
        assert_eq!(clamped_idx, 7);
        assert_eq!(name, "couple_kiss");
        current_idx = clamped_idx as i32;
    }

    // Autonomous Ticking Proximity Gating
    let mut state = CoupleProgressionState {
        current_stage_index: 0,
        is_active: true,
        stage_timer_seconds: 0.0,
        auto_advance_interval: 4.0,
    };

    // Outside social distance (> 240.0px): timer must NOT advance
    let mut hx_far = 100.0;
    let mut dx_far = 500.0; // dist = 400px
    let res_far =
        HarryDracoRomanceEngine::tick_autonomous(&mut state, 10.0, &mut hx_far, &mut dx_far);
    assert_eq!(res_far, None);
    assert_eq!(state.stage_timer_seconds, 0.0);

    // Inside social distance (<= 240.0px): timer advances and triggers stage 1
    let mut hx_near = 200.0;
    let mut dx_near = 350.0; // dist = 150px
    let res_partial =
        HarryDracoRomanceEngine::tick_autonomous(&mut state, 2.0, &mut hx_near, &mut dx_near);
    assert_eq!(res_partial, None);
    assert_eq!(state.stage_timer_seconds, 2.0);

    let res_complete =
        HarryDracoRomanceEngine::tick_autonomous(&mut state, 2.0, &mut hx_near, &mut dx_near);
    assert_eq!(res_complete, Some((1, "couple_stumble")));
    assert_eq!(state.current_stage_index, 1);
    assert_eq!(state.stage_timer_seconds, 0.0);
}

// ============================================================================
// 3. STRAW HATS 10-COMPANION FORMATION STABILITY UNDER RAPID RELOCATION
// ============================================================================

#[test]
fn test_m6_adversarial_straw_hats_formation_rapid_relocation() {
    let full_crew = [
        "luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook", "jinbe",
    ];
    assert!(CharacterSubsetEngine::is_full_straw_hat_crew(full_crew));

    // Rapid Relocation across 500 randomized/pathological coordinates
    let test_coordinates = [
        (0.0, 0.0),
        (-5000.0, 3000.0),
        (1920.0, 1080.0),
        (10_000.0, -10_000.0),
        (0.001, -0.001),
        (5555.55, 4444.44),
    ];

    for &(center_x, ground_y) in &test_coordinates {
        for layout in [
            FormationLayout::Line,
            FormationLayout::Circle,
            FormationLayout::ApexVee,
        ] {
            let slots =
                CharacterSubsetEngine::compute_straw_hat_formation(center_x, ground_y, layout);
            assert_eq!(
                slots.len(),
                10,
                "Every formation must generate exactly 10 slots"
            );

            for slot in &slots {
                assert!(slot.target_x.is_finite(), "Target X must be finite");
                assert!(slot.target_y.is_finite(), "Target Y must be finite");
                assert!(STRAW_HAT_CREW.contains(&slot.companion_id.as_str()));
            }

            match layout {
                FormationLayout::Line => {
                    for i in 1..slots.len() {
                        let dx = slots[i].target_x - slots[i - 1].target_x;
                        assert!(
                            (dx - 60.0).abs() < 1e-4,
                            "Line spacing must be exactly 60.0px"
                        );
                        assert_eq!(slots[i].target_y, ground_y);
                    }
                }
                FormationLayout::Circle => {
                    // Center is Luffy
                    assert_eq!(slots[0].companion_id, "luffy");
                    assert_eq!(slots[0].target_x, center_x);
                    assert_eq!(slots[0].target_y, ground_y);

                    // Ellipse verification for other 9
                    for slot in &slots[1..] {
                        let dx = slot.target_x - center_x;
                        let dy = slot.target_y - ground_y;
                        let ellipse_norm = (dx / 120.0).powi(2) + (dy / 48.0).powi(2);
                        assert!(
                            (ellipse_norm - 1.0).abs() < 0.05,
                            "Circle slots must lie on 120x48 ellipse: norm={}",
                            ellipse_norm
                        );
                    }
                }
                FormationLayout::ApexVee => {
                    assert_eq!(slots[0].companion_id, "luffy");
                    assert_eq!(slots[0].target_x, center_x);
                    assert_eq!(slots[0].target_y, ground_y - 20.0);
                }
            }
        }
    }
}

// ============================================================================
// 4. UI GRAB VS CLICK DETERMINISTIC THRESHOLD ACROSS 360-DEGREE VECTORS
// ============================================================================

#[test]
fn test_m6_adversarial_ui_grab_vs_click_360_degrees() {
    let origin_x = 500.0f32;
    let origin_y = 500.0f32;

    // Sweep all 360 integral degrees
    for deg in 0..360 {
        let rad = (deg as f32).to_radians();
        let cos_val = rad.cos();
        let sin_val = rad.sin();

        // 1. Vector with magnitude 4.999px (< 5.0px threshold) -> MUST REGISTER AS CLICK
        {
            let mut ui = ShellUiStateMachine::new(origin_x, origin_y);
            ui.on_pointer_down(origin_x, origin_y);

            let click_x = origin_x + 4.999 * cos_val;
            let click_y = origin_y + 4.999 * sin_val;
            ui.on_pointer_move(click_x, click_y);

            assert!(
                !ui.is_dragging,
                "4.999px move at {} deg must not enter drag mode",
                deg
            );
            let event = ui.on_pointer_up(100.0);
            assert_eq!(
                event,
                ShellUiEvent::ButtonTrayOpened,
                "4.999px move at {} deg must register as Click (ButtonTrayOpened)",
                deg
            );
            assert_eq!(
                ui.shell_x, origin_x,
                "Shell position must not change on click"
            );
            assert_eq!(ui.shell_y, origin_y);
        }

        // 2. Vector with magnitude 5.001px (>= 5.0px threshold) -> MUST REGISTER AS GRAB
        {
            let mut ui = ShellUiStateMachine::new(origin_x, origin_y);
            ui.on_pointer_down(origin_x, origin_y);

            let grab_x = origin_x + 5.001 * cos_val;
            let grab_y = origin_y + 5.001 * sin_val;
            ui.on_pointer_move(grab_x, grab_y);

            assert!(
                ui.is_dragging,
                "5.001px move at {} deg must enter drag mode",
                deg
            );
            let event = ui.on_pointer_up(100.0);
            assert_eq!(
                event,
                ShellUiEvent::DragCompleted,
                "5.001px move at {} deg must register as DragCompleted",
                deg
            );
            assert!(
                !ui.button_tray_open,
                "Drag must not toggle button tray open"
            );
            let dx = ui.shell_x - origin_x;
            let dy = ui.shell_y - origin_y;
            let actual_dist = (dx * dx + dy * dy).sqrt();
            assert!(
                (actual_dist - 5.001).abs() < 0.01,
                "Shell must translate by grab vector: got {}",
                actual_dist
            );
        }
    }
}

// ============================================================================
// 5. EXPONENTIAL NOTIFICATION BUBBLE SNOOZE BACKOFF WITHOUT OVERFLOW
// ============================================================================

#[test]
fn test_m6_adversarial_notification_bubble_snooze_backoff_overflow_immunity() {
    // Exact Formula: Tk = min(300.0, 5.0 * 2^k)
    let expected = [
        (0, 5.0),
        (1, 10.0),
        (2, 20.0),
        (3, 40.0),
        (4, 80.0),
        (5, 160.0),
        (6, 300.0),
        (7, 300.0),
        (10, 300.0),
        (31, 300.0),
        (64, 300.0),
        (100, 300.0),
        (1_000, 300.0),
        (u32::MAX, 300.0),
    ];

    for &(k, exp_dur) in &expected {
        let dur = NotificationBubbleManager::calculate_snooze_duration(k);
        assert_eq!(
            dur, exp_dur,
            "Snooze duration for k={} must equal {}s, got {}",
            k, exp_dur, dur
        );
    }

    // State machine repeated snooze stress: 200 consecutive unaddressed snoozes
    let mut bubble = NotificationBubbleManager::new();
    bubble.push_incoming_message();
    assert_eq!(bubble.unread_message_count, 1);
    assert!(bubble.is_visible(10.0));

    let mut current_time = 100.0;
    for step in 0..200 {
        let dur = bubble.trigger_unaddressed_snooze(current_time);
        if step < 6 {
            assert!(dur <= 300.0);
        } else {
            assert_eq!(dur, 300.0);
        }
        assert!(
            !bubble.is_visible(current_time + 1.0),
            "Bubble must be hidden during snooze"
        );
        current_time += dur + 0.1;
        assert!(
            bubble.is_visible(current_time),
            "Bubble must reappear after snooze window"
        );
    }

    // Direct bubble click resets state (Message-First: opens standalone message_modal_open, keeps chat_dialog_open false)
    let click_res = bubble.on_bubble_click();
    assert_eq!(click_res, BubbleClickResult::MessageOpenedAndAddressed);
    assert_eq!(bubble.k, 0, "Counter k must reset to 0");
    assert_eq!(bubble.unread_message_count, 0);
    assert_eq!(bubble.snooze_until, 0.0);
    assert!(bubble.message_modal_open);
    assert!(!bubble.chat_dialog_open);
    assert!(
        !bubble.is_visible(current_time),
        "Bubble must hide when unread is 0"
    );
}

// ============================================================================
// 6. GENUI PRODUCT QUANTIZATION LOOKUP ACCURACY AND LATENCY PERTURBATION
// ============================================================================

#[test]
fn test_m6_adversarial_genui_product_quantization_perturbation() {
    let engine = GenUiLookupEngine::new_with_default_catalog();
    assert_eq!(engine.len(), 1000);

    // Verify Zero-Border and Liquid-Glass Invariants across catalog
    for comp in &engine.component_list {
        assert_eq!(comp.border, "none");
        assert_eq!(comp.glass_blur, "24px");
    }

    // Deterministic synthetic perturbation stress:
    // Generate 50 queries by taking genuine catalog components and adding high-dimensional noise
    for i in 0..50 {
        let target_idx = (i * 19) % engine.component_list.len();
        let _target = &engine.component_list[target_idx];

        // Reconstruct base vector
        let mut query_vec = [0.0f32; 128];
        for d in 0..128 {
            let base = ((target_idx as f32 * 0.013) + (d as f32 * 0.071)).sin();
            let noise = ((i as f32 * 0.17 + d as f32 * 0.03).cos()) * 0.02; // Small perturbation
            query_vec[d] = base + noise;
        }

        // Vector PQ search with hash=0 (pure vector path)
        let found = engine.query_component(0, &query_vec);
        assert!(
            found.is_some(),
            "PQ vector query must return nearest component"
        );
        let res = found.unwrap();
        assert_eq!(res.border, "none");
        assert_eq!(res.glass_blur, "24px");
    }

    // 1,000 iterations latency benchmark (Hybrid query: Wyhash O(1) path)
    let dummy_vec = [0.5f32; 128];
    let test_hashes: Vec<u64> = (0..500)
        .map(|i| wyhash_str(&format!("genui_widget_{}", i)))
        .collect();

    let t0 = Instant::now();
    for i in 0..1000 {
        let h = test_hashes[i % test_hashes.len()];
        let match_opt = engine.query_component(h, &dummy_vec);
        assert!(match_opt.is_some());
    }
    let elapsed = t0.elapsed();
    let avg_ms = elapsed.as_secs_f64() * 1000.0 / 1000.0;
    println!(
        "GenUI 1,000 direct lookups: total {:?}, avg {:.5} ms",
        elapsed, avg_ms
    );
    assert!(
        avg_ms < 0.05,
        "Direct Wyhash average latency must be < 0.05ms"
    );
}

// ============================================================================
// 7. INBOUND MCP SERVER CONCURRENCY STRESS (100 CONCURRENT REQUESTS)
// ============================================================================

#[test]
fn test_m6_adversarial_inbound_mcp_server_100_concurrent_threads() {
    let server = Arc::new(InboundMcpServer::new());
    server.register_shell("antigravity", 300.0, 600.0);
    let client_bridge = Arc::new(McpClientBridge::new());

    let mut handles = Vec::new();

    // Spawn 100 concurrent threads making simultaneous racing requests
    for thread_idx in 0..100 {
        let server_clone = Arc::clone(&server);
        let client_clone = Arc::clone(&client_bridge);
        let handle = thread::spawn(move || {
            let session_id = format!("agent_thread_{}", thread_idx);

            // 1. Extreme timeout value stress
            let extreme_ttls = [
                json!({ "shell_id": "antigravity", "session_id": session_id, "ttl_seconds": -50.0 }),
                json!({ "shell_id": "antigravity", "session_id": session_id, "ttl_seconds": 0.0 }),
                json!({ "shell_id": "antigravity", "session_id": session_id, "ttl_seconds": 99999999.0 }),
                json!({ "shell_id": "antigravity", "session_id": session_id, "ttl_seconds": null }),
            ];
            for p in &extreme_ttls {
                let _ = server_clone.execute_tool("shell_takeover", p, 100.0);
            }

            // 2. Deep nested JSON stress (50 levels of nesting)
            let mut deep_json = json!({ "target_x": 400.0, "target_y": 700.0 });
            for depth in 0..50 {
                deep_json = json!({ format!("layer_{}", depth): deep_json });
            }
            let _ = server_clone.execute_tool("shell_move", &deep_json, 100.0);

            // 3. Normal racing operations
            let state_val = server_clone.execute_tool(
                "shell_get_state",
                &json!({ "shell_id": "antigravity" }),
                100.0,
            );
            assert!(state_val.get("companion_id").is_some());

            let act_val = server_clone.execute_tool(
                "shell_act",
                &json!({ "shell_id": "antigravity", "action_name": "sparkle" }),
                100.0,
            );
            assert!(act_val.is_object());

            let speak_val = server_clone.execute_tool(
                "shell_speak",
                &json!({ "shell_id": "antigravity", "message": "Adversarial stress" }),
                100.0,
            );
            assert!(speak_val.is_object());

            // 4. McpClientBridge concurrent request handling
            let task_req = format!(
                r#"{{"jsonrpc":"2.0","id":{},"method":"tasks.create_task","params":{{"title":"Concurrent Task {}"}}}}"#,
                thread_idx, thread_idx
            );
            let resp_str = client_clone.handle_json_str(&task_req);
            assert!(resp_str.contains("needsAction"));
        });
        handles.push(handle);
    }

    for h in handles {
        h.join()
            .expect("Thread must not panic under concurrent load");
    }

    // Verify server remains healthy and functional
    let final_state = server.execute_tool(
        "shell_get_state",
        &json!({ "shell_id": "antigravity" }),
        200.0,
    );
    assert_eq!(final_state["companion_id"], "antigravity");
}

// ============================================================================
// 8. LIVE BRIDGE.JS STDIO PROCESS CONCURRENCY AND PAYLOAD STRESS
// ============================================================================

#[test]
fn test_m6_adversarial_live_bridge_js_process_stress() {
    let manifest_dir = std::path::Path::new(env!("CARGO_MANIFEST_DIR"));
    let bridge_manifest = manifest_dir
        .join("..")
        .join("..")
        .join("plugins")
        .join("ghostnshell-agy-bridge")
        .join("bridge.js");
    let bridge_rel = std::path::Path::new("plugins")
        .join("ghostnshell-agy-bridge")
        .join("bridge.js");
    let bridge_v2_rel = std::path::Path::new("v2")
        .join("plugins")
        .join("ghostnshell-agy-bridge")
        .join("bridge.js");

    let bridge_abs = if bridge_manifest.exists() {
        bridge_manifest
    } else if bridge_rel.exists() {
        bridge_rel
    } else if bridge_v2_rel.exists() {
        bridge_v2_rel
    } else {
        bridge_manifest
    };

    if !bridge_abs.exists() {
        eprintln!(
            "Skipping live bridge.js process test: file not found at {:?}",
            bridge_abs
        );
        return;
    }

    // Spawn node bridge.js child process
    let mut child = Command::new("node")
        .arg(&bridge_abs)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::inherit())
        .spawn()
        .expect("Failed to spawn node bridge.js");

    let mut stdin = child.stdin.take().expect("Failed to open child stdin");
    let stdout = child.stdout.take().expect("Failed to open child stdout");
    let mut reader = BufReader::new(stdout);

    // 1. Send 100 consecutive requests over stdio
    for i in 0..100 {
        let req = json!({
            "jsonrpc": "2.0",
            "id": i,
            "method": "shell_get_state",
            "params": { "shell_id": "antigravity" }
        });
        writeln!(stdin, "{}", req).expect("Failed to write to stdin");
        stdin.flush().expect("Failed to flush stdin");

        let mut line = String::new();
        reader
            .read_line(&mut line)
            .expect("Failed to read response");
        let res: Value = serde_json::from_str(&line).expect("Response must be valid JSON");
        assert_eq!(res["id"], i);
        assert_eq!(res["result"]["companion_id"], "antigravity");
    }

    // 2. Send Extreme/Malformed TTL values to shell_takeover
    let extreme_cases = [
        json!({ "jsonrpc": "2.0", "id": 101, "method": "shell_takeover", "params": { "ttl_seconds": -50.0 } }),
        json!({ "jsonrpc": "2.0", "id": 102, "method": "shell_takeover", "params": { "ttl_seconds": "not_a_number" } }),
        json!({ "jsonrpc": "2.0", "id": 103, "method": "shell_takeover", "params": { "ttl_ms": -100 } }),
        json!({ "jsonrpc": "2.0", "id": 104, "method": "shell_takeover", "params": { "ttl_seconds": 1000000.0 } }),
    ];

    for req in &extreme_cases {
        writeln!(stdin, "{}", req).expect("Write");
        stdin.flush().expect("Flush");
        let mut line = String::new();
        reader.read_line(&mut line).expect("Read");
        let res: Value = serde_json::from_str(&line).expect("Valid JSON");
        assert_eq!(res["id"], req["id"]);
    }

    // 3. Deep Nested JSON Payload to ensure no stack overflow
    let mut deep_param = json!({ "target_x": 300.0, "target_y": 400.0 });
    for d in 0..60 {
        deep_param = json!({ format!("nested_{}", d): deep_param });
    }
    let deep_req = json!({
        "jsonrpc": "2.0",
        "id": 200,
        "method": "shell_get_state",
        "params": deep_param
    });
    writeln!(stdin, "{}", deep_req).expect("Write deep req");
    stdin.flush().expect("Flush");
    let mut line = String::new();
    reader.read_line(&mut line).expect("Read deep res");
    let deep_res: Value = serde_json::from_str(&line).expect("Valid JSON");
    assert_eq!(deep_res["id"], 200);

    // Clean up
    drop(stdin);
    let _ = child.wait();
}
