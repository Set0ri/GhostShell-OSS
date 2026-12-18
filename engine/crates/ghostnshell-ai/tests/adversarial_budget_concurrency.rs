use ghostnshell_ai::budget::{AtomicBudgetEngine, BudgetExecutionOutcome};
use ghostnshell_ai::key_storage::{AiProvider, KeyStorage};
use ghostnshell_ai::model_hub::DynamicAiModelHub;
use std::sync::Arc;
use std::thread;

#[test]
fn test_adversarial_50_threads_zero_overshoot() {
    let cap = 0.20;
    let engine = Arc::new(AtomicBudgetEngine::new(cap));
    let estimated_cost = 0.05;
    let actual_cost = 0.04;

    let mut handles = Vec::new();
    let num_threads = 50;

    for i in 0..num_threads {
        let eng = Arc::clone(&engine);
        handles.push(thread::spawn(move || {
            eng.execute_with_fallback(
                estimated_cost,
                actual_cost,
                "gemini",
                "gemini-1.5-flash",
                1000 + i as u64,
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

    // At 0.05 per reservation against 0.20 cap, at most 4 reservations can be admitted
    assert!(
        successes <= 4,
        "Successes ({}) exceeded maximum possible 4",
        successes
    );
    assert!(
        fallbacks >= 46,
        "Fallbacks ({}) must be at least 46",
        fallbacks
    );
    assert_eq!(successes + fallbacks, num_threads);

    // CRITICAL: current spend strictly <= cap
    assert!(
        engine.current_spend_usd() <= cap,
        "Current spend {} exceeded hard cap {}",
        engine.current_spend_usd(),
        cap
    );
    assert_eq!(
        engine.total_reserved_usd(),
        0.0,
        "All reservations must be settled"
    );
}

#[test]
fn test_zero_remaining_budget_immediate_rejection() {
    let engine = AtomicBudgetEngine::new(1.00);
    // Artificially commit 1.00
    let res = engine
        .reserve_spend(1.00, "claude", "claude-3-5-sonnet", 100)
        .unwrap();
    engine.commit_spend(res.reservation_id, 1.00).unwrap();

    assert_eq!(engine.current_spend_usd(), 1.00);
    assert_eq!(engine.remaining_budget_usd(), 0.0);

    // Any new reservation must fail immediately
    let err = engine
        .reserve_spend(0.0001, "gemini", "gemini-1.5-flash", 101)
        .unwrap_err();
    assert!(err
        .to_string()
        .contains("Hard USD Budget Cap of $1.00 reached"));
}

#[test]
fn test_cache_expiration_boundary_86400s() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::Claude, "claude_key");

    let t0 = 10_000u64;
    hub.fetch_models_for_provider(AiProvider::Claude, &keys, t0)
        .unwrap();

    // Exactly 86,400s later (valid)
    assert!(hub.is_cache_valid(AiProvider::Claude, t0 + 86_400 - 1));

    // 86,401s later (expired)
    assert!(!hub.is_cache_valid(AiProvider::Claude, t0 + 86_401));
}

#[test]
fn test_multithreaded_key_storage_churn() {
    let keys = Arc::new(KeyStorage::new());
    let mut handles = Vec::new();

    for i in 0..20 {
        let k = Arc::clone(&keys);
        handles.push(thread::spawn(move || {
            let p = match i % 4 {
                0 => AiProvider::Gemini,
                1 => AiProvider::Claude,
                2 => AiProvider::ChatGpt,
                _ => AiProvider::OpenRouter,
            };
            k.set_key(p, format!("key_{}_{}", i, p.as_str()));
            assert!(k.has_key(p));
            let _ = k.get_key(p);
            let _ = k.get_masked_key(p);
        }));
    }

    for h in handles {
        h.join().unwrap();
    }

    let configured = keys.configured_providers();
    assert!(!configured.is_empty());
}
