#![allow(clippy::match_single_binding)]

use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::Duration;

use ghostnshell_ai::budget::{
    AtomicBudgetEngine, BudgetExceededError, BudgetExecutionOutcome, PricingTable,
};
use ghostnshell_ai::local_gemma::{LocalGemmaManager, LocalGemmaStatus};

// =========================================================================
// CHALLENGE 1: Concurrency Stress - 50 Threads Near Hard Budget Ceiling
// =========================================================================

#[test]
fn test_challenge_1a_50_threads_near_ceiling_zero_overshoot() {
    // Hard cap $1.00, primed to $0.98. Only $0.02 headroom remains.
    let cap = 1.00;
    let engine = Arc::new(AtomicBudgetEngine::new(cap));

    // Prime to 0.98
    let prime_res = engine
        .reserve_spend(0.98, "claude", "claude-3-5-sonnet", 1)
        .unwrap();
    engine.commit_spend(prime_res.reservation_id, 0.98).unwrap();
    assert_eq!(engine.current_spend_usd(), 0.98);
    assert!((engine.remaining_budget_usd() - 0.02).abs() < 1e-9);

    // 50 threads all attempt simultaneous reservation of $C_max = 0.015
    // Since 0.98 + 0.015 = 0.995 <= 1.00, but 0.98 + 2 * 0.015 = 1.01 > 1.00,
    // EXACTLY 1 thread can be admitted. 49 threads MUST fail!
    let num_threads = 50;
    let estimated_cost = 0.015;
    let actual_cost = 0.014;

    let barrier = Arc::new(std::sync::Barrier::new(num_threads));
    let mut handles = Vec::new();

    for i in 0..num_threads {
        let eng = Arc::clone(&engine);
        let bar = Arc::clone(&barrier);
        handles.push(thread::spawn(move || {
            bar.wait(); // Synchronize all 50 threads to trigger simultaneous race condition
            eng.execute_with_fallback(
                estimated_cost,
                actual_cost,
                "gemini",
                "gemini-1.5-flash",
                100 + i as u64,
            )
        }));
    }

    let mut successes = 0;
    let mut fallbacks = 0;

    for h in handles {
        match h.join().unwrap() {
            BudgetExecutionOutcome::ApiSuccess => successes += 1,
            BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase => fallbacks += 1,
        }
    }

    assert_eq!(
        successes, 1,
        "Exactly 1 thread should succeed with 0.015 reservation in 0.02 headroom"
    );
    assert_eq!(
        fallbacks, 49,
        "49 threads must be rejected and trigger fallback"
    );
    assert_eq!(engine.fallback_invocations(), 49);

    // CRITICAL: Total committed spend must never exceed hard cap under any race condition
    let final_spend = engine.current_spend_usd();
    assert!(
        final_spend <= cap,
        "HARD BUDGET CAP OVERSHOOT! Final spend {:.6} exceeded cap {:.2}",
        final_spend,
        cap
    );
    assert_eq!(
        engine.total_reserved_usd(),
        0.0,
        "All reservations must be settled"
    );
    assert!((final_spend - (0.98 + 0.014)).abs() < 1e-9);
}

#[test]
fn test_challenge_1b_exact_boundary_zero_headroom() {
    let cap = 0.50;
    let engine = Arc::new(AtomicBudgetEngine::new(cap));

    // Exhaust entire budget exactly
    let res = engine.reserve_spend(0.50, "gpt-4o", "gpt-4o", 1).unwrap();
    engine.commit_spend(res.reservation_id, 0.50).unwrap();
    assert_eq!(engine.remaining_budget_usd(), 0.0);

    // 50 threads attempt even a tiny 1-microdollar reservation ($0.000001)
    let num_threads = 50;
    let barrier = Arc::new(std::sync::Barrier::new(num_threads));
    let mut handles = Vec::new();

    for i in 0..num_threads {
        let eng = Arc::clone(&engine);
        let bar = Arc::clone(&barrier);
        handles.push(thread::spawn(move || {
            bar.wait();
            eng.reserve_spend(0.000001, "gemini", "gemini-1.5-flash", 200 + i as u64)
        }));
    }

    for h in handles {
        let res = h.join().unwrap();
        assert!(
            res.is_err(),
            "Must be rejected when remaining budget is 0.0"
        );
        match res.unwrap_err() {
            BudgetExceededError {
                hard_cap_usd,
                current_spend_usd,
                ..
            } => {
                assert_eq!(hard_cap_usd, 0.50);
                assert_eq!(current_spend_usd, 0.50);
            }
        }
    }

    assert_eq!(engine.current_spend_usd(), 0.50);
    assert_eq!(engine.fallback_invocations(), 50);
}

