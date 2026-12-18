use ghostnshell_ai::budget::{AtomicBudgetEngine, PricingTable};
use ghostnshell_ai::local_gemma::{LocalGemmaManager, StreamingDownloader, GEMMA_REQUIRED_BYTES};
use ghostnshell_ai::sha256::Sha256Hasher;

#[test]
fn test_challenge_sha256_large_stream_chunks() {
    let mut expected_hasher = Sha256Hasher::new();
    let chunk = vec![0x5Au8; 64 * 1024]; // 64 KB chunk
    for _ in 0..16 {
        expected_hasher.update(&chunk); // 1 MB total
    }
    let expected_hash = expected_hasher.hexdigest();

    let mut downloader = StreamingDownloader::new(&expected_hash);
    downloader.total_bytes = 16 * 64 * 1024;

    for _ in 0..16 {
        downloader.ingest_chunk(&chunk);
    }

    assert!(downloader.is_finished);
    assert_eq!(downloader.progress_percent(), 100.0);
    assert!(downloader.verify_checksum());
}

#[test]
fn test_challenge_pricing_precision_all_supported_models() {
    let table = PricingTable::new();
    let models = [
        ("gemini-1.5-flash", 0.075, 0.30),
        ("gemini-1.5-pro", 3.50, 10.50),
        ("claude-3-5-sonnet", 3.00, 15.00),
        ("claude-3-haiku", 0.25, 1.25),
        ("gpt-4o", 5.00, 15.00),
        ("gpt-4o-mini", 0.15, 0.60),
        ("openrouter/auto", 1.00, 2.00),
    ];

    for (model, in_rate, out_rate) in models {
        let in_tokens = 1_000_000;
        let out_tokens = 1_000_000;
        let cost = table
            .calculate_cost(model, in_tokens, out_tokens)
            .expect("Model rate present");
        let expected = in_rate + out_rate;
        assert!(
            (cost - expected).abs() < 1e-9,
            "Cost calculation for {} mismatched: {} vs {}",
            model,
            cost,
            expected
        );
    }
}

#[test]
fn test_challenge_onboarding_storage_calculation() {
    let mgr = LocalGemmaManager::new(GEMMA_REQUIRED_BYTES);
    assert!(mgr.has_sufficient_space());

    let mgr_under = LocalGemmaManager::new(GEMMA_REQUIRED_BYTES - 1);
    assert!(!mgr_under.has_sufficient_space());

    let indicator = mgr.format_storage_indicator();
    assert!(indicator.contains("1.50 GB required"));
    assert!(indicator.contains("1.50 GB available"));
}

#[test]
fn test_challenge_atomic_budget_recovery_ledger_export() {
    let engine = AtomicBudgetEngine::new(0.50);
    let res1 = engine
        .reserve_spend(0.10, "gemini", "gemini-1.5-flash", 1000)
        .unwrap();
    let res2 = engine
        .reserve_spend(0.15, "claude", "claude-3-5-sonnet", 1001)
        .unwrap();

    let escrow = engine.export_escrow_entries();
    assert_eq!(escrow.len(), 2);
    assert!(escrow
        .iter()
        .any(|e| e.reservation_id == res1.reservation_id && e.provider == "gemini"));
    assert!(escrow
        .iter()
        .any(|e| e.reservation_id == res2.reservation_id && e.provider == "claude"));

    // Settling reservation removes it from escrow export
    engine.commit_spend(res1.reservation_id, 0.08).unwrap();
    let escrow2 = engine.export_escrow_entries();
    assert_eq!(escrow2.len(), 1);
    assert_eq!(escrow2[0].reservation_id, res2.reservation_id);
}
