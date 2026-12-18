#![allow(clippy::doc_lazy_continuation)]

use ghostnshell_persistence::{wal::WAL_MAGIC, CheckpointPayload, CheckpointWal};
use std::fs::OpenOptions;
use std::io::Write;

/// 4. CheckpointWal Guard
/// Test oversized record length handling (>32MB) to verify safe rejection without memory exhaustion.
#[test]
fn test_empirical_checkpoint_wal_oversized_record_guard() {
    let temp_dir = std::env::temp_dir().join("ghostnshell_empirical_oversized_wal_test");
    let _ = std::fs::remove_dir_all(&temp_dir);
    let _ = std::fs::create_dir_all(&temp_dir);

    let wal_path = temp_dir.join("checkpoint.wal");
    let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");
    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Step 1: Write a valid baseline checkpoint frame (seq 1)
    let valid_payload = CheckpointPayload {
        checkpoint_seq: 1,
        epoch: 0,
        timestamp_utc: "2026-10-26T23:00:00Z".to_string(),
        latest_git_commit_sha: "valid_commit_base_sha".to_string(),
        completed_milestones: vec!["M1".to_string()],
        active_tasks: vec!["empirical_verification".to_string()],
        budget_escrow_ledger: vec![],
        companion_snapshots_bytes: vec![0u8; 64],
    };
    wal.append_wal(&valid_payload)
        .expect("Failed to append valid frame 1");

    // Step 2: Append an adversarial frame with oversized record length > 32MB
    // Test multiple oversized length headers: 33MB, 100MB, 500MB, 2GB, and 0xFFFFFFFF
    let oversized_lengths: [u32; 5] = [
        33 * 1024 * 1024,           // 33 MB (just above 32MB ceiling)
        100 * 1024 * 1024,          // 100 MB
        500 * 1024 * 1024,          // 500 MB
        2 * 1024 * 1024 * 1024 - 1, // ~2 GB
        0xFFFF_FFFF,                // 4 GB / u32::MAX
    ];

    for &bad_length in &oversized_lengths {
        println!(
            "[EMPIRICAL WAL GUARD] Testing oversized length: {} bytes ({:.2} MB)",
            bad_length,
            bad_length as f64 / (1024.0 * 1024.0)
        );

        let mut file = OpenOptions::new().append(true).open(&wal_path).unwrap();
        // Frame header: magic (4) + length (4) + crc32 (4) + seq (8)
        file.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
        file.write_all(&bad_length.to_le_bytes()).unwrap();
        file.write_all(&(0x1234_5678u32).to_le_bytes()).unwrap();
        file.write_all(&(2u64).to_le_bytes()).unwrap();
        // Do NOT write the gigabytes of body; the reader should halt at length check before allocating!
        drop(file);

        // Attempt rehydration
        let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
        let recovered = recovery_wal.rehydrate_from_wal();

        assert!(
            recovered.is_ok(),
            "Rehydration returned I/O error instead of safe stop: {:?}",
            recovered.err()
        );

        let payload_opt = recovered.unwrap();
        assert!(
            payload_opt.is_some(),
            "Rehydration failed to preserve valid baseline frame 1!"
        );

        let rec = payload_opt.unwrap();
        assert_eq!(
            rec.checkpoint_seq, 1,
            "Rehydration should roll back to frame 1, got seq {}",
            rec.checkpoint_seq
        );
        assert_eq!(
            rec.latest_git_commit_sha, "valid_commit_base_sha",
            "SHA mismatch on recovered frame"
        );
    }

    let _ = std::fs::remove_dir_all(&temp_dir);
    println!(
        "[EMPIRICAL WAL GUARD] All oversized length checks passed with zero memory exhaustion."
    );
}

#[test]
fn test_on_disk_project_checkpoint_wal_rehydrates_cleanly() {
    let manifest_dir = std::path::PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let workspace_root = manifest_dir
        .parent()
        .and_then(|p| p.parent())
        .expect("Failed to locate GhostNShell 2.0 workspace root");
    let wal_path = workspace_root.join("checkpoint.wal");
    let json_path = workspace_root.join("PROGRESS_CHECKPOINT.json");

    if !wal_path.exists() {
        // In open-source release distributions, binary .wal artifacts are pruned per hygiene policy (T2-HYG-06).
        return;
    }

    let mut wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = wal
        .rehydrate_from_wal()
        .expect("On-disk checkpoint.wal failed I/O read")
        .expect("On-disk checkpoint.wal must yield a valid CheckpointPayload");

    assert!(
        recovered.checkpoint_seq >= 9,
        "Expected on-disk checkpoint.wal seq >= 9, got {}",
        recovered.checkpoint_seq
    );
    let unpacked = CheckpointWal::unpack_snapshots(&recovered);
    assert!(
        !unpacked.is_empty(),
        "Must unpack at least 1 64-byte CompanionStateSnapshot"
    );
    assert_eq!(unpacked[0].companion_id, 1);
}
