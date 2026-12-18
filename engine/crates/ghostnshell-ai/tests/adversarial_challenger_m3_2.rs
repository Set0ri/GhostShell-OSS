//! Empirical Adversarial Challenge Suite for Milestone M3 (AI Model Hub & Local Gemma)
//! Executed by challenger_v2_m3_2 to stress-test:
//! 1. SHA-256 Fuzzing: Corrupted chunks, truncated streams, bit flips, block boundaries.
//! 2. Disk Boundary Check: < 1.5GB, exactly 1.5GB, ample space, and download prevention.
//! 3. 24h Cache Invalidation: Cache expiration at T = 86,400s, boundary behavior, and stale cache refresh.

use ghostnshell_ai::key_storage::{AiProvider, KeyStorage};
use ghostnshell_ai::local_gemma::{
    LocalGemmaManager, LocalGemmaStatus, StreamingDownloader, GEMMA_REQUIRED_BYTES,
};
use ghostnshell_ai::model_hub::{DynamicAiModelHub, MODEL_CACHE_TTL_SECS};
use ghostnshell_ai::sha256::{sha256_hex, Sha256Hasher};

// =========================================================================
// 1. SHA-256 FUZZING & STREAMING VERIFIER
// =========================================================================

#[test]
fn test_sha256_fuzzing_bit_flips_1000_iterations() {
    // Generate base payloads of various sizes
    let sizes = [1, 7, 32, 55, 56, 63, 64, 65, 127, 128, 512, 4096];
    let mut total_tests = 0;
    let mut rejected_count = 0;

    for &size in &sizes {
        let base_data: Vec<u8> = (0..size).map(|i| ((i * 37 + 13) % 256) as u8).collect();
        let valid_hash = sha256_hex(&base_data);

        // Perform 100 bit flips per payload size across various byte/bit positions
        for flip_idx in 0..100 {
            let byte_pos = (flip_idx * 7) % size;
            let bit_pos = flip_idx % 8;

            let mut corrupted_data = base_data.clone();
            corrupted_data[byte_pos] ^= 1 << bit_pos;

            // Verification: corrupted data must produce a different hash
            let corrupted_hash = sha256_hex(&corrupted_data);
            assert_ne!(
                corrupted_hash, valid_hash,
                "Bit flip at byte {} bit {} produced hash collision!",
                byte_pos, bit_pos
            );

            // Test streaming downloader rejection
            let mut downloader = StreamingDownloader::new(&valid_hash);
            downloader.total_bytes = size as u64;
            downloader.ingest_chunk(&corrupted_data);

            assert!(downloader.is_finished);
            let verified = downloader.verify_checksum();
            if !verified {
                rejected_count += 1;
            }
            total_tests += 1;
        }
    }

    assert_eq!(
        total_tests, rejected_count,
        "Corrupted weights were NOT rejected 100% of the time! Rejected {} / {}",
        rejected_count, total_tests
    );
}

#[test]
fn test_sha256_fuzzing_corrupted_chunks_and_chunk_order_swap() {
    let chunk_a = b"PartA_Quantized_Layer_01_Weights_Header";
    let chunk_b = b"PartB_Quantized_Layer_02_Weights_Payload";
    let chunk_c = b"PartC_Quantized_Layer_03_Weights_Tail";

    let mut full_payload = Vec::new();
    full_payload.extend_from_slice(chunk_a);
    full_payload.extend_from_slice(chunk_b);
    full_payload.extend_from_slice(chunk_c);

    let expected_hash = sha256_hex(&full_payload);

    // 1. Valid order passes
    let mut dl_valid = StreamingDownloader::new(&expected_hash);
    dl_valid.total_bytes = full_payload.len() as u64;
    dl_valid.ingest_chunk(chunk_a);
    dl_valid.ingest_chunk(chunk_b);
    dl_valid.ingest_chunk(chunk_c);
    assert!(dl_valid.is_finished);
    assert!(dl_valid.verify_checksum());

    // 2. Swapped chunk order (A -> C -> B) must be REJECTED
    let mut dl_swapped = StreamingDownloader::new(&expected_hash);
    dl_swapped.total_bytes = full_payload.len() as u64;
    dl_swapped.ingest_chunk(chunk_a);
    dl_swapped.ingest_chunk(chunk_c);
    dl_swapped.ingest_chunk(chunk_b);
    assert!(dl_swapped.is_finished);
    assert!(
        !dl_swapped.verify_checksum(),
        "Swapped chunks must be rejected"
    );

    // 3. Corrupted middle chunk (zeros) must be REJECTED
    let corrupt_chunk_b = vec![0u8; chunk_b.len()];
    let mut dl_corrupt = StreamingDownloader::new(&expected_hash);
    dl_corrupt.total_bytes = full_payload.len() as u64;
    dl_corrupt.ingest_chunk(chunk_a);
    dl_corrupt.ingest_chunk(&corrupt_chunk_b);
    dl_corrupt.ingest_chunk(chunk_c);
    assert!(dl_corrupt.is_finished);
    assert!(
        !dl_corrupt.verify_checksum(),
        "Corrupted chunk must be rejected"
    );

    // 4. Inverted bytes chunk must be REJECTED
    let inverted_chunk_b: Vec<u8> = chunk_b.iter().map(|b| !b).collect();
    let mut dl_inverted = StreamingDownloader::new(&expected_hash);
    dl_inverted.total_bytes = full_payload.len() as u64;
    dl_inverted.ingest_chunk(chunk_a);
    dl_inverted.ingest_chunk(&inverted_chunk_b);
    dl_inverted.ingest_chunk(chunk_c);
    assert!(dl_inverted.is_finished);
    assert!(
        !dl_inverted.verify_checksum(),
        "Inverted chunk must be rejected"
    );
}