#[test]
fn test_challenge_1c_massive_multithreaded_mixed_race_zero_overshoot() {
    let cap = 0.25;
    let engine = Arc::new(AtomicBudgetEngine::new(cap));
    let num_threads = 50;
    let iterations_per_thread = 20;

    let barrier = Arc::new(std::sync::Barrier::new(num_threads));
    let mut handles = Vec::new();
    let total_admitted = Arc::new(AtomicUsize::new(0));

    for thread_idx in 0..num_threads {
        let eng = Arc::clone(&engine);
        let bar = Arc::clone(&barrier);
        let admitted = Arc::clone(&total_admitted);

        handles.push(thread::spawn(move || {
            bar.wait();
            for iter in 0..iterations_per_thread {
                let estimated = 0.005 + ((thread_idx * 7 + iter * 13) % 25) as f64 * 0.001; // $0.005 to $0.029
                let actual = estimated * 0.8; // actual is 80% of estimated

                match eng.reserve_spend(estimated, "gemini", "gemini-1.5-flash", (thread_idx * 1000 + iter) as u64) {
                    Ok(res) => {
                        admitted.fetch_add(1, Ordering::SeqCst);
                        // Brief contention delay
                        thread::sleep(Duration::from_micros(10));

                        // Invariant check during active reservation: spend + total_reserved <= cap
                        let current_spend = eng.current_spend_usd();
                        let total_reserved = eng.total_reserved_usd();
                        assert!(
                            current_spend + total_reserved <= cap + 1e-9,
                            "INVARIANT VIOLATION DURING RACE: Spend ({}) + Reserved ({}) > Cap ({})",
                            current_spend,
                            total_reserved,
                            cap
                        );

                        // 80% commit, 20% refund
                        if iter % 5 == 0 {
                            assert!(eng.refund_reservation(res.reservation_id));
                        } else {
                            eng.commit_spend(res.reservation_id, actual).unwrap();
                        }
                    }
                    Err(_) => {
                        // Correctly rejected
                    }
                }
            }
        }));
    }

    for h in handles {
        h.join().unwrap();
    }

    // After all threads finish, active reservations must be 0 and spend <= cap
    assert_eq!(engine.total_reserved_usd(), 0.0);
    let final_spend = engine.current_spend_usd();
    assert!(
        final_spend <= cap,
        "RACE CONDITION OVERSHOOT: Final spend {:.6} exceeded cap {:.2}",
        final_spend,
        cap
    );
    println!(
        "Challenge 1C passed: {} reservations admitted, final spend: ${:.6} <= ${:.2}",
        total_admitted.load(Ordering::SeqCst),
        final_spend,
        cap
    );
}

// =========================================================================
// CHALLENGE 2: Remainder Refund Precision - 10,000 Reservation/Commit Cycles
// =========================================================================

#[test]
fn test_challenge_2a_remainder_refund_precision_10000_cycles() {
    let cap = 500.00;
    let engine = AtomicBudgetEngine::new(cap);
    let cycles = 10_000;
    let c_max = 0.04;
    let c_actual = 0.025;
    let _expected_refund_per_cycle = c_max - c_actual; // 0.015

    for i in 0..cycles {
        let res = engine
            .reserve_spend(c_max, "gemini", "gemini-1.5-flash", i as u64)
            .expect("Reservation must succeed under ample budget");
        assert_eq!(res.reserved_usd, c_max);

        // Active reservation holds C_max
        assert_eq!(engine.total_reserved_usd(), c_max);

        // Commit actual spend: releases C_max, adds C_actual, refunds remainder
        engine.commit_spend(res.reservation_id, c_actual).unwrap();
        assert_eq!(engine.total_reserved_usd(), 0.0);
    }

    // Expected committed spend: 10,000 * 0.025 = $250.00
    let expected_total_spend = cycles as f64 * c_actual;
    let actual_spend = engine.current_spend_usd();
    let drift = (actual_spend - expected_total_spend).abs();

    println!("Challenge 2A: 10,000 cycles drift: {:.12} USD", drift);
    assert!(
        drift < 1e-8,
        "Precision drift too high across 10,000 cycles: drift = {:.12}",
        drift
    );

    // Remaining budget must be exactly cap - actual_spend
    let remaining = engine.remaining_budget_usd();
    let expected_remaining = cap - expected_total_spend;
    assert!((remaining - expected_remaining).abs() < 1e-8);
    assert_eq!(engine.fallback_invocations(), 0);
}

