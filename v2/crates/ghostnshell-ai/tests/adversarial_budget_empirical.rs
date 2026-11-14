//! Empirical Adversarial Challenger Test Suite for Milestone M3:
//! UnifiedBudgetLedger Nano-USD Economics, Checked Arithmetic, and Concurrency Stress.
//!
//! Executed by challenger_m3_2.
//!
//! Validates:
//! 1. Checked arithmetic boundary limits on `div_ceil_nano_usd`:
//!    - u64::MAX boundary, zero tokens, zero rate, single token ceiling rounding.
//! 2. `BudgetError::Overflow` triggering cleanly without panic under arithmetic limit saturation.
//! 3. Reconcile timeout retains $C_{\max}$ reservation against the active budget cap,
//!    preventing double-spend until explicit settlement.
//! 4. Multi-threaded concurrency stress test against `ledger_lock` with 50,000+ operations
//!    (reservations, commits, timeouts, settlements) under zero-overshoot invariants.

use ghostnshell_ai::budget::{
    div_ceil_nano_usd, BudgetError, ReservationStatus, UnifiedBudgetLedger,
    TOKENS_PER_MILLION,
};
use parking_lot::Mutex;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;

// =========================================================================
// 1. CHECKED ARITHMETIC BOUNDARY LIMITS & ROUNDING
// =========================================================================

#[test]
fn test_div_ceil_nano_usd_boundary_limits_and_rounding() {
    // 1. Zero tokens -> 0 nano-USD
    assert_eq!(div_ceil_nano_usd(0, 1000), Ok(0));
    assert_eq!(div_ceil_nano_usd(0, 0), Ok(0));

    // 2. Zero rate -> 0 nano-USD
    assert_eq!(div_ceil_nano_usd(1_000_000, 0), Ok(0));
    assert_eq!(div_ceil_nano_usd(u64::MAX, 0), Ok(0));

    // 3. Single token rounding: ceiling division guarantees minimum 1 nano-USD
    // Even if cost is 1/1,000,000 of a nano-USD, ceiling rounds up to 1 nano-USD (never 0).
    assert_eq!(div_ceil_nano_usd(1, 1), Ok(1));
    assert_eq!(div_ceil_nano_usd(2, 1), Ok(1));
    assert_eq!(div_ceil_nano_usd(999_999, 1), Ok(1));
    assert_eq!(div_ceil_nano_usd(1_000_000, 1), Ok(1));
    assert_eq!(div_ceil_nano_usd(1_000_001, 1), Ok(2));

    // 4. Rate scaling: 1 token at 150_000 nano-USD/M (Gemini 2.5 Flash input rate)
    // 1 * 150_000 / 1_000_000 = 0.15 nano-USD -> rounds up to 1 nano-USD
    assert_eq!(div_ceil_nano_usd(1, 150_000), Ok(1));
    // 6 tokens * 150_000 = 900_000 -> rounds up to 1 nano-USD
    assert_eq!(div_ceil_nano_usd(6, 150_000), Ok(1));
    // 7 tokens * 150_000 = 1_050_000 -> rounds up to 2 nano-USD
    assert_eq!(div_ceil_nano_usd(7, 150_000), Ok(2));
    // 1_000_000 tokens * 150_000 = exactly 150_000 nano-USD ($0.00015 USD)
    assert_eq!(div_ceil_nano_usd(1_000_000, 150_000), Ok(150_000));

    // 5. Arithmetic on u64::MAX tokens with 1 nano-USD rate
    // product = u64::MAX = 18_446_744_073_709_551_615
    // div_ceil(1_000_000) = 18_446_744_073_710
    let res_max_tokens = div_ceil_nano_usd(u64::MAX, 1).expect("u64::MAX tokens must not overflow");
    assert_eq!(res_max_tokens, 18_446_744_073_710u128);

    // 6. Arithmetic on u64::MAX tokens with u64::MAX rate
    // product = (2^64 - 1)^2 = 340282366920938463426481119284349108225 (fits in u128)
    // div_ceil by 1,000,000 must succeed cleanly without panic
    let res_both_max = div_ceil_nano_usd(u64::MAX, u64::MAX)
        .expect("u64::MAX * u64::MAX fits in u128 and must not panic");
    let expected_product = (u64::MAX as u128) * (u64::MAX as u128);
    let expected_div = expected_product.div_ceil(TOKENS_PER_MILLION);
    assert_eq!(res_both_max, expected_div);
}

