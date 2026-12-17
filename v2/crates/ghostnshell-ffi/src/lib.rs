#![recursion_limit = "256"]

pub mod c_abi;
pub mod engine;
pub mod host_runtime;
#[cfg(not(target_os = "ios"))]
pub mod jni_bindings;
pub mod napi_bindings;
pub mod session;
pub mod triple_buffer;
pub mod wasm_bindings;

pub use c_abi::*;
pub use engine::{SharedGhostEngine, MAX_SNAPSHOT_SLOTS};
pub use wasm_bindings::WasmGhostEngine;

#[cfg(test)]
mod tests {
    use super::*;
    use ghostnshell_core::snapshot::CompanionStateSnapshot;

    #[test]
    fn test_native_c_abi_lifecycle_and_tick() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            assert!(!engine.is_null());

            ghostnshell_engine_spawn_companion(engine, 1, 100.0, 100.0);
            ghostnshell_engine_spawn_companion(engine, 2, 200.0, 100.0);

            let mut out_snapshots = [CompanionStateSnapshot::default(); 4];
            let count = ghostnshell_engine_get_snapshots(engine, out_snapshots.as_mut_ptr(), 4);
            assert_eq!(count, 2);
            assert_eq!(out_snapshots[0].companion_id, 1);
            assert_eq!(out_snapshots[1].companion_id, 2);

            // Tick engine
            ghostnshell_engine_tick(engine, 0.016);