#[test]
fn test_challenge_2b_token_pricing_micro_cent_refund_10000_cycles() {
    let pricing = PricingTable::new();
    let engine = AtomicBudgetEngine::new(100.00);

    // Realistic token count: 1420 input tokens, 350 output tokens on gemini-1.5-flash
    // Rate: $0.075 / 1M input, $0.30 / 1M output
    let actual_cost = pricing
        .calculate_cost("gemini-1.5-flash", 1420, 350)
        .unwrap();
    let c_max = 0.001; // $0.001 reserved ceiling
    let cycles = 10_000;

    let mut oracle_spend = 0.0;
    for i in 0..cycles {
        let res = engine
            .reserve_spend(c_max, "gemini", "gemini-1.5-flash", i as u64)
            .unwrap();
        engine
            .commit_spend(res.reservation_id, actual_cost)
            .unwrap();
        oracle_spend += actual_cost;
    }

    let engine_spend = engine.current_spend_usd();
    let drift = (engine_spend - oracle_spend).abs();
    println!(
        "Challenge 2B: Token micro-cent drift over 10,000 cycles: {:.12} USD",
        drift
    );

    assert!(
        drift < 1e-8,
        "Micro-cent precision drift must be < 1e-8 USD"
    );
    assert_eq!(engine.total_reserved_usd(), 0.0);
}

#[test]
fn test_challenge_2c_10000_complete_refunds_zero_drift() {
    let cap = 1.00;
    let engine = AtomicBudgetEngine::new(cap);
    let cycles = 10_000;

    for i in 0..cycles {
        let res = engine
            .reserve_spend(0.75, "claude", "claude-3-5-sonnet", i as u64)
            .unwrap();
        assert_eq!(engine.total_reserved_usd(), 0.75);

        // Cancel / full refund
        assert!(engine.refund_reservation(res.reservation_id));
        assert_eq!(engine.total_reserved_usd(), 0.0);
    }

    assert_eq!(
        engine.current_spend_usd(),
        0.0,
        "Spend must be exactly 0 after full refunds"
    );
    assert_eq!(engine.total_reserved_usd(), 0.0);
    assert_eq!(engine.remaining_budget_usd(), cap);
    assert_eq!(
        engine.export_escrow_entries().len(),
        0,
        "No leaked escrow entries"
    );
}

#[test]
fn test_challenge_2d_tight_ceiling_churn_no_leak_10000_cycles() {
    // Cap is only $0.10. Each cycle reserves 90% of remaining headroom and commits $0.000005.
    // If any reservation leaked or remainder wasn't fully refunded, subsequent cycles would rapidly exhaust headroom.
    let cap = 0.10;
    let engine = AtomicBudgetEngine::new(cap);
    let cycles = 10_000;

    for i in 0..cycles {
        let remaining = engine.remaining_budget_usd();
        let c_max = (remaining * 0.90).max(0.00001);
        let res = engine
            .reserve_spend(c_max, "gemini", "gemini-1.5-flash", i as u64)
            .unwrap_or_else(|e| panic!("Cycle {} failed reservation unexpectedly: {}", i, e));
        engine.commit_spend(res.reservation_id, 0.000005).unwrap();
    }

    // 10,000 * 0.000005 = 0.05
    assert!((engine.current_spend_usd() - 0.05).abs() < 1e-8);
    assert_eq!(engine.total_reserved_usd(), 0.0);
    assert!((engine.remaining_budget_usd() - 0.05).abs() < 1e-8);
}

// =========================================================================
// CHALLENGE 3: Fallback Triggering - Automatic Local Gemma / Canned Responses
// =========================================================================

#[test]
fn test_challenge_3a_fallback_outcome_and_invocations_count() {
    let engine = AtomicBudgetEngine::new(0.02);

    // First request: uses $0.015 of $0.02
    let out1 = engine.execute_with_fallback(0.015, 0.015, "gemini", "gemini-1.5-flash", 1);
    assert_eq!(out1, BudgetExecutionOutcome::ApiSuccess);
    assert_eq!(engine.fallback_invocations(), 0);

    // Second request: $0.01 exceeds remaining $0.005 -> triggers fallback without panic
    let out2 = engine.execute_with_fallback(0.01, 0.01, "gemini", "gemini-1.5-flash", 2);
    assert_eq!(out2, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);
    assert_eq!(engine.fallback_invocations(), 1);

    // Third request: $0.001 exceeds remaining -> triggers fallback
    let out3 = engine.execute_with_fallback(0.01, 0.01, "claude", "claude-3-5-sonnet", 3);
    assert_eq!(out3, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);
    assert_eq!(engine.fallback_invocations(), 2);

    // Spend remains strictly capped at 0.015
    assert_eq!(engine.current_spend_usd(), 0.015);
}