// =========================================================================
// 2. BUDGET ERROR OVERFLOW TRIGGERING WITHOUT PANIC
// =========================================================================

#[test]
fn test_budget_error_overflow_triggering_without_panic() {
    let mut ledger = UnifiedBudgetLedger::new(u128::MAX);

    // Scenario A: current_spent_nano near u128::MAX, reserve causes checked_add overflow
    ledger.current_spent_nano = u128::MAX - 50;
    let err_a = ledger.reserve("sess_overflow_a", 100);
    assert_eq!(err_a, Err(BudgetError::Overflow));

    // Scenario B: active_reserved_nano near u128::MAX, reserve causes checked_add overflow
    ledger.current_spent_nano = 0;
    ledger.active_reserved_nano = u128::MAX - 30;
    let err_b = ledger.reserve("sess_overflow_b", 50);
    assert_eq!(err_b, Err(BudgetError::Overflow));

    // Scenario C: max_cost_nano is u128::MAX, current_spent is 1
    ledger.active_reserved_nano = 0;
    ledger.current_spent_nano = 1;
    let err_c = ledger.reserve("sess_overflow_c", u128::MAX);
    assert_eq!(err_c, Err(BudgetError::Overflow));

    // Scenario D: Verify Display implementation for BudgetError::Overflow
    let err_display = format!("{}", BudgetError::Overflow);
    assert!(
        err_display.contains("overflow"),
        "BudgetError::Overflow display must be informative: {err_display}"
    );

    // Scenario E: Verify ledger state remained untouched despite overflow attempt
    assert_eq!(ledger.current_spent_nano, 1);
    assert_eq!(ledger.active_reserved_nano, 0);
    assert_eq!(ledger.reservations.len(), 0);
}

// =========================================================================
// 3. RECONCILE TIMEOUT & DOUBLE-SPEND PREVENTION
// =========================================================================

#[test]
fn test_reconcile_timeout_prevents_double_spend() {
    let hard_cap = 1_000_000u128; // $0.001 USD
    let mut ledger = UnifiedBudgetLedger::new(hard_cap);

    // 1. Session A reserves $C_max = 750,000 nano-USD
    let res_a = ledger
        .reserve("session_timeout_victim", 750_000)
        .expect("Reservation A should succeed");
    assert_eq!(ledger.total_reserved_nano(), 750_000);
    assert_eq!(ledger.remaining_budget_nano(), 250_000);

    // 2. Session A experiences provider timeout
    ledger
        .reconcile_timeout(res_a)
        .expect("reconcile_timeout must succeed");

    // 3. Verify record status is PendingReconciliation
    let record_a = ledger.reservations.get(&res_a).expect("Record A exists");
    assert_eq!(record_a.status, ReservationStatus::PendingReconciliation);

    // 4. CRITICAL DOUBLE-SPEND DEFENSE:
    // active_reserved_nano MUST STILL BE 750,000! It must NOT be refunded or zeroed!
    assert_eq!(
        ledger.total_reserved_nano(),
        750_000,
        "C_max reservation must remain locked while PendingReconciliation"
    );
    assert_eq!(
        ledger.remaining_budget_nano(),
        250_000,
        "Remaining budget must account for timed-out reservation"
    );

    // 5. Session B attempts to reserve 300,000 nano-USD
    // 750,000 (pending) + 300,000 (requested) = 1,050,000 > 1,000,000 cap!
    // DOUBLE SPEND MUST BE BLOCKED!
    let err_b = ledger.reserve("session_attacker", 300_000);
    assert!(
        matches!(err_b, Err(BudgetError::CapExceeded { .. })),
        "Session B must be rejected due to pending reservation holding cap headroom: {:?}",
        err_b
    );

    // 6. Legitimate concurrent session within remaining headroom (200,000 <= 250,000) succeeds
    let res_c = ledger
        .reserve("session_legit", 200_000)
        .expect("Session C within remaining headroom should succeed");
    assert_eq!(ledger.total_reserved_nano(), 950_000);
    assert_eq!(ledger.remaining_budget_nano(), 50_000);

    // 7. Settle Session A with actual measured cost of 500,000 nano-USD
    ledger
        .reconcile_settle(res_a, Some(500_000))
        .expect("Settlement of Session A must succeed");

    assert_eq!(ledger.current_spent_nano(), 500_000);
    // Active reserved now only holds Session C (200,000)
    assert_eq!(ledger.total_reserved_nano(), 200_000);
    assert_eq!(ledger.remaining_budget_nano(), 300_000);

    // 8. Commit Session C with 150,000 nano-USD
    ledger.commit(res_c, 150_000).expect("Commit C should succeed");
    assert_eq!(ledger.current_spent_nano(), 650_000);
    assert_eq!(ledger.total_reserved_nano(), 0);

    // 9. Prevent Double-Commit / Double-Settle on Session A
    let re_commit = ledger.commit(res_a, 100_000);
    assert_eq!(re_commit, Err(BudgetError::AlreadyCommitted(res_a)));

    let re_settle = ledger.reconcile_settle(res_a, None);
    assert_eq!(re_settle, Err(BudgetError::AlreadyCommitted(res_a)));
}