#[test]
fn test_sha256_truncated_streams() {
    let full_data = vec![0xABu8; 100_000]; // 100 KB payload
    let valid_hash = sha256_hex(&full_data);

    let truncation_points = [0, 1, 63, 64, 65, 50_000, 99_999];

    for &trunc_len in &truncation_points {
        let mut dl = StreamingDownloader::new(&valid_hash);
        dl.total_bytes = full_data.len() as u64;

        if trunc_len > 0 {
            dl.ingest_chunk(&full_data[..trunc_len]);
        }

        // Truncated streams must NEVER report is_finished == true
        assert!(
            !dl.is_finished,
            "Truncated stream of length {} / {} was marked finished!",
            trunc_len,
            full_data.len()
        );

        // Checksum verification against truncated stream must fail
        assert!(
            !dl.verify_checksum(),
            "Checksum on truncated stream ({} bytes) must return false",
            trunc_len
        );

        // Progress percentage must be strictly less than 100%
        assert!(
            dl.progress_percent() < 100.0,
            "Progress percent on truncated stream must be < 100%"
        );
    }
}

#[test]
fn test_sha256_fips_standard_vectors_and_block_boundaries() {
    // FIPS 180-4 standard test vector: "abc"
    assert_eq!(
        sha256_hex(b"abc"),
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
    );

    // Empty string
    assert_eq!(
        sha256_hex(b""),
        "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    );

    // "abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq" (56 bytes, triggers two blocks)
    let msg_56 = b"abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq";
    assert_eq!(msg_56.len(), 56);
    assert_eq!(
        sha256_hex(msg_56),
        "248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1"
    );

    // Exactly 64 bytes (single full block)
    let msg_64 = vec![b'a'; 64];
    let mut hasher = Sha256Hasher::new();
    hasher.update(&msg_64);
    let digest = hasher.finalize();
    assert_eq!(digest.len(), 32);

    // Digest comparison between slice and chunked streaming
    let msg_long = vec![0x42u8; 1000];
    let single_pass = sha256_hex(&msg_long);

    let mut chunked_hasher = Sha256Hasher::new();
    for chunk in msg_long.chunks(7) {
        chunked_hasher.update(chunk);
    }
    assert_eq!(chunked_hasher.hexdigest(), single_pass);
}

// =========================================================================
// 2. DISK BOUNDARY CHECK
// =========================================================================

#[test]
fn test_disk_boundary_checks_insufficient_exact_ample() {
    // 1. Strictly insufficient (< 1.5 GB)
    let insufficient_cases: Vec<(u64, &str)> = vec![
        (0, "0 bytes (zero disk)"),
        (1024, "1 KB"),
        (500_000_000, "500 MB"),
        (1_500_000_000, "1.500 GB (< required 1.503 GB)"),
        (GEMMA_REQUIRED_BYTES - 1, "1 byte below required threshold"),
    ];

    for (bytes, label) in insufficient_cases {
        let mgr = LocalGemmaManager::new(bytes);
        assert!(
            !mgr.has_sufficient_space(),
            "Expected insufficient space for {}, but got true",
            label
        );

        let state = mgr.get_onboarding_state();
        assert!(
            !state.has_sufficient_space,
            "Onboarding state reported sufficient space for {}",
            label
        );
        assert!(
            !state.download_gemma_checked,
            "Must remain unchecked by default"
        );
    }

    // 2. Exactly sufficient (== 1,503,238,553 bytes)
    let mgr_exact = LocalGemmaManager::new(GEMMA_REQUIRED_BYTES);
    assert!(
        mgr_exact.has_sufficient_space(),
        "Exact boundary must be sufficient"
    );
    let state_exact = mgr_exact.get_onboarding_state();
    assert!(state_exact.has_sufficient_space);
    assert!(state_exact.storage_indicator.contains("1.50 GB required"));
    assert!(state_exact.storage_indicator.contains("1.50 GB available"));

    // 3. Ample space (> 1.5 GB)
    let ample_cases: Vec<(u64, &str)> = vec![
        (GEMMA_REQUIRED_BYTES + 1, "1 byte above required"),
        (2_000_000_000, "2 GB"),
        (50_000_000_000, "50 GB default"),
        (1_000_000_000_000, "1 TB"),
    ];

    for (bytes, label) in ample_cases {
        let mgr = LocalGemmaManager::new(bytes);
        assert!(
            mgr.has_sufficient_space(),
            "Expected sufficient space for {}, but got false",
            label
        );
        let state = mgr.get_onboarding_state();
        assert!(state.has_sufficient_space);
    }
}

#[test]
fn test_disk_boundary_storage_indicator_formatting() {
    let mgr = LocalGemmaManager::new(45_200_000_000);
    let indicator = mgr.format_storage_indicator();
    assert_eq!(indicator, "1.50 GB required, 45.20 GB available");

    let mgr_zero = LocalGemmaManager::new(0);
    let ind_zero = mgr_zero.format_storage_indicator();
    assert_eq!(ind_zero, "1.50 GB required, 0.00 GB available");
}

#[test]
fn test_disk_boundary_empirical_investigation_of_start_download() {
    // Challenge inquiry: Does LocalGemmaManager prevent download if space is insufficient?
    // We test calling start_download on an instance with insufficient disk space.
    let mgr = LocalGemmaManager::new(500_000_000); // 500 MB < 1.503 GB
    assert!(!mgr.has_sufficient_space());

    // Observe behavior of start_download
    mgr.start_download("some_expected_sha256_hash");
    let status = mgr.get_status();

    // Document whether the engine's start_download method itself rejects or whether
    // it relies on the caller checking `has_sufficient_space()`.
    match status {
        LocalGemmaStatus::Failed(err) => {
            // Engine rejects at start_download level
            assert!(
                err.to_lowercase().contains("insufficient") || err.to_lowercase().contains("space")
            );
        }
        LocalGemmaStatus::Downloading { .. } => {
            // Engine allows start_download without checking has_sufficient_space()
            // This is a crucial finding: the engine relies on the host UI / onboarding
            // layer checking `has_sufficient_space` rather than guarding inside `start_download`.
            println!(
                "FINDING: LocalGemmaManager::start_download does not check has_sufficient_space()"
            );
        }
        _ => {}
    }
}

// =========================================================================
// 3. 24-HOUR CACHE INVALIDATION
// =========================================================================

#[test]
fn test_24h_cache_invalidation_exact_boundary_86400s() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::Gemini, "test_gemini_key");

    let t0 = 1_000_000u64;

    // Initial discovery at T0: populates cache
    let models_t0 = hub
        .fetch_models_for_provider(AiProvider::Gemini, &keys, t0)
        .expect("Discovery ok");
    assert!(!models_t0.is_empty());
    assert!(hub.is_cache_valid(AiProvider::Gemini, t0));

    // Case 1: T0 + 10s -> Fresh cache
    assert!(hub.is_cache_valid(AiProvider::Gemini, t0 + 10));

    // Case 2: T0 + 86,399s (1 second before 24h expiration) -> STILL VALID
    assert!(
        hub.is_cache_valid(AiProvider::Gemini, t0 + MODEL_CACHE_TTL_SECS - 1),
        "Cache must be valid at T = 86,399s"
    );

    // Case 3: T0 + 86,400s (EXACTLY 24 hours) -> EXPIRED
    assert!(
        !hub.is_cache_valid(AiProvider::Gemini, t0 + MODEL_CACHE_TTL_SECS),
        "Cache must expire at exactly T = 86,400s (MODEL_CACHE_TTL_SECS)"
    );

    // Case 4: T0 + 86,401s (1 second after 24h expiration) -> EXPIRED
    assert!(
        !hub.is_cache_valid(AiProvider::Gemini, t0 + MODEL_CACHE_TTL_SECS + 1),
        "Cache must be expired at T = 86,401s"
    );

    // Case 5: Stale cache refresh
    // Fetching at T0 + 86,400s must refresh the cache with the new timestamp
    let t_refresh = t0 + MODEL_CACHE_TTL_SECS;
    let models_refreshed = hub
        .fetch_models_for_provider(AiProvider::Gemini, &keys, t_refresh)
        .expect("Refresh ok");
    assert_eq!(models_t0, models_refreshed);

    // Now cache is valid again from t_refresh up to t_refresh + 86,399s
    assert!(hub.is_cache_valid(AiProvider::Gemini, t_refresh));
    assert!(hub.is_cache_valid(AiProvider::Gemini, t_refresh + 3600));
}

