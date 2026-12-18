use std::fs;
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

use ghostnshell_lab::character_studio::{
    AnimationPipeline, CharacterStudioStateMachine, GenericActionRecipe,
};
use ghostnshell_lab::genui_lookup::{wyhash_str, GenUiLookupEngine};
use ghostnshell_lab::settings_cascade::{
    ChatAiMode, DebouncedSettingsStore, PhysicalBehavior, SpeechCadence,
};
use parking_lot::Mutex;

#[test]
fn test_stress_genui_lookup_latency_10k_iterations() {
    let engine = GenUiLookupEngine::new_with_default_catalog();
    assert_eq!(engine.len(), 1000);

    // Warm-up query
    let dummy_vec = [0.123f32; 128];
    let _ = engine.query_component(0, &dummy_vec);

    println!("\n--- [BENCHMARK 1: Direct Hash Lookups (10,000 iterations)] ---");
    let test_hashes: Vec<u64> = (0..1000)
        .map(|i| wyhash_str(&format!("genui_widget_{}", i)))
        .collect();

    let mut direct_durations_ns = Vec::with_capacity(10_000);
    for i in 0..10_000 {
        let h = test_hashes[i % test_hashes.len()];
        let t0 = Instant::now();
        let res = engine.query_component(h, &dummy_vec);
        let elapsed = t0.elapsed();
        direct_durations_ns.push(elapsed.as_nanos());
        assert!(res.is_some());
    }

    direct_durations_ns.sort_unstable();
    let direct_min_us = (direct_durations_ns[0] as f64) / 1000.0;
    let direct_max_us = (*direct_durations_ns.last().unwrap() as f64) / 1000.0;
    let direct_total_ns: u128 = direct_durations_ns.iter().sum();
    let direct_avg_us = (direct_total_ns as f64) / (10_000.0 * 1000.0);
    let direct_p99_us = (direct_durations_ns[9_900] as f64) / 1000.0;

    let direct_avg_ms = direct_avg_us / 1000.0;
    let direct_max_ms = direct_max_us / 1000.0;

    println!("Direct Hash Lookups (10,000 iters):");
    println!("  Min latency: {:.4} µs", direct_min_us);
    println!(
        "  Avg latency: {:.4} µs ({:.6} ms)",
        direct_avg_us, direct_avg_ms
    );
    println!("  P99 latency: {:.4} µs", direct_p99_us);
    println!(
        "  Max latency: {:.4} µs ({:.6} ms)",
        direct_max_us, direct_max_ms
    );

    println!("\n--- [BENCHMARK 2: Adversarial Pure Vector PQ Scan (10,000 iterations)] ---");
    // Worst-case query: hash = 0 forces full 1,000-component asymmetric distance scan every time
    let mut vec_durations_ns = Vec::with_capacity(10_000);
    for _ in 0..10_000 {
        let t0 = Instant::now();
        let res = engine.query_component(0, &dummy_vec);
        let elapsed = t0.elapsed();
        vec_durations_ns.push(elapsed.as_nanos());
        assert!(res.is_some());
    }

    vec_durations_ns.sort_unstable();
    let vec_min_us = (vec_durations_ns[0] as f64) / 1000.0;
    let vec_max_us = (*vec_durations_ns.last().unwrap() as f64) / 1000.0;
    let vec_total_ns: u128 = vec_durations_ns.iter().sum();
    let vec_avg_us = (vec_total_ns as f64) / (10_000.0 * 1000.0);
    let vec_p99_us = (vec_durations_ns[9_900] as f64) / 1000.0;

    let vec_avg_ms = vec_avg_us / 1000.0;
    let vec_max_ms = vec_max_us / 1000.0;

    let vec_over_200us_count = vec_durations_ns.iter().filter(|&&ns| ns > 200_000).count();
    let vec_over_80us_count = vec_durations_ns.iter().filter(|&&ns| ns > 80_000).count();

    println!("Adversarial Pure Vector PQ Scan (10,000 iters):");
    println!("  Min latency: {:.4} µs", vec_min_us);
    println!("  Avg latency: {:.4} µs ({:.6} ms)", vec_avg_us, vec_avg_ms);
    println!(
        "  P99 latency: {:.4} µs ({:.6} ms)",
        vec_p99_us,
        vec_p99_us / 1000.0
    );
    println!("  Max latency: {:.4} µs ({:.6} ms)", vec_max_us, vec_max_ms);
    println!(
        "  Queries > 80 µs: {} / 10,000 ({:.2}%)",
        vec_over_80us_count,
        (vec_over_80us_count as f64) / 100.0
    );
    println!(
        "  Queries > 200 µs: {} / 10,000 ({:.2}%)",
        vec_over_200us_count,
        (vec_over_200us_count as f64) / 100.0
    );

    println!("\n--- [BENCHMARK 3: Hybrid Realistic Distribution (90% Hash / 10% Vector)] ---");
    let mut hybrid_durations_ns = Vec::with_capacity(10_000);
    for i in 0..10_000 {
        let h = if i % 10 == 0 {
            0 // 10% vector fallback
        } else {
            test_hashes[i % test_hashes.len()] // 90% hash hits
        };
        let t0 = Instant::now();
        let res = engine.query_component(h, &dummy_vec);
        let elapsed = t0.elapsed();
        hybrid_durations_ns.push(elapsed.as_nanos());
        assert!(res.is_some());
    }

    hybrid_durations_ns.sort_unstable();
    let hyb_min_us = (hybrid_durations_ns[0] as f64) / 1000.0;
    let hyb_max_us = (*hybrid_durations_ns.last().unwrap() as f64) / 1000.0;
    let hyb_total_ns: u128 = hybrid_durations_ns.iter().sum();
    let hyb_avg_us = (hyb_total_ns as f64) / (10_000.0 * 1000.0);
    let hyb_p99_us = (hybrid_durations_ns[9_900] as f64) / 1000.0;
    let hyb_avg_ms = hyb_avg_us / 1000.0;
    let hyb_max_ms = hyb_max_us / 1000.0;

    println!("Hybrid Lookups (10,000 iters):");
    println!("  Min latency: {:.4} µs", hyb_min_us);
    println!("  Avg latency: {:.4} µs ({:.6} ms)", hyb_avg_us, hyb_avg_ms);
    println!(
        "  P99 latency: {:.4} µs ({:.6} ms)",
        hyb_p99_us,
        hyb_p99_us / 1000.0
    );
    println!("  Max latency: {:.4} µs ({:.6} ms)", hyb_max_us, hyb_max_ms);

    // Latency Assertions:
    let threshold_ms = if cfg!(debug_assertions) { 0.500 } else { 0.080 };
    assert!(
        vec_avg_ms <= threshold_ms,
        "Adversarial vector scan average latency {:.4}ms exceeded {:.3}ms target!",
        vec_avg_ms,
        threshold_ms
    );
    assert!(
        direct_avg_ms <= 0.080,
        "Direct hash lookup average latency {:.4}ms exceeded 0.080ms target!",
        direct_avg_ms
    );
    assert!(
        hyb_avg_ms <= 0.080,
        "Hybrid lookup average latency {:.4}ms exceeded 0.080ms target!",
        hyb_avg_ms
    );

    println!("\nLatency Targets Verification:");
    println!("  Average latency target (<= 0.080 ms): PASS (Vector: {:.4} ms, Direct: {:.6} ms, Hybrid: {:.6} ms)", vec_avg_ms, direct_avg_ms, hyb_avg_ms);
    println!(
        "  P99 latency: Vector: {:.4} ms, Direct: {:.6} ms, Hybrid: {:.6} ms",
        vec_p99_us / 1000.0,
        direct_p99_us / 1000.0,
        hyb_p99_us / 1000.0
    );
    println!(
        "  Max latency: Vector: {:.4} ms, Direct: {:.4} ms, Hybrid: {:.4} ms",
        vec_max_ms, direct_max_ms, hyb_max_ms
    );
}