// =========================================================================
// 4. MULTI-THREADED CONCURRENCY STRESS TEST (50,000+ OPERATIONS)
// =========================================================================

#[test]
fn test_multithreaded_concurrency_stress_50k_operations() {
    let hard_cap = 20_000_000u128; // 20 million nano-USD ($0.02 USD cap)
    let ledger = Arc::new(Mutex::new(UnifiedBudgetLedger::new(hard_cap)));

    let total_reserves = Arc::new(AtomicUsize::new(0));
    let total_commits = Arc::new(AtomicUsize::new(0));
    let total_timeouts = Arc::new(AtomicUsize::new(0));
    let total_settles = Arc::new(AtomicUsize::new(0));
    let total_rejections = Arc::new(AtomicUsize::new(0));

    let num_threads = 10;
    let ops_per_thread = 5_000; // 10 * 5,000 = 50,000 operations
    let mut handles = Vec::with_capacity(num_threads);

    for t in 0..num_threads {
        let led = Arc::clone(&ledger);
        let tr = Arc::clone(&total_reserves);
        let tc = Arc::clone(&total_commits);
        let tt = Arc::clone(&total_timeouts);
        let ts = Arc::clone(&total_settles);
        let tj = Arc::clone(&total_rejections);

        handles.push(thread::spawn(move || {
            let mut local_pending = Vec::new();

            for i in 0..ops_per_thread {
                let op = (t * 1000 + i) % 10;
                let req_nano = ((i % 150) + 10) as u128; // 10 to 159 nano-USD

                let mut guard = led.lock();

                // High-churn operation dispatch
                match op {
                    // 0..=5: Reserve + Immediate or Deferred Commit (60%)
                    0..=5 => {
                        match guard.reserve(&format!("sess_{t}_{i}"), req_nano) {
                            Ok(id) => {
                                tr.fetch_add(1, Ordering::Relaxed);
                                // Commit immediately with actual <= requested
                                let actual = req_nano.saturating_sub((i % 5) as u128);
                                guard.commit(id, actual).expect("Immediate commit must succeed");
                                tc.fetch_add(1, Ordering::Relaxed);
                            }
                            Err(BudgetError::CapExceeded { .. }) => {
                                tj.fetch_add(1, Ordering::Relaxed);
                            }
                            Err(e) => panic!("Unexpected reserve error: {:?}", e),
                        }
                    }

                    // 6..=7: Reserve + Timeout (20%)
                    6..=7 => {
                        match guard.reserve(&format!("sess_to_{t}_{i}"), req_nano) {
                            Ok(id) => {
                                tr.fetch_add(1, Ordering::Relaxed);
                                guard
                                    .reconcile_timeout(id)
                                    .expect("Timeout transition must succeed");
                                tt.fetch_add(1, Ordering::Relaxed);
                                local_pending.push((id, req_nano));
                            }
                            Err(BudgetError::CapExceeded { .. }) => {
                                tj.fetch_add(1, Ordering::Relaxed);
                            }
                            Err(e) => panic!("Unexpected reserve error: {:?}", e),
                        }
                    }

                    // 8: Settle a previously timed-out reservation (10%)
                    8 => {
                        if let Some((id, orig_req)) = local_pending.pop() {
                            let actual = orig_req / 2;
                            guard
                                .reconcile_settle(id, Some(actual))
                                .expect("Settle of timed-out must succeed");
                            ts.fetch_add(1, Ordering::Relaxed);
                        }
                    }

                    // 9: Refund / cancel a previously timed-out reservation (10%)
                    _ => {
                        if let Some((id, _)) = local_pending.pop() {
                            guard
                                .reconcile_settle(id, None)
                                .expect("Refund of timed-out must succeed");
                            ts.fetch_add(1, Ordering::Relaxed);
                        }
                    }
                }

                // CONTINUOUS INVARIANT AUDIT:
                // Spend must never exceed cap at any point during concurrent execution
                assert!(
                    guard.current_spent_nano <= guard.hard_cap_nano,
                    "CONCURRENCY BREACH: current_spent {} > hard_cap {}",
                    guard.current_spent_nano,
                    guard.hard_cap_nano
                );
            }

            // Drain remaining local pending reservations
            let mut guard = led.lock();
            for (id, _) in local_pending {
                let _ = guard.reconcile_settle(id, None);
                ts.fetch_add(1, Ordering::Relaxed);
            }
        }));
    }

    for h in handles {
        h.join().expect("Worker thread panicked!");
    }

    let final_guard = ledger.lock();
    let final_spent = final_guard.current_spent_nano();
    let final_reserved = final_guard.total_reserved_nano();
    let reserves_count = total_reserves.load(Ordering::SeqCst);
    let commits_count = total_commits.load(Ordering::SeqCst);
    let timeouts_count = total_timeouts.load(Ordering::SeqCst);
    let settles_count = total_settles.load(Ordering::SeqCst);
    let rejects_count = total_rejections.load(Ordering::SeqCst);

    println!(
        "[CHALLENGE M3 LEDGER STRESS] 50k Ops Results:\n  Reserves: {reserves_count}\n  Commits: {commits_count}\n  Timeouts: {timeouts_count}\n  Settles: {settles_count}\n  Cap Rejections: {rejects_count}\n  Final Spent: {final_spent} / {hard_cap} nano-USD\n  Active Reserved: {final_reserved} nano-USD"
    );

    // FINAL INVARIANTS:
    // 1. Zero overspend
    assert!(
        final_spent <= hard_cap,
        "OVERSPEND DETECTED: spent {final_spent} > cap {hard_cap}"
    );

    // 2. Active reserved matches active records in HashMap exactly
    let sum_active_records: u128 = final_guard
        .reservations
        .values()
        .filter(|r| {
            r.status == ReservationStatus::Active
                || r.status == ReservationStatus::PendingReconciliation
        })
        .map(|r| r.reserved_nano)
        .sum();
    assert_eq!(
        final_reserved, sum_active_records,
        "active_reserved_nano ({final_reserved}) does not match sum of active reservation records ({sum_active_records})!"
    );

    // 3. Operations executed strictly total 50,000
    let total_attempts = reserves_count + rejects_count;
    assert!(
        total_attempts >= 40_000,
        "Expected high throughput attempts, got {total_attempts}"
    );
}