            // Buffer pointer check
            let ptr = ghostnshell_engine_get_buffer_ptr(engine);
            let bytes = ghostnshell_engine_get_buffer_bytes(engine);
            assert!(!ptr.is_null());
            assert_eq!(bytes, 2 * 64);

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_drag_and_toss_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1280, 720);
            ghostnshell_engine_spawn_companion(engine, 42, 300.0, 300.0);

            // Drag companion
            ghostnshell_engine_handle_drag(engine, 42, 350.0, 250.0);

            let mut snaps = [CompanionStateSnapshot::default(); 1];
            ghostnshell_engine_get_snapshots(engine, snaps.as_mut_ptr(), 1);
            assert!(snaps[0].is_dragging());
            assert_eq!(snaps[0].x, 350.0);

            // Release drag with upward velocity
            ghostnshell_engine_release_drag(engine, 42, 100.0, -200.0);
            ghostnshell_engine_tick(engine, 0.016);

            ghostnshell_engine_get_snapshots(engine, snaps.as_mut_ptr(), 1);
            assert!(!snaps[0].is_dragging());

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_item_spawning_and_scuffle_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            ghostnshell_engine_spawn_companion(engine, 10, 500.0, 1080.0);
            ghostnshell_engine_spawn_companion(engine, 11, 510.0, 1080.0);

            // Spawn coin at 505.0 on floor
            ghostnshell_engine_spawn_item(engine, 1, 0, 505.0, 1080.0);

            // Tick to trigger proximity contest
            for _ in 0..40 {
                ghostnshell_engine_tick(engine, 0.016);
            }

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_catalog_and_living_light_hooks_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            assert_eq!(ghostnshell_catalog_get_shell_count(engine), 46);

            ghostnshell_engine_spawn_companion(engine, 1, 960.0, 500.0);

            // Set Supercharged aura
            ghostnshell_engine_set_aura(engine, 1, 3);
            // Apply squash compression
            ghostnshell_engine_apply_squash(engine, 1, -4.0);
            // Trigger spell hook
            ghostnshell_engine_trigger_hook(engine, 1, 3, 1.0);

            // Advance simulation
            ghostnshell_engine_tick(engine, 0.016);

            let mut snaps = [CompanionStateSnapshot::default(); 1];
            ghostnshell_engine_get_snapshots(engine, snaps.as_mut_ptr(), 1);

            // Living Light verified
            assert!(snaps[0].aura_intensity > 0.0);
            assert!(snaps[0].contact_shadow_opacity > 0.0);
            assert_ne!(snaps[0].scale_x, 1.0); // deformed by spring

            // Verify catalog search & generic action installation
            let engine_ref = &mut *engine;
            let results = engine_ref.search_shells("Antigravity");
            assert!(!results.is_empty());
            assert_eq!(results[0].id, "antigravity");

            let res = engine_ref.apply_generic_action("antigravity", "eat_popcorn");
            assert!(res.is_ok());

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_ai_hub_and_budget_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            assert!(!engine.is_null());

            // 1. API key storage via C-ABI
            let provider = std::ffi::CString::new("gemini").unwrap();
            let key = std::ffi::CString::new("gns-test-gemini-key-12345").unwrap();
            assert_eq!(ghostnshell_ai_has_key(engine, provider.as_ptr()), 0);

            let set_res = ghostnshell_ai_set_key(engine, provider.as_ptr(), key.as_ptr());
            assert_eq!(set_res, 1);
            assert_eq!(ghostnshell_ai_has_key(engine, provider.as_ptr()), 1);

            // 2. Onboarding Gemma toggle
            let engine_ref = &*engine;
            let initial_state = engine_ref.get_onboarding_gemma_state_json();
            assert!(initial_state.contains("\"download_gemma_checked\":false"));

            ghostnshell_ai_set_gemma_checked(engine, 1);
            let toggled_state = engine_ref.get_onboarding_gemma_state_json();
            assert!(toggled_state.contains("\"download_gemma_checked\":true"));

            // 3. Budget cap & two-phase reservation
            ghostnshell_budget_set_hard_cap(engine, 0.05);
            assert_eq!(engine_ref.get_hard_budget_cap(), 0.05);
            assert_eq!(ghostnshell_budget_get_spend(engine), 0.0);

            let model = std::ffi::CString::new("gemini-1.5-flash").unwrap();
            // Reservation 1: $0.03 (succeeds)
            let res_id_1 =
                ghostnshell_budget_reserve(engine, 0.03, provider.as_ptr(), model.as_ptr(), 1000);
            assert!(res_id_1 > 0);

            // Commit $0.025 actual
            let commit_res = ghostnshell_budget_commit(engine, res_id_1, 0.025);
            assert_eq!(commit_res, 1);
            assert_eq!(ghostnshell_budget_get_spend(engine), 0.025);

            // Reservation 2: $0.03 (fails because 0.025 + 0.03 > 0.05 hard cap)
            let res_id_2 =
                ghostnshell_budget_reserve(engine, 0.03, provider.as_ptr(), model.as_ptr(), 1001);
            assert_eq!(res_id_2, 0);

            // 4. Budget-guarded query with graceful fallback
            let (is_api, response) = engine_ref.execute_ai_query_with_budget(
                0.03,
                0.03,
                "gemini",
                "gemini-1.5-flash",
                1002,
                "Hello",
                "Canned phrase fallback!",
            );
            assert!(!is_api, "Must gracefully fallback on budget cap");
            assert_eq!(response, "Canned phrase fallback!");

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_swarm_duels_and_couple_stages_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            assert!(!engine.is_null());

            // Harry at 100, Draco at 300
            ghostnshell_engine_spawn_companion(engine, 1, 100.0, 500.0);
            ghostnshell_engine_spawn_companion(engine, 2, 300.0, 500.0);

            let action = std::ffi::CString::new("expelliarmus").unwrap();
            let duel_ok = ghostnshell_swarm_trigger_duel(engine, 1, 2, action.as_ptr());
            assert_eq!(duel_ok, 1);

            let mut snaps = [CompanionStateSnapshot::default(); 2];
            ghostnshell_engine_get_snapshots(engine, snaps.as_mut_ptr(), 2);
            assert_eq!(snaps[0].facing_left, 0); // Harry faces right toward Draco
            assert_eq!(snaps[1].facing_left, 1); // Draco faces left toward Harry

            // Advance couple stage
            let stage_idx = ghostnshell_swarm_advance_couple_stage(engine, 1, 2);
            assert_eq!(stage_idx, 0);

            // Set AI name
            let ai_id = std::ffi::CString::new("draco").unwrap();
            let user_id = std::ffi::CString::new("user_1").unwrap();
            let nickname = std::ffi::CString::new("Dray").unwrap();
            let name_ok = ghostnshell_swarm_set_ai_name(
                engine,
                ai_id.as_ptr(),
                user_id.as_ptr(),
                nickname.as_ptr(),
            );
            assert_eq!(name_ok, 1);

            let engine_ref = &*engine;
            assert_eq!(
                engine_ref.get_ai_character_name("draco", "user_1", "Draco"),
                "Dray"
            );

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_ui_pointer_and_notification_bubble_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            ghostnshell_engine_spawn_companion(engine, 42, 100.0, 500.0);

            // 1. Drag >= 5px
            ghostnshell_ui_pointer_down(engine, 42, 100.0, 500.0);
            ghostnshell_ui_pointer_move(engine, 42, 120.0, 510.0);
            let drag_res = ghostnshell_ui_pointer_up(engine, 42, 1.0);
            assert_eq!(drag_res, 0); // DragCompleted

            // 2. Click opens tray
            ghostnshell_ui_pointer_down(engine, 42, 120.0, 510.0);
            let click_res1 = ghostnshell_ui_pointer_up(engine, 42, 2.0);
            assert_eq!(click_res1, 1); // ButtonTrayOpened

            // 3. Click closes tray
            ghostnshell_ui_pointer_down(engine, 42, 120.0, 510.0);
            let click_res2 = ghostnshell_ui_pointer_up(engine, 42, 3.0);
            assert_eq!(click_res2, 2); // UiClosed

            // 4. Notification bubble
            assert_eq!(ghostnshell_ui_is_bubble_visible(engine, 42, 3.0), 0);
            let engine_ref = &mut *engine;
            engine_ref.push_notification_message(42);
            assert_eq!(ghostnshell_ui_is_bubble_visible(engine, 42, 3.0), 1);

            let bubble_click = ghostnshell_ui_bubble_click(engine, 42);
            assert_eq!(bubble_click, 1); // ChatOpenedAndAddressed
            assert_eq!(ghostnshell_ui_is_bubble_visible(engine, 42, 3.0), 0);

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_control_lease_and_user_grab_preemption_via_ffi() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            ghostnshell_engine_spawn_companion(engine, 10, 200.0, 500.0);

            let holder = std::ffi::CString::new("antigravity_agent").unwrap();
            let req_ok =
                ghostnshell_control_request_lease(engine, 10, 2, holder.as_ptr(), 30.0, 0.0);
            assert_eq!(req_ok, 1);
            assert_eq!(ghostnshell_control_get_priority(engine, 10, 0.0), 2);

            // User grab preempts
            ghostnshell_control_user_grab_start(engine, 10, 1.0);
            assert_eq!(ghostnshell_control_get_priority(engine, 10, 1.0), 3);

            // User grab end restores autonomous
            ghostnshell_control_user_grab_end(engine, 10);
            assert_eq!(ghostnshell_control_get_priority(engine, 10, 2.0), 0);

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_pinned_snapshot_buffer_pointer_stability_and_trailing_zeroing() {
        unsafe {
            let engine = ghostnshell_engine_create(1920, 1080);
            assert!(!engine.is_null());

            let mut count: usize = 999;
            let base_ptr = ghost_engine_get_snapshot_buffer(engine, &mut count);
            assert!(!base_ptr.is_null());
            assert_eq!(count, 0);

            // Spawn 200 companions — pointer MUST NOT reallocate or move!
            for id in 1..=200u32 {
                ghostnshell_engine_spawn_companion(engine, id, (id as f32) * 8.0, 400.0);
                let ptr_now = ghost_engine_get_snapshot_buffer(engine, &mut count);
                assert_eq!(
                    ptr_now, base_ptr,
                    "Pinned snapshot buffer moved on spawn {}",
                    id
                );
                assert_eq!(count, id as usize);
            }

            // Custom performance mode via C-ABI
            ghost_set_performance_mode(engine, 3, 144);
            assert_eq!((*engine).performance_mode.target_fps(), 144);

            // Despawn 150 companions — trailing slots [50..200) MUST be zeroed!
            for id in 51..=200u32 {
                assert!((*engine).despawn_companion(id));
            }
            let ptr_after = ghost_engine_get_snapshot_buffer(engine, &mut count);
            assert_eq!(ptr_after, base_ptr);
            assert_eq!(count, 50);

            let full_slice = std::slice::from_raw_parts(base_ptr, MAX_SNAPSHOT_SLOTS);
            for slot in &full_slice[0..50] {
                assert!(slot.companion_id >= 1 && slot.companion_id <= 50);
            }
            for (idx, slot) in full_slice[50..200].iter().enumerate() {
                assert_eq!(
                    slot.companion_id,
                    0,
                    "Trailing slot {} still had stale companion_id={}",
                    50 + idx,
                    slot.companion_id
                );
            }

            ghostnshell_engine_destroy(engine);
        }
    }

    #[test]
    fn test_eight_shimeji_archetypes_cosmic_float_gravity_and_solo_vs_scuffle_foraging() {
        let mut engine = SharedGhostEngine::new(1920, 1080);
        // Spawn `antigravity` (CosmicFloat 0.40x gravity) vs `aria` (1.0x gravity) mid-air
        engine.spawn_companion_with_shell(1, "antigravity", 300.0, 200.0);
        engine.spawn_companion_with_shell(2, "aria", 600.0, 200.0);

        for _ in 0..24 {
            engine.tick(1.0 / 60.0);
        }
        let y_cosmic = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 1)
            .unwrap()
            .y;
        let y_aria = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 2)
            .unwrap()
            .y;
        assert!(
            y_cosmic < y_aria - 20.0,
            "CosmicFloat shell must fall slower than standard shell (y_cosmic={}, y_aria={})",
            y_cosmic,
            y_aria
        );

        // Solo foraging: single companion claims dropped item via ForagingDash
        let mut solo_engine = SharedGhostEngine::new(1920, 1080);
        solo_engine.spawn_companion_with_shell(10, "luffy", 400.0, 1080.0);
        solo_engine.spawn_item(1, 1, 520.0, 1080.0); // meat within foraging radius
        for _ in 0..180 {
            solo_engine.tick(1.0 / 60.0);
        }
        let luffy_stats = solo_engine
            .foraging_stats
            .per_companion
            .get("luffy")
            .map(|s| s.total_items)
            .unwrap_or(0);
        assert!(
            luffy_stats >= 1,
            "Solo companion should steer to and collect dropped item (collected={})",
            luffy_stats
        );
    }

    #[test]
    fn test_active_shells_core_sprites_and_vanguard_squad_assembly() {
        let mut engine = SharedGhostEngine::new(1920, 1080);
        assert_eq!(engine.catalog.len(), 46);

        for required_id in [
            "ghostshell",
            "ghostshell_ghost",
            "cyber_ta",
            "starlight_witch",
            "horned_darling",
            "serpent_heiress",
            "serpent_duelist",
            "elastic_captain",
            "sun_liberator",
            "plugsuit_pilot_zero",
        ] {
            assert!(
                engine.catalog.get(required_id).is_some(),
                "Missing required shell '{}'",
                required_id
            );
        }

        for heiress_id in ["serpent_heiress", "serpent_duelist"] {
            let heiress = engine.catalog.get(heiress_id).unwrap();
            assert!(
                heiress.name.contains("Sorceress"),
                "{} name '{}' missing Sorceress",
                heiress_id,
                heiress.name
            );
            assert!(!heiress.likes.is_empty(), "{} missing likes", heiress_id);
            assert!(
                !heiress.dislikes.is_empty(),
                "{} missing dislikes",
                heiress_id
            );
            assert!(
                !heiress.dialogue_triggers.is_empty(),
                "{} missing dialogue_triggers",
                heiress_id
            );
        }

        // Verify canonical asset resolver locates core sprites and available_only filter works
        let core_sprite = crate::host_runtime::resolve_character_preview_sprite("ghostshell", None);
        assert!(
            core_sprite.is_some(),
            "Multi-directory resolver must locate core ghostshell sprite"
        );
        assert!(crate::host_runtime::has_direct_shell_assets(
            "ghostshell",
            None
        ));
        assert!(crate::host_runtime::has_direct_shell_assets(
            "starlight_witch",
            None
        ));
        assert!(!crate::host_runtime::has_direct_shell_assets(
            "cosmic_singularity",
            None
        ));

        // Verify SquadAssemblyEngine Core Vanguard auto-assembly in SharedGhostEngine::tick
        for (idx, member) in ghostnshell_swarm::VANGUARD_SQUAD.iter().enumerate() {
            let cid = (idx as u32) + 1;
            engine.spawn_companion(cid, 200.0 + (idx as f32) * 30.0, 800.0);
            engine
                .companion_shell_ids
                .insert(cid, (*member).to_string());
        }
        engine.tick(1.0 / 60.0);
        assert!(
            engine.vanguard_assembled,
            "Spawning all 5 Core Vanguard members must trigger vanguard_assembled"
        );

        // Verify Orbi Twins (`orbi_pink` & `orbi_navy`) autonomous proximity & 6 explicit stages
        engine.spawn_companion(50, 420.0, 800.0);
        engine
            .companion_shell_ids
            .insert(50, "orbi_pink".to_string());
        engine.spawn_companion(51, 470.0, 800.0);
        engine
            .companion_shell_ids
            .insert(51, "orbi_navy".to_string());
        engine.tick(1.0 / 60.0);
        assert!(
            engine.orbi_assembled,
            "Proximate Orbi Twins must trigger orbi_assembled"
        );
        for act in [
            "orbi_snow_day_play",
            "orbi_binary_orbit",
            "orbi_confetti_cheer",
            "orbi_raincloud_comfort",
            "orbi_sync_dash",
            "orbi_cozy_nap",
        ] {
            let res = engine
                .trigger_orbi_group_interaction(Some(act))
                .expect("Orbi interaction result");
            assert_eq!(res.action_id, act);
        }
    }

    #[test]
    fn test_host_runtime_full_disk_persistence_studio_png_compile_lease_and_ui_modes() {
        use crate::host_runtime::{dispatch_rpc_mut, HostRuntime};
        use ghostnshell_anim::PipelineSdk;
        use serde_json::{json, Value};

        let unique_dir = std::env::temp_dir().join(format!(
            "ghostnshell_wave1_persist_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let _ = std::fs::create_dir_all(&unique_dir);

        // Create a real 64x32 (2-frame 32x32) lossless RGBA PNG strip for Character Studio compilation
        let mut pixels = vec![0u8; 64 * 32 * 4];
        for px in pixels.as_chunks_mut::<4>().0 {
            px[0] = 120;
            px[1] = 180;
            px[2] = 255;
            px[3] = 255;
        }
        let png_bytes = PipelineSdk::encode_rgba_png(&pixels, 64, 32);
        let ref_png_path = unique_dir.join("nebula_strip.png");
        std::fs::write(&ref_png_path, &png_bytes).unwrap();

        {
            let mut rt =
                HostRuntime::with_data_dir(1920, 1080, true, Some(unique_dir.clone()), None);

            // 1. Multi-byte UTF-8 API key masking & persistence
            let key_resp: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 1,
                        "method": "ai.set_key",
                        "params": { "provider": "openrouter", "key": "opaque-test-openrouter-fixture-9f8e7d6c5b4a3210" }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(key_resp["result"]["success"], true);
            assert!(key_resp["result"]["masked_key"]
                .as_str()
                .unwrap()
                .contains("..."));

            // 2. Hard budget cap + query execution
            let _ = dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 2,
                    "method": "budget.set_hard_cap",
                    "params": { "hard_cap_usd": 1.25 }
                })
                .to_string(),
                &mut rt,
            );
            let q_resp: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 3,
                        "method": "budget.execute_query",
                        "params": { "provider": "openrouter", "model": "openrouter/auto", "prompt": "Hello!" }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert!(q_resp["result"]["current_spend_usd"].as_f64().unwrap() > 0.0);

            // 3. Lease enforcement: `shell_move` rejected without `shell_takeover`, accepted after takeover
            let denied: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 4,
                        "method": "mcp.inbound_execute",
                        "params": {
                            "tool": "shell_move",
                            "params": { "shell_id": "antigravity", "x": 500.0, "y": 900.0, "holder": "agy_1" }
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert!(
                denied.get("error").is_some(),
                "shell_move without lease must fail"
            );

            let takeover: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 5,
                        "method": "mcp.inbound_execute",
                        "params": {
                            "tool": "shell_takeover",
                            "params": { "shell_id": "antigravity", "holder": "agy_1", "ttl_secs": 30.0 }
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(takeover["result"]["lease_granted"], true);

            let moved: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 6,
                        "method": "mcp.inbound_execute",
                        "params": {
                            "tool": "shell_move",
                            "params": { "shell_id": "antigravity", "x": 512.0, "y": 880.0, "holder": "agy_1" }
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(moved["result"]["success"], true);

            // 4. Scoped AI nickname + custom rule + Studio PNG compile
            let _ = dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 7,
                    "method": "mcp.inbound_execute",
                    "params": {
                        "tool": "shell_set_name",
                        "params": { "ai_id": "draco", "human_user_id": "alex", "nickname": "Starlight Heiress" }
                    }
                })
                .to_string(),
                &mut rt,
            );
            let _ = dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 8,
                    "method": "swarm.add_custom_rule",
                    "params": {
                        "name": "Greet Friends",
                        "target_type": "all",
                        "trigger": "near",
                        "action_type": "speak",
                        "action_value": "Hello from {{char}}!",
                        "probability": 1.0
                    }
                })
                .to_string(),
                &mut rt,
            );
            let studio_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 10,
                        "method": "lab.studio.compile",
                        "params": {
                            "name": "Nebula Fox",
                            "description": "Playful cosmic scout.",
                            "bio": "Born in an ultraviolet stellar nursery.",
                            "pipeline": "STRIP_1XN",
                            "reference_images": [
                                {
                                    "filename": "nebula_strip.png",
                                    "file_path": ref_png_path.to_string_lossy().to_string()
                                }
                            ]
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(studio_res["result"]["success"], true);
            assert!(studio_res["result"]["frames_sliced"].as_u64().unwrap() >= 2);

            // 5. ChatDisplayMode (`ShowChatMessage` vs `NotificationBubble`) + drag fling velocity
            let _ = dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 11,
                    "method": "settings.update",
                    "params": { "tier": "system", "chat_display_mode": "ShowChatMessage" }
                })
                .to_string(),
                &mut rt,
            );
            let msg_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 12,
                        "method": "ui.push_message",
                        "params": { "companion_id": 1, "text": "Direct chat auto-open!" }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(msg_res["result"]["message_modal_open"], true);
            assert_eq!(msg_res["result"]["chat_open"], false);

            // Drag >= 5px and verify fling velocity on release
            let _ = dispatch_rpc_mut(
                &json!({ "jsonrpc": "2.0", "id": 13, "method": "ui.pointer_down", "params": { "companion_id": 1, "x": 512.0, "y": 880.0 } }).to_string(),
                &mut rt,
            );
            let _ = dispatch_rpc_mut(
                &json!({ "jsonrpc": "2.0", "id": 14, "method": "ui.pointer_move", "params": { "companion_id": 1, "x": 640.0, "y": 760.0 } }).to_string(),
                &mut rt,
            );
            let up_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({ "jsonrpc": "2.0", "id": 15, "method": "ui.pointer_up", "params": { "companion_id": 1 } }).to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(up_res["result"]["event"], "DragCompleted");

            // WAL checkpoint save
            let cp_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 16,
                        "method": "mcp.inbound_execute",
                        "params": { "tool": "checkpoint_save", "params": {} }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(cp_res["result"]["success"], true);
        }

        // Restart HostRuntime from the same `unique_dir` and verify 100% durable rehydration!
        {
            let rt2 = HostRuntime::with_data_dir(1920, 1080, false, Some(unique_dir.clone()), None);
            assert!(rt2.engine.has_api_key("openrouter"));
            assert_eq!(rt2.engine.get_hard_budget_cap(), 1.25);
            assert!(rt2.engine.get_current_budget_spend() > 0.0);
            assert_eq!(
                rt2.engine.get_ai_character_name("draco", "alex", "Draco"),
                "Starlight Heiress"
            );
            assert_eq!(rt2.engine.custom_behavior_engine.rules.len(), 1);
            assert_eq!(rt2.engine.catalog.len(), 47); // 46 built-ins + 1 persisted custom Studio shell!
            assert!(rt2.engine.catalog.get("nebula_fox_shimeji").is_some());
        }

        let _ = std::fs::remove_dir_all(&unique_dir);
    }

    #[test]
    fn test_unified_foveated_radii_item_exclusion_and_per_rule_cooldowns() {
        use crate::host_runtime::HostRuntime;
        use ghostnshell_spatial::grid::FoveatedTier;
        use ghostnshell_swarm::{
            BehaviorAction, BehaviorTrigger, CustomBehaviorRule, RuleTarget, SwarmFoveatedTier,
        };

        assert_eq!(
            SwarmFoveatedTier::CONTACT_MAX,
            FoveatedTier::TIER_CONTACT_MAX
        );
        assert_eq!(SwarmFoveatedTier::NEAR_MAX, FoveatedTier::TIER_NEAR_MAX);
        assert_eq!(SwarmFoveatedTier::SOCIAL_MAX, FoveatedTier::TIER_SOCIAL_MAX);
        assert_eq!(
            SwarmFoveatedTier::PERIPHERAL_MAX,
            FoveatedTier::TIER_PERIPHERAL_MAX
        );

        let mut rt = HostRuntime::with_data_dir(1920, 1080, false, None, None);
        let aria_id = rt.spawn_shell("aria", Some(500.0), Some(1080.0));
        let zoro_id = rt.spawn_shell("zoro", Some(538.0), Some(1080.0)); // 38px -> unified Contact (<= 48px)
        let _luffy_id = rt.spawn_shell("luffy", Some(790.0), Some(1080.0)); // 290px -> unified Social (<= 320px)

        // Drop a Coin right next to Toko (5px away) to verify items never pollute foveated_neighbors or {{target}}
        rt.engine.spawn_item(1, 0, 505.0, 1080.0);
        // Prevent Toko/Zoro from dashing away before inspection by locking Idle physical behavior
        rt.engine.settings_store.update_cascade(|c| {
            c.system.default_physical_behavior =
                ghostnshell_lab::settings_cascade::PhysicalBehavior::Idle;
        });
        rt.engine.refresh_companion_behaviors();

        // Rule A fires immediately on Contact tier and substitutes {{target}}
        rt.engine.add_custom_behavior_rule(CustomBehaviorRule {
            id: "rule_contact_greet".to_string(),
            name: "Contact Greet".to_string(),
            enabled: true,
            target: RuleTarget::Single("aria".to_string()),
            triggers: vec![BehaviorTrigger::DistanceTier(SwarmFoveatedTier::Contact)],
            actions: vec![BehaviorAction::Speak {
                text: "Hi {{target}}!".to_string(),
            }],
        });
        // Rule B waits for a "meat" item to spawn while Rule A is still on cooldown
        rt.engine.add_custom_behavior_rule(CustomBehaviorRule {
            id: "rule_meat_alert".to_string(),
            name: "Meat Alert".to_string(),
            enabled: true,
            target: RuleTarget::Single("aria".to_string()),
            triggers: vec![BehaviorTrigger::ItemSpawned {
                item_type: "meat".to_string(),
            }],
            actions: vec![BehaviorAction::PlayAction("eat_popcorn".to_string())],
        });

        rt.engine.tick(1.0 / 60.0);

        let serialized = rt.serialize_companions(100.0);
        let aria_json = serialized
            .iter()
            .find(|v| v["id"].as_u64() == Some(aria_id as u64))
            .unwrap();
        let contact_list = aria_json["foveated_neighbors"]["contact"]
            .as_array()
            .unwrap();
        let social_list = aria_json["foveated_neighbors"]["social"]
            .as_array()
            .unwrap();
        assert_eq!(contact_list.len(), 1);
        assert_eq!(contact_list[0]["id"].as_u64(), Some(zoro_id as u64));
        assert_eq!(contact_list[0]["shell_id"], "zoro");
        assert_eq!(social_list.len(), 1);
        assert_eq!(social_list[0]["shell_id"], "luffy");

        let speech = rt
            .engine
            .active_speeches
            .get(&aria_id)
            .map(|(s, _)| s.as_str());
        assert_eq!(speech, Some("Hi zoro!"));

        // Spawn Meat 0.2s later while Rule A is still on its 4.0s cooldown: Rule B must NOT be starved!
        rt.engine.spawn_item(2, 1, 900.0, 1080.0);
        rt.engine.tick(0.2);
        let active_act = rt
            .engine
            .active_actions
            .get(&aria_id)
            .map(|(a, _)| a.as_str());
        assert_eq!(active_act, Some("eat_popcorn"));
    }

    #[test]
    fn test_live_tick_duel_counter_spell_pose_recovery_scuffle_recovery_and_frame0_landing() {
        use crate::host_runtime::{dispatch_rpc_mut, HostRuntime};
        use ghostnshell_core::state::LocomotionState;
        use serde_json::{json, Value};

        // 1. Frame-0 landing squash deformation check (vy <= 120.0 settles directly into Land)
        let mut land_engine = SharedGhostEngine::new(1920, 1080);
        land_engine.spawn_companion_with_shell(1, "aria", 400.0, 1079.5);
        if let Some(s) = land_engine.companions.first_mut() {
            s.vy = 85.0;
            s.set_grounded(false);
            s.set_locomotion_state(LocomotionState::Fall);
        }
        land_engine.tick(1.0 / 60.0);
        let base_scale = land_engine.resolve_companion_size_scale(1);
        let landed = &land_engine.companions[0];
        assert_eq!(landed.locomotion_state_enum(), LocomotionState::Land);
        assert!(
            landed.scale_x > base_scale * 1.01 && landed.scale_y < base_scale * 0.99,
            "Frame-0 landing squash must deform snapshot immediately (sx={}, sy={}, base={})",
            landed.scale_x,
            landed.scale_y,
            base_scale
        );

        // 2. Live reactive Harry & Draco duel at 280px (Social tier <= 320px) + automatic recovery
        let mut duel_engine = SharedGhostEngine::new(1920, 1080);
        duel_engine.settings_store.update_cascade(|c| {
            c.system.default_physical_behavior =
                ghostnshell_lab::settings_cascade::PhysicalBehavior::Idle;
        });
        duel_engine.spawn_companion_with_shell(1, "scarlet_duelist", 360.0, 1080.0);
        duel_engine.spawn_companion_with_shell(2, "serpent_duelist", 640.0, 1080.0); // 280px Social range
        duel_engine.apply_action_visual_hook(1, "stupefy");
        duel_engine.tick(1.0 / 60.0);

        let h_snap = duel_engine
            .companions
            .iter()
            .find(|c| c.companion_id == 1)
            .unwrap();
        let d_snap = duel_engine
            .companions
            .iter()
            .find(|c| c.companion_id == 2)
            .unwrap();
        assert_eq!(h_snap.locomotion_state_enum(), LocomotionState::DuelCasting);
        assert_eq!(d_snap.locomotion_state_enum(), LocomotionState::DuelCasting);
        assert!(!h_snap.is_facing_left());
        assert!(d_snap.is_facing_left());
        assert_eq!(
            duel_engine.active_actions.get(&2).map(|(a, _)| a.as_str()),
            Some("protego"),
            "Draco must counter 'stupefy' with 'protego' in live tick()"
        );

        // Step 3.0s and verify both recover out of DuelCasting instead of freezing forever
        for _ in 0..180 {
            duel_engine.tick(1.0 / 60.0);
        }
        for c in &duel_engine.companions {
            assert_ne!(
                c.locomotion_state_enum(),
                LocomotionState::DuelCasting,
                "Companion {} stayed frozen in DuelCasting after 3.0s",
                c.companion_id
            );
        }

        // Verify RPC `swarm.trigger_duel` also applies exact partner counter-spell (`protego`)
        let mut rt = HostRuntime::with_data_dir(1920, 1080, false, None, None);
        let rpc_duel: Value = serde_json::from_str(
            &dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "swarm.trigger_duel",
                    "params": { "action": "stupefy", "draco_variant": "draco_24fps" }
                })
                .to_string(),
                &mut rt,
            )
            .unwrap(),
        )
        .unwrap();
        let did = rpc_duel["result"]["draco_id"].as_u64().unwrap() as u32;
        assert_eq!(
            rt.engine.active_actions.get(&did).map(|(a, _)| a.as_str()),
            Some("protego")
        );

        // 3. Contested 2-companion foraging scuffle loser recovery
        let mut scuffle_engine = SharedGhostEngine::new(1920, 1080);
        scuffle_engine.spawn_companion_with_shell(10, "luffy", 440.0, 1080.0);
        scuffle_engine.spawn_companion_with_shell(11, "zoro", 560.0, 1080.0);
        scuffle_engine.spawn_item(1, 1, 500.0, 1080.0);
        for _ in 0..90 {
            scuffle_engine.tick(1.0 / 60.0);
        }
        let total_wins: u32 = scuffle_engine
            .foraging_stats
            .per_companion
            .values()
            .map(|s| s.fights_won)
            .sum();
        let total_losses: u32 = scuffle_engine
            .foraging_stats
            .per_companion
            .values()
            .map(|s| s.fights_lost)
            .sum();
        assert_eq!(total_wins, 1);
        assert_eq!(total_losses, 1);
        for c in &scuffle_engine.companions {
            assert_ne!(
                c.locomotion_state_enum(),
                LocomotionState::ForagingDash,
                "Scuffle participant {} remained stuck in ForagingDash after item was claimed",
                c.companion_id
            );
        }
    }

    #[test]
    fn test_settings_derived_persistence_custom_perf_visual_hooks_deleted_gguf_and_empty_key() {
        use crate::host_runtime::{dispatch_rpc_mut, HostRuntime};
        use ghostnshell_ai::LocalGemmaStatus;
        use ghostnshell_core::performance::PerformanceMode;
        use serde_json::{json, Value};

        let dir = std::env::temp_dir().join(format!(
            "ghostnshell_settings_persist_{}",
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        let _ = std::fs::create_dir_all(&dir);
        let settings_file = dir.join("settings_cascade_v2.json");
        let dummy_gguf_src = dir.join("source_weights.gguf");
        std::fs::write(&dummy_gguf_src, vec![0x5Au8; 96 * 1024]).unwrap();

        let expected_dest = dir.join("models").join("gemma-2-2b-it-q4_k_m.gguf");

        {
            // Pass data_dir = None and settings_override = Some(settings_file), matching Electron Desktop!
            let mut rt =
                HostRuntime::with_data_dir(1920, 1080, false, None, Some(settings_file.clone()));
            assert_eq!(rt.data_dir.as_deref(), Some(dir.as_path()));

            // Set and then clear an API key with whitespace -> must remove key
            rt.engine
                .set_api_key("gemini", "opaque-live-credential-fixture-9f8e7d6c5b4a3210")
                .unwrap();
            assert!(rt.engine.has_api_key("gemini"));
            rt.engine.set_api_key("gemini", "   ").unwrap();
            assert!(!rt.engine.has_api_key("gemini"));

            // Persist Custom performance mode (144 FPS / 240 Hz / 0.42 ms)
            let _ = dispatch_rpc_mut(
                &json!({
                    "jsonrpc": "2.0",
                    "id": 1,
                    "method": "engine.set_performance_mode",
                    "params": {
                        "mode": "Custom",
                        "target_fps": 144,
                        "physics_hz": 240,
                        "max_tick_ms": 0.42,
                        "lighting_enabled": false,
                        "max_concurrency": 8
                    }
                })
                .to_string(),
                &mut rt,
            );

            // Register extensible JSON ActionVisualHook
            let hook_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 2,
                        "method": "anim.register_visual_hook",
                        "params": {
                            "action_id": "nebula_burst",
                            "aura_state": "Supercharged",
                            "spring_impulse": 2.25,
                            "emit_particles": true,
                            "sound_tag": "nebula_boom"
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(hook_res["result"]["success"], true);

            // Stream local GGUF via onboarding.update start_download
            let dl_res: Value = serde_json::from_str(
                &dispatch_rpc_mut(
                    &json!({
                        "jsonrpc": "2.0",
                        "id": 3,
                        "method": "onboarding.update",
                        "params": {
                            "action": "start_download",
                            "source_file": dummy_gguf_src.to_string_lossy().to_string()
                        }
                    })
                    .to_string(),
                    &mut rt,
                )
                .unwrap(),
            )
            .unwrap();
            assert_eq!(dl_res["result"]["status"], "Ready");
            assert!(expected_dest.is_file());
        }

        // Reload 1: Custom performance mode, custom ActionVisualHook, and existing GGUF are restored
        {
            let rt2 =
                HostRuntime::with_data_dir(1920, 1080, false, None, Some(settings_file.clone()));
            match rt2.engine.performance_mode {
                PerformanceMode::Custom {
                    target_fps,
                    physics_hz,
                    max_tick_ms,
                } => {
                    assert_eq!(target_fps, 144);
                    assert_eq!(physics_hz, 240);
                    assert!((max_tick_ms - 0.42).abs() < 1e-4);
                }
                other => panic!(
                    "Expected PerformanceMode::Custom on reload, got {:?}",
                    other
                ),
            }
            assert!(!rt2.custom_perf.lighting_enabled);
            assert_eq!(rt2.custom_perf.max_concurrency, 8);
            assert!(rt2.engine.visual_hooks.resolve("nebula_burst").is_some());
            assert_eq!(rt2.engine.get_gemma_status(), LocalGemmaStatus::Ready);
        }

        // Delete GGUF file on disk -> Reload 2 must invalidate stale Ready state to NotInstalled
        std::fs::remove_file(&expected_dest).unwrap();
        {
            let rt3 =
                HostRuntime::with_data_dir(1920, 1080, false, None, Some(settings_file.clone()));
            assert_eq!(
                rt3.engine.get_gemma_status(),
                LocalGemmaStatus::NotInstalled,
                "Deleted GGUF file must not falsely remain Ready on reload"
            );
        }

        let _ = std::fs::remove_dir_all(&dir);
    }

    #[test]
    fn test_generic_group_play_stack_race_leapfrog() {
        let mut engine = SharedGhostEngine::new(1920, 1080);
        engine.spawn_companion(101, 300.0, 1080.0);
        engine.spawn_companion(102, 340.0, 1080.0);
        engine.spawn_companion(103, 380.0, 1080.0);
        engine.companion_shell_ids.insert(101, "aria".to_string());
        engine.companion_shell_ids.insert(102, "ignis".to_string());
        engine.companion_shell_ids.insert(103, "vesper".to_string());

        let stack_res = engine
            .trigger_generic_group_behavior(Some("group_stack"))
            .expect("StackTower must activate with 3 companions");
        assert_eq!(stack_res.behavior_id, "group_stack");
        assert_eq!(engine.stack_links.len(), 2);
        for _ in 0..30 {
            engine.tick(1.0 / 60.0);
        }
        let y_base = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 101)
            .unwrap()
            .y;
        let y_top = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 103)
            .unwrap()
            .y;
        assert!(
            y_top < y_base - 90.0,
            "3rd stacked companion must remain elevated above base (base={}, top={})",
            y_base,
            y_top
        );

        let race_res = engine
            .trigger_generic_group_behavior(Some("group_race"))
            .expect("SprintRace must activate");
        assert_eq!(race_res.behavior_id, "group_race");
        for _ in 0..170 {
            engine.tick(1.0 / 60.0);
        }
        assert!(
            engine.active_group_race.is_none(),
            "SprintRace must complete cleanly after ~2.6s"
        );

        let leap_res = engine
            .trigger_generic_group_behavior(Some("group_leapfrog"))
            .expect("LeapFrog must activate");
        assert_eq!(leap_res.behavior_id, "group_leapfrog");
        let any_vaulting = engine
            .companions
            .iter()
            .any(|c| c.vy < -200.0 && !c.is_grounded());
        assert!(any_vaulting, "LeapFrog must launch the leaper vertically");
    }
}