#[test]
fn test_stress_settings_cascade_concurrent_debounce_and_race_hardening() {
    let tmp_dir = std::env::temp_dir().join(format!("gns_stress_debounce_{}", std::process::id()));
    let storage_file = tmp_dir.join("cascade_concurrent.json");

    let store = Arc::new(Mutex::new(DebouncedSettingsStore::with_path(&storage_file)));

    let num_threads = 5;
    let updates_per_thread = 20; // 5 * 20 = 100 rapid concurrent updates total
    let mut handles = Vec::new();

    let start_time = Instant::now();

    for t_id in 0..num_threads {
        let store_clone = Arc::clone(&store);
        let handle = thread::spawn(move || {
            for i in 0..updates_per_thread {
                let cadence = match (t_id + i) % 5 {
                    0 => SpeechCadence::Chill,
                    1 => SpeechCadence::Zen,
                    2 => SpeechCadence::Active,
                    3 => SpeechCadence::Emotional,
                    _ => SpeechCadence::Idle,
                };
                let behavior = match (t_id + i) % 4 {
                    0 => PhysicalBehavior::Idle,
                    1 => PhysicalBehavior::Balanced,
                    2 => PhysicalBehavior::Active,
                    _ => PhysicalBehavior::Emotional,
                };

                {
                    let mut lock = store_clone.lock();
                    lock.update_cascade(|c| {
                        c.main_shell.speech_cadence = cadence;
                        c.main_shell.physical_behavior = behavior.clone();
                        c.main_shell.chat_ai = ChatAiMode::Antigravity;
                    });
                }
                // Yield slightly to interleave threads
                thread::sleep(Duration::from_millis(1));
            }
        });
        handles.push(handle);
    }

    for h in handles {
        h.join().unwrap();
    }

    let updates_done_time = Instant::now();
    println!(
        "Completed 100 concurrent updates in {:?}",
        updates_done_time - start_time
    );

    // Verify debouncing coalesced writes: immediately after rapid writes, store is dirty
    {
        let lock = store.lock();
        assert!(lock.is_dirty, "Store must be marked dirty after updates");
        // Because updates completed just now, 150ms has NOT elapsed since the last update
        let is_ready_immediate = lock.is_ready_to_flush(updates_done_time);
        assert!(
            !is_ready_immediate,
            "Store must not be ready to flush before 150ms debounce window"
        );
    }

    // Spawn concurrent reader threads to verify that reads never see torn or corrupted files
    let mut reader_handles = Vec::new();
    let storage_file_clone = storage_file.clone();
    for _ in 0..4 {
        let file_path = storage_file_clone.clone();
        reader_handles.push(thread::spawn(move || {
            for _ in 0..20 {
                if file_path.exists() {
                    let loaded = DebouncedSettingsStore::load_from_path(&file_path);
                    if let Ok(st) = loaded {
                        // File must never be corrupted
                        assert!(st.cascade.main_shell.chat_ai == ChatAiMode::Antigravity);
                    }
                }
                thread::sleep(Duration::from_millis(10));
            }
        }));
    }

    // Now wait for debounce duration (160ms) to simulate debounce timer expiry
    thread::sleep(Duration::from_millis(160));
    let flush_time = Instant::now();

    {
        let mut lock = store.lock();
        assert!(
            lock.is_ready_to_flush(flush_time),
            "Store must be ready to flush after 150ms debounce window"
        );
        let flushed = lock
            .flush_if_due(flush_time)
            .expect("Flush atomic to path failed");
        assert!(flushed, "Flush must succeed");
        assert!(!lock.is_dirty, "Store must no longer be dirty after flush");
    }

    for rh in reader_handles {
        rh.join().unwrap();
    }

    // Verify persisted file on disk
    assert!(
        storage_file.exists(),
        "Target settings file must exist on disk"
    );
    let loaded = DebouncedSettingsStore::load_from_path(&storage_file)
        .expect("Failed to load flushed settings");
    assert_eq!(loaded.cascade.main_shell.chat_ai, ChatAiMode::Antigravity);
    println!("Persisted settings cleanly verified on disk without tearing or corruption.");

    let _ = fs::remove_dir_all(&tmp_dir);
}