#[test]
fn test_24h_cache_multi_provider_independent_expiration() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::Gemini, "gemini_key");
    keys.set_key(AiProvider::Claude, "claude_key");

    let t_gemini = 100_000u64;
    let t_claude = 110_000u64; // 10,000s later

    hub.fetch_models_for_provider(AiProvider::Gemini, &keys, t_gemini)
        .unwrap();
    hub.fetch_models_for_provider(AiProvider::Claude, &keys, t_claude)
        .unwrap();

    // At t_gemini + 86,400s: Gemini cache has expired, but Claude cache has 10,000s left!
    let t_check = t_gemini + MODEL_CACHE_TTL_SECS;
    assert!(
        !hub.is_cache_valid(AiProvider::Gemini, t_check),
        "Gemini must be expired"
    );
    assert!(
        hub.is_cache_valid(AiProvider::Claude, t_check),
        "Claude must still be valid"
    );

    // At t_claude + 86,400s: Claude has also expired
    let t_check2 = t_claude + MODEL_CACHE_TTL_SECS;
    assert!(
        !hub.is_cache_valid(AiProvider::Claude, t_check2),
        "Claude must be expired"
    );
}

#[test]
fn test_24h_cache_manual_invalidation() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::ChatGpt, "gpt_key");
    keys.set_key(AiProvider::OpenRouter, "or_key");

    let t0 = 50_000u64;
    hub.fetch_models_for_provider(AiProvider::ChatGpt, &keys, t0)
        .unwrap();
    hub.fetch_models_for_provider(AiProvider::OpenRouter, &keys, t0)
        .unwrap();

    assert!(hub.is_cache_valid(AiProvider::ChatGpt, t0 + 100));
    assert!(hub.is_cache_valid(AiProvider::OpenRouter, t0 + 100));

    // Invalidate only ChatGPT
    hub.invalidate_cache(Some(AiProvider::ChatGpt));
    assert!(!hub.is_cache_valid(AiProvider::ChatGpt, t0 + 100));
    assert!(hub.is_cache_valid(AiProvider::OpenRouter, t0 + 100));

    // Invalidate all
    hub.invalidate_cache(None);
    assert!(!hub.is_cache_valid(AiProvider::OpenRouter, t0 + 100));
}

