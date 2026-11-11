use ghostnshell_ai::budget::AtomicBudgetEngine;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;

/// 1. 100-Thread Concurrent Rapid Spend, Commit, and Refund Contention
#[test]
fn test_adversarial_ai_budget_100_threads_zero_overshoot() {
    let hard_cap = 0.50; // $0.50 tight ceiling
    let engine = Arc::new(AtomicBudgetEngine::new(hard_cap));

    let success_commits = Arc::new(AtomicUsize::new(0));
    let refunds = Arc::new(AtomicUsize::new(0));
    let rejections = Arc::new(AtomicUsize::new(0));

    let mut handles = Vec::new();

    // Spawn 100 concurrent worker threads
    for t in 0..100 {
        let eng = Arc::clone(&engine);
        let sc = Arc::clone(&success_commits);
        let rf = Arc::clone(&refunds);
        let rj = Arc::clone(&rejections);

        handles.push(thread::spawn(move || {
            for i in 0..50 {
                let estimated = 0.015; // $0.015 request
                let actual = 0.010; // $0.010 actual (leaving $0.005 refund)

                match eng.reserve_spend(
                    estimated,
                    "gemini",
                    "gemini-1.5-flash",
                    (t * 100 + i) as u64,
                ) {
                    Ok(res) => {
                        if (t + i) % 2 == 0 {
                            // Commit
                            eng.commit_spend(res.reservation_id, actual).unwrap();
                            sc.fetch_add(1, Ordering::SeqCst);
                        } else {
                            // Cancel / Refund
                            assert!(eng.refund_reservation(res.reservation_id));
                            rf.fetch_add(1, Ordering::SeqCst);
                        }
                    }
                    Err(_) => {
                        rj.fetch_add(1, Ordering::SeqCst);
                    }
                }
            }
        }));
    }

    for h in handles {
        h.join().unwrap();
    }

    let final_spend = engine.current_spend_usd();
    let reserved = engine.total_reserved_usd();
    let fallbacks = engine.fallback_invocations();

    println!(
        "[BUDGET 100-THREAD STRESS] Final spend: ${:.4}, Reserved: ${:.4}, Hard Cap: ${:.2}",
        final_spend, reserved, hard_cap
    );
    println!(
        "Commits: {}, Refunds: {}, Rejections: {}, Fallback counter: {}",
        success_commits.load(Ordering::SeqCst),
        refunds.load(Ordering::SeqCst),
        rejections.load(Ordering::SeqCst),
        fallbacks
    );

    // ZERO OVERSHOOT INVARIANT: final spend must NEVER exceed hard cap
    assert!(
        final_spend <= hard_cap + 1e-9,
        "HARD CAP EXCEEDED! Spend ${} > Cap ${}",
        final_spend,
        hard_cap
    );

    // No active reservations leaked
    assert_eq!(
        reserved, 0.0,
        "Active reservations leaked after all threads finished"
    );
}

/// 2. Micro-Cent Precision and Remainder Refund Zero Drift (50,000 Iterations)
#[test]
fn test_adversarial_ai_micro_cent_drift_50k_cycles() {
    let engine = AtomicBudgetEngine::new(10.00);

    // Reserve 0.000100 (100 micro-dollars), commit 0.000075, refund 0.000025
    for i in 0..50_000 {
        let res = engine
            .reserve_spend(0.000100, "gemini", "gemini-1.5-flash", i as u64)
            .unwrap();
        engine.commit_spend(res.reservation_id, 0.000075).unwrap();
    }

    let expected_spend = 50_000.0 * 0.000075; // exactly 3.750000
    let actual_spend = engine.current_spend_usd();
    let drift = (actual_spend - expected_spend).abs();

    println!(
        "[MICRO-CENT DRIFT] Expected spend: ${:.6}, Actual spend: ${:.6}, Absolute drift: {:.10}",
        expected_spend, actual_spend, drift
    );

    assert!(
        drift < 1e-6,
        "Floating point accumulation drift {:.10} exceeds 1e-6 micro-cent tolerance",
        drift
    );
    assert_eq!(engine.total_reserved_usd(), 0.0);
}

/// 3. Dynamic Hard Cap Reductions Under Active Reservations
#[test]
fn test_adversarial_ai_budget_dynamic_cap_reduction() {
    let engine = AtomicBudgetEngine::new(1.00);

    // Make 5 reservations of $0.10 each ($0.50 reserved)
    let mut res_ids = Vec::new();
    for i in 0..5 {
        let r = engine
            .reserve_spend(0.10, "claude", "claude-3-5-sonnet", i)
            .unwrap();
        res_ids.push(r.reservation_id);
    }
    assert_eq!(engine.total_reserved_usd(), 0.50);

    // Dynamically drop hard cap to $0.30 (below current reserved $0.50)
    engine.set_hard_cap_usd(0.30);
    assert_eq!(engine.hard_cap_usd(), 0.30);

    // Any new reservation must be immediately rejected
    let new_res = engine.reserve_spend(0.01, "gemini", "gemini-1.5-flash", 99);
    assert!(
        new_res.is_err(),
        "New reservation should be rejected when below cap"
    );

    // Existing reservations should still commit safely
    for (i, id) in res_ids.into_iter().enumerate() {
        if i % 2 == 0 {
            assert!(engine.commit_spend(id, 0.05).is_ok());
        } else {
            assert!(engine.refund_reservation(id));
        }
    }

    assert_eq!(engine.total_reserved_usd(), 0.0);
}

/// 4. Double Commit and Unknown ID Rejections
#[test]
fn test_adversarial_ai_budget_double_commit_rejection() {
    let engine = AtomicBudgetEngine::new(1.00);
    let res = engine
        .reserve_spend(0.05, "gpt", "gpt-4o-mini", 10)
        .unwrap();

    // First commit succeeds
    assert!(engine.commit_spend(res.reservation_id, 0.04).is_ok());

    // Second commit of same ID must be rejected with Err
    assert!(engine.commit_spend(res.reservation_id, 0.04).is_err());

    // Refund of already committed ID must return false
    assert!(!engine.refund_reservation(res.reservation_id));

    // Non-existent ID commit must fail
    assert!(engine.commit_spend(999999, 0.01).is_err());
    assert!(!engine.refund_reservation(999999));
}