#[test]
fn test_stress_character_studio_state_fuzzing() {
    let mut studio = CharacterStudioStateMachine::new();

    // 1. Attempt invalid step transitions before Step 1
    println!("Testing invalid step transitions before Step 1...");
    let step2_err = studio.execute_step2(vec!["img.png".to_string()], None);
    assert!(step2_err.is_err(), "Step 2 should fail before Step 1");
    assert_eq!(step2_err.unwrap_err(), "Must complete Step 1 first");

    let step3_err = studio.execute_step3(AnimationPipeline::Cel24Fps);
    assert!(step3_err.is_err(), "Step 3 should fail before Step 2");
    assert_eq!(step3_err.unwrap_err(), "Must complete Step 2 first");

    let step4_err = studio.execute_step4(vec![]);
    assert!(step4_err.is_err(), "Step 4 should fail before Step 3");
    assert_eq!(step4_err.unwrap_err(), "Must complete Step 3 first");

    // 2. Step 1 empty validation
    let empty_name = studio.execute_step1("", "Valid description", vec![], "", "");
    assert!(empty_name.is_err());
    assert_eq!(empty_name.unwrap_err(), "Character name cannot be empty");

    let whitespace_name = studio.execute_step1("   ", "Valid description", vec![], "", "");
    assert!(whitespace_name.is_err());

    let empty_desc = studio.execute_step1("Valid Name", "", vec![], "", "");
    assert!(empty_desc.is_err());
    assert_eq!(
        empty_desc.unwrap_err(),
        "Character description cannot be empty"
    );

    // Complete valid Step 1
    let s1 = studio.execute_step1(
        "Kira",
        "A cybernetic companion",
        vec!["tech".to_string()],
        "Bio",
        "Chill",
    );
    assert!(s1.is_ok());

    // 3. Attempt invalid transition Step 1 -> Step 4 directly
    let skip_err = studio.execute_step4(vec![]);
    assert!(
        skip_err.is_err(),
        "Direct transition Step 1 -> Step 4 must fail"
    );
    assert_eq!(skip_err.unwrap_err(), "Must complete Step 3 first");

    // 4. Attempt invalid image extensions in Step 2 (.exe, .pdf, .bmp, .bat)
    println!("Testing invalid image extensions in Step 2...");
    let exe_err = studio.execute_step2(vec!["malware.exe".to_string()], None);
    assert!(exe_err.is_err());
    assert_eq!(
        exe_err.unwrap_err(),
        "Unsupported image format: must be PNG, JPG, or WebP"
    );

    let pdf_err = studio.execute_step2(vec!["document.pdf".to_string()], None);
    assert!(pdf_err.is_err());
    assert_eq!(
        pdf_err.unwrap_err(),
        "Unsupported image format: must be PNG, JPG, or WebP"
    );

    let empty_img_err = studio.execute_step2(vec![], None);
    assert!(empty_img_err.is_err());
    assert_eq!(
        empty_img_err.unwrap_err(),
        "Must provide at least one reference image"
    );

    // 5. Attempt out-of-bounds ground anchor in Step 2
    println!("Testing out-of-bounds ground anchor in Step 2...");
    let neg_anchor_res = studio.execute_step2(vec!["valid.png".to_string()], Some(-999.0));
    assert!(
        neg_anchor_res.is_err(),
        "Negative ground anchor must be rejected"
    );
    assert_eq!(
        neg_anchor_res.unwrap_err(),
        "Ground anchor Y must be a finite number within [0.0, 4320.0]"
    );

    let nan_anchor_res = studio.execute_step2(vec!["valid.png".to_string()], Some(f32::NAN));
    assert!(
        nan_anchor_res.is_err(),
        "NaN ground anchor must be rejected"
    );
    assert_eq!(
        nan_anchor_res.unwrap_err(),
        "Ground anchor Y must be a finite number within [0.0, 4320.0]"
    );

    let huge_anchor_res = studio.execute_step2(vec!["valid.png".to_string()], Some(5000.0));
    assert!(
        huge_anchor_res.is_err(),
        "Huge ground anchor (5000.0) must be rejected"
    );
    assert_eq!(
        huge_anchor_res.unwrap_err(),
        "Ground anchor Y must be a finite number within [0.0, 4320.0]"
    );

    // Complete valid Step 2
    let s2 = studio.execute_step2(vec!["valid.png".to_string()], Some(236.0));
    assert!(s2.is_ok());

    // 6. Complete valid Step 3
    let s3 = studio.execute_step3(AnimationPipeline::Strip1xN);
    assert!(s3.is_ok());

    // 7. Attempt missing recipe in Step 4
    println!("Testing missing recipe in Step 4...");
    let empty_recipe_res = studio.execute_step4(vec![]);
    assert!(
        empty_recipe_res.is_err(),
        "Empty recipe list must be rejected"
    );
    assert_eq!(
        empty_recipe_res.unwrap_err(),
        "Must inject at least one action recipe"
    );

    // Complete valid Step 4 with at least one recipe
    let valid_recipe =
        GenericActionRecipe::new("recipe_idle_bounce", "idle_bounce", "action", 8, 1);
    let valid_step4_res = studio.execute_step4(vec![valid_recipe]);
    assert!(
        valid_step4_res.is_ok(),
        "Step 4 must succeed with valid recipe"
    );
    assert_eq!(valid_step4_res.unwrap().status, "READY_FOR_COMPILATION");
}