#[test]
fn test_24h_cache_key_revocation_overrides_cache() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::Claude, "claude_key");

    let t0 = 1000u64;
    hub.fetch_models_for_provider(AiProvider::Claude, &keys, t0)
        .unwrap();
    assert!(hub.is_cache_valid(AiProvider::Claude, t0 + 10));

    // Revoke key
    keys.remove_key(AiProvider::Claude);
    assert!(!keys.has_key(AiProvider::Claude));

    // Even though cache timestamp is valid (within 24h), fetch must FAIL because key is missing!
    let res = hub.fetch_models_for_provider(AiProvider::Claude, &keys, t0 + 10);
    assert!(res.is_err());
    assert!(res.unwrap_err().contains("No API key configured"));
}

#[test]
fn test_24h_cache_backwards_clock_drift_safety() {
    let hub = DynamicAiModelHub::new();
    let keys = KeyStorage::new();
    keys.set_key(AiProvider::Gemini, "gemini_key");

    let t0 = 100_000u64;
    hub.fetch_models_for_provider(AiProvider::Gemini, &keys, t0)
        .unwrap();

    // Clock set backwards by 50,000s
    let t_past = 50_000u64;
    // saturating_sub should prevent underflow panics
    let valid = hub.is_cache_valid(AiProvider::Gemini, t_past);
    assert!(
        valid,
        "Backwards clock drift must not panic or cause underflow"
    );
}