#[test]
fn test_challenge_3b_local_gemma_fallback_hierarchy() {
    let gemma = LocalGemmaManager::default();
    let prompt = "Explain quantum entanglement in 10 words";
    let canned_harry = "I solemnly swear that I am up to no good.";

    // 1. When Gemma status is NotInstalled -> returns canned phrase
    assert_eq!(gemma.get_status(), LocalGemmaStatus::NotInstalled);
    let res1 = gemma.execute_local_inference_or_fallback(prompt, canned_harry);
    assert_eq!(res1, canned_harry);

    // 2. When download starts -> status is Downloading, returns canned phrase
    gemma.start_download("expected_hash_value");
    match gemma.get_status() {
        LocalGemmaStatus::Downloading {
            downloaded_bytes,
            total_bytes,
            percent,
        } => {
            assert_eq!(downloaded_bytes, 0);
            assert_eq!(total_bytes, ghostnshell_ai::GEMMA_REQUIRED_BYTES);
            assert_eq!(percent, 0.0);
        }
        other => panic!("Expected Downloading state, got {:?}", other),
    }
    let res2 = gemma.execute_local_inference_or_fallback(prompt, canned_harry);
    assert_eq!(res2, canned_harry);

    // 3. StreamingDownloader unit verification
    use ghostnshell_ai::sha256::sha256_hex;
    let payload = b"TestGemmaQuantizedWeightsPayload";
    let valid_hash = sha256_hex(payload);
    let mut dl = ghostnshell_ai::StreamingDownloader::new(&valid_hash);
    dl.total_bytes = payload.len() as u64;
    dl.ingest_chunk(&payload[..10]);
    assert!(!dl.is_finished);
    dl.ingest_chunk(&payload[10..]);
    assert!(dl.is_finished);
    assert!(dl.verify_checksum());
}

#[test]
fn test_challenge_3c_adversarial_inputs_during_exhausted_budget() {
    let engine = AtomicBudgetEngine::new(0.00); // 0 budget: immediate exhaustion
    let gemma = LocalGemmaManager::default();

    // 1. Extreme 100k character prompt
    let huge_prompt = "A".repeat(100_000);
    let outcome = engine.execute_with_fallback(0.01, 0.01, "gemini", "gemini-1.5-flash", 1);
    assert_eq!(outcome, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);
    let resp = gemma.execute_local_inference_or_fallback(&huge_prompt, "Default fallback");
    assert_eq!(resp, "Default fallback");

    // 2. Empty prompt and empty fallback phrase
    let outcome2 = engine.execute_with_fallback(0.01, 0.01, "gemini", "gemini-1.5-flash", 2);
    assert_eq!(outcome2, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);
    let resp2 = gemma.execute_local_inference_or_fallback("", "");
    assert_eq!(resp2, "");

    // 3. Special unicode, emoji, control chars, null bytes
    let special_prompt = "🧙‍♂️✨\u{0000}\n\r\tDraco & Harry / Malfoy";
    let special_fallback = "🔮 Expelliarmus! \u{0001}";
    let resp3 = gemma.execute_local_inference_or_fallback(special_prompt, special_fallback);
    assert_eq!(resp3, special_fallback);
}

#[test]
fn test_challenge_3d_concurrent_fallback_flood_2500_requests() {
    let engine = Arc::new(AtomicBudgetEngine::new(0.00)); // Cap $0.00
    let gemma = Arc::new(LocalGemmaManager::default());
    let num_threads = 50;
    let requests_per_thread = 50; // 2,500 total requests

    let barrier = Arc::new(std::sync::Barrier::new(num_threads));
    let mut handles = Vec::new();

    for t in 0..num_threads {
        let eng = Arc::clone(&engine);
        let gem = Arc::clone(&gemma);
        let bar = Arc::clone(&barrier);

        handles.push(thread::spawn(move || {
            bar.wait();
            for i in 0..requests_per_thread {
                let outcome = eng.execute_with_fallback(
                    0.01,
                    0.01,
                    "gemini",
                    "gemini-1.5-flash",
                    (t * 100 + i) as u64,
                );
                assert_eq!(outcome, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);

                let phrase = format!("Canned phrase {}", t);
                let text = gem.execute_local_inference_or_fallback("User question", &phrase);
                assert_eq!(text, phrase);
            }
        }));
    }

    for h in handles {
        h.join().unwrap();
    }

    assert_eq!(
        engine.fallback_invocations(),
        (num_threads * requests_per_thread) as u64
    );
    assert_eq!(engine.current_spend_usd(), 0.0);
    assert_eq!(engine.total_reserved_usd(), 0.0);
}
