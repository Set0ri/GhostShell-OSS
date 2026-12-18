#![allow(clippy::field_reassign_with_default)]

use ghostnshell_persistence::wal::{
    calculate_crc32, BudgetEscrowEntry, CheckpointPayload, PingPongWalManager,
    WAL_INVALIDATION_SENTINEL, WAL_MAGIC,
};
use std::fs::OpenOptions;
use std::io::Write;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static HARNESS_COUNTER: AtomicU64 = AtomicU64::new(5000);

fn create_clean_temp_dir(prefix: &str) -> PathBuf {
    let id = HARNESS_COUNTER.fetch_add(1, Ordering::SeqCst);
    let path = std::env::temp_dir().join(format!(
        "gns_wal_churn_challenger_{}_{}_{}",
        prefix,
        std::process::id(),
        id
    ));
    let _ = std::fs::remove_dir_all(&path);
    std::fs::create_dir_all(&path).expect("Failed to create isolated temp dir");
    path
}

fn cleanup_temp_dir(path: &Path) {
    let _ = std::fs::remove_dir_all(path);
}

// =========================================================================
// 1. Stress Test: 120 Alternating Parity Epoch Compactions with Reboot EVERY Turn
// =========================================================================

#[test]
fn test_stress_120_continuous_compactions_with_reboot_on_every_epoch() {
    let temp_dir = create_clean_temp_dir("reboot_every_epoch_120");
    let mut pp = PingPongWalManager::new(&temp_dir).expect("Genesis bootstrap");

    let total_epochs: u64 = 120;
    let mut expected_seq = 0u64;

    for epoch in 0..total_epochs {
        assert_eq!(pp.current_epoch, epoch);

        // Verify active parity paths
        let (active_ckpt, active_wal) = pp.active_paths();
        if epoch % 2 == 0 {
            assert!(active_ckpt.ends_with("ckpt_0.json"));
            assert!(active_wal.ends_with("wal_0.wal"));
        } else {
            assert!(active_ckpt.ends_with("ckpt_1.json"));
            assert!(active_wal.ends_with("wal_1.wal"));
        }

        // Append 2 frames in the active epoch
        for f in 0..2 {
            expected_seq += 1;
            let payload = CheckpointPayload {
                checkpoint_seq: expected_seq,
                latest_git_commit_sha: format!("sha_ep_{}_fr_{}", epoch, f),
                completed_milestones: vec![format!("E_{}", epoch)],
                ..Default::default()
            };
            let seq = pp.append(&payload).unwrap();
            assert_eq!(seq, expected_seq);
        }

        // Compact and advance epoch
        pp.checkpoint_and_compact().unwrap();
        assert_eq!(pp.current_epoch, epoch + 1);

        // Immediate reboot simulation: drop pp and re-instantiate from disk
        drop(pp);
        let mut rehydrated = PingPongWalManager::new(&temp_dir).unwrap();

        assert_eq!(
            rehydrated.current_epoch,
            epoch + 1,
            "Reboot must preserve epoch {} exactly",
            epoch + 1
        );
        assert_eq!(
            rehydrated.current_seq, expected_seq,
            "Reboot must preserve latest checkpoint_seq {}",
            expected_seq
        );
        assert_eq!(
            rehydrated.current_checkpoint.latest_git_commit_sha,
            format!("sha_ep_{}_fr_1", epoch)
        );

        // Append 1 extra frame post-reboot in the new active epoch
        expected_seq += 1;
        let post_reboot_payload = CheckpointPayload {
            checkpoint_seq: expected_seq,
            latest_git_commit_sha: format!("sha_ep_{}_post_reboot", epoch + 1),
            ..Default::default()
        };
        let s = rehydrated.append(&post_reboot_payload).unwrap();
        assert_eq!(s, expected_seq);

        // Reboot AGAIN immediately after the post-reboot append to verify rehydration from WAL
        drop(rehydrated);
        let second_reboot = PingPongWalManager::new(&temp_dir).unwrap();
        assert_eq!(second_reboot.current_epoch, epoch + 1);
        assert_eq!(second_reboot.current_seq, expected_seq);
        assert_eq!(
            second_reboot.current_checkpoint.latest_git_commit_sha,
            format!("sha_ep_{}_post_reboot", epoch + 1)
        );

        pp = second_reboot;
    }

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 2. Rapid Reboot Churn with Zero Appends Between Compactions
// =========================================================================

#[test]
fn test_rapid_reboot_zero_append_churn_60_cycles() {
    let temp_dir = create_clean_temp_dir("zero_append_churn_60");
    let mut pp = PingPongWalManager::new(&temp_dir).expect("Genesis bootstrap");

    // Genesis frame
    let p0 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "genesis_base".to_string(),
        ..Default::default()
    };
    pp.append(&p0).unwrap();

    let cycles: u64 = 60;
    for c in 0..cycles {
        assert_eq!(pp.current_epoch, c);
        assert_eq!(pp.current_seq, 1);

        // Compact without adding any new frames (sequence remains 1)
        pp.checkpoint_and_compact().unwrap();
        assert_eq!(pp.current_epoch, c + 1);

        // Immediate reboot: both ckpt_0.json and ckpt_1.json have seq 1!
        // Epoch comparison must determine newest generation, not seq.
        drop(pp);
        let rehydrated = PingPongWalManager::new(&temp_dir).unwrap();
        assert_eq!(
            rehydrated.current_epoch,
            c + 1,
            "Epoch must strictly advance even when sequence is identical"
        );
        assert_eq!(rehydrated.current_seq, 1);
        assert_eq!(
            rehydrated.current_checkpoint.latest_git_commit_sha,
            "genesis_base"
        );

        pp = rehydrated;
    }

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 3. Compaction Interruption & Power Cut Recovery Matrix
// =========================================================================

#[test]
fn test_compaction_interruption_matrix_power_cut_scenarios() {
    let temp_dir = create_clean_temp_dir("power_cut_matrix");

    // Scenario A: Power cut AFTER Step 1 (alt_wal has b"GINV", alt_ckpt untouched)
    {
        let sub_dir = temp_dir.join("scenario_a");
        std::fs::create_dir_all(&sub_dir).unwrap();

        let mut pp = PingPongWalManager::new(&sub_dir).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "init_p1".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();

        // Simulate crash in Step 1: write b"GINV" to wal_1.wal, but leave ckpt_1 untouched
        let wal_1 = sub_dir.join("wal_1.wal");
        let mut f = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&wal_1)
            .unwrap();
        f.write_all(&WAL_INVALIDATION_SENTINEL.to_le_bytes())
            .unwrap();
        f.sync_all().unwrap();
        drop(f);
        drop(pp);

        // Recovery: ckpt_0 is still the only valid checkpoint (epoch 0)
        let mut recovered = PingPongWalManager::new(&sub_dir).unwrap();
        assert_eq!(recovered.current_epoch, 0);
        assert_eq!(recovered.current_seq, 1);

        // Subsequent append in epoch 0 must work
        let p2 = CheckpointPayload {
            checkpoint_seq: 2,
            latest_git_commit_sha: "init_p2".to_string(),
            ..Default::default()
        };
        let s2 = recovered.append(&p2).unwrap();
        assert_eq!(s2, 2);

        // Next compaction must overwrite the invalid sentinel in wal_1
        recovered.checkpoint_and_compact().unwrap();
        assert_eq!(recovered.current_epoch, 1);
    }

    // Scenario B: Power cut AFTER Step 2 (alt_ckpt written with epoch 1, alt_wal has b"GINV")
    {
        let sub_dir = temp_dir.join("scenario_b");
        std::fs::create_dir_all(&sub_dir).unwrap();

        let mut pp = PingPongWalManager::new(&sub_dir).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "step2_p1".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();

        // Step 1: write b"GINV" to wal_1
        let wal_1 = sub_dir.join("wal_1.wal");
        let mut f = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&wal_1)
            .unwrap();
        f.write_all(&WAL_INVALIDATION_SENTINEL.to_le_bytes())
            .unwrap();
        f.sync_all().unwrap();
        drop(f);

        // Step 2: write ckpt_1.json with epoch 1
        let ckpt_1 = sub_dir.join("ckpt_1.json");
        let mut c1_payload = p1.clone();
        c1_payload.epoch = 1;
        let ser = serde_json::to_string_pretty(&c1_payload).unwrap();
        std::fs::write(&ckpt_1, ser).unwrap();
        drop(pp);

        // Power cut happens here! Step 3 (truncate wal_1) never ran.
        // Recovery: ckpt_1 has epoch 1, wins over ckpt_0 (epoch 0).
        let mut recovered = PingPongWalManager::new(&sub_dir).unwrap();
        assert_eq!(recovered.current_epoch, 1);
        assert_eq!(recovered.current_seq, 1);

        // PingPongWalManager::new must have cleared the sentinel in active_wal (wal_1)
        // Now append frame 2
        let p2 = CheckpointPayload {
            checkpoint_seq: 2,
            latest_git_commit_sha: "step2_p2".to_string(),
            ..Default::default()
        };
        let s2 = recovered.append(&p2).unwrap();
        assert_eq!(s2, 2);

        // Reboot again to verify frame 2 was cleanly written and can be rehydrated
        drop(recovered);
        let second_rec = PingPongWalManager::new(&sub_dir).unwrap();
        assert_eq!(second_rec.current_epoch, 1);
        assert_eq!(second_rec.current_seq, 2);
        assert_eq!(
            second_rec.current_checkpoint.latest_git_commit_sha,
            "step2_p2"
        );
    }

    // Scenario C: Power cut AFTER Step 3 (wal_1 truncated to 0 bytes, but in-memory epoch not updated)
    {
        let sub_dir = temp_dir.join("scenario_c");
        std::fs::create_dir_all(&sub_dir).unwrap();

        let mut pp = PingPongWalManager::new(&sub_dir).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "step3_p1".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();

        // Write ckpt_1 with epoch 1, and truncate wal_1 to 0 bytes
        let ckpt_1 = sub_dir.join("ckpt_1.json");
        let mut c1_payload = p1.clone();
        c1_payload.epoch = 1;
        std::fs::write(&ckpt_1, serde_json::to_string_pretty(&c1_payload).unwrap()).unwrap();

        let wal_1 = sub_dir.join("wal_1.wal");
        let _ = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&wal_1)
            .unwrap();
        drop(pp);

        // Recovery: ckpt_1 (epoch 1) is selected, wal_1 is empty, should cleanly start
        let mut recovered = PingPongWalManager::new(&sub_dir).unwrap();
        assert_eq!(recovered.current_epoch, 1);
        assert_eq!(recovered.current_seq, 1);

        let p2 = CheckpointPayload {
            checkpoint_seq: 2,
            latest_git_commit_sha: "step3_p2".to_string(),
            ..Default::default()
        };
        let s2 = recovered.append(&p2).unwrap();
        assert_eq!(s2, 2);
    }

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 4. Torn Frame & Mid-Write CRC32 Matrix on Active Parity Log
// =========================================================================

#[test]
fn test_torn_write_and_crc32_corruption_on_active_parity_log() {
    let temp_dir = create_clean_temp_dir("torn_write_active");

    let mut pp = PingPongWalManager::new(&temp_dir).unwrap();
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "good_frame_1".to_string(),
        ..Default::default()
    };
    pp.append(&p1).unwrap();

    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "good_frame_2".to_string(),
        ..Default::default()
    };
    pp.append(&p2).unwrap();

    let active_wal = pp.active_wal_path();

    // Append 7 bytes of garbage (incomplete frame header)
    {
        let mut f = OpenOptions::new().append(true).open(&active_wal).unwrap();
        f.write_all(&[0x4C, 0x41, 0x57, 0x47, 0x03, 0x00, 0x00])
            .unwrap();
        f.flush().unwrap();
    }
    drop(pp);

    // Rehydration must ignore the incomplete 7-byte torn header and restore frame 2
    let mut recovered = PingPongWalManager::new(&temp_dir).unwrap();
    assert_eq!(recovered.current_seq, 2);
    assert_eq!(
        recovered.current_checkpoint.latest_git_commit_sha,
        "good_frame_2"
    );

    // Compact to next epoch (epoch 1)
    recovered.checkpoint_and_compact().unwrap();
    assert_eq!(recovered.current_epoch, 1);

    // Append in epoch 1
    let p3 = CheckpointPayload {
        checkpoint_seq: 3,
        latest_git_commit_sha: "good_frame_3_ep1".to_string(),
        ..Default::default()
    };
    recovered.append(&p3).unwrap();

    let active_wal_1 = recovered.active_wal_path();

    // Append a frame with corrupt header CRC
    {
        let serialized = serde_json::to_vec(&p3).unwrap();
        let len = serialized.len() as u32;
        let mut pre_header = [0u8; 16];
        pre_header[0..4].copy_from_slice(&WAL_MAGIC.to_le_bytes());
        pre_header[4..12].copy_from_slice(&4u64.to_le_bytes());
        pre_header[12..16].copy_from_slice(&len.to_le_bytes());
        let bad_header_crc: u32 = 0xDEAD_BEEF; // Corrupt CRC

        let mut f = OpenOptions::new().append(true).open(&active_wal_1).unwrap();
        f.write_all(&pre_header).unwrap();
        f.write_all(&bad_header_crc.to_le_bytes()).unwrap();
        f.write_all(&serialized).unwrap();
        f.write_all(&calculate_crc32(&serialized).to_le_bytes())
            .unwrap();
        f.flush().unwrap();
    }
    drop(recovered);

    // Rehydration must reject frame 4 due to bad header CRC and stay at frame 3
    let second_rec = PingPongWalManager::new(&temp_dir).unwrap();
    assert_eq!(second_rec.current_seq, 3);
    assert_eq!(
        second_rec.current_checkpoint.latest_git_commit_sha,
        "good_frame_3_ep1"
    );

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 5. Budget Escrow Ledger Persistence Across 100 Alternating Compactions
// =========================================================================

#[test]
fn test_budget_escrow_persistence_across_100_alternating_compactions() {
    let temp_dir = create_clean_temp_dir("escrow_100_churn");
    let mut pp = PingPongWalManager::new(&temp_dir).unwrap();

    let total_compactions = 100u64;

    for i in 0..total_compactions {
        let escrow_entry = BudgetEscrowEntry {
            reservation_id: i + 1,
            provider: "gemini".to_string(),
            model: "gemini-2.0-flash".to_string(),
            reserved_usd: 0.05 * (i as f64 + 1.0),
            committed_usd: 0.02 * (i as f64 + 1.0),
            is_settled: i % 2 == 0,
        };

        let payload = CheckpointPayload {
            checkpoint_seq: i + 1,
            latest_git_commit_sha: format!("sha_escrow_{}", i),
            budget_escrow_ledger: vec![escrow_entry],
            ..Default::default()
        };

        pp.append(&payload).unwrap();
        pp.checkpoint_and_compact().unwrap();

        if (i + 1) % 25 == 0 {
            drop(pp);
            let rehydrated = PingPongWalManager::new(&temp_dir).unwrap();
            assert_eq!(rehydrated.current_epoch, i + 1);
            assert_eq!(rehydrated.current_seq, i + 1);
            assert_eq!(rehydrated.current_checkpoint.budget_escrow_ledger.len(), 1);
            let entry = &rehydrated.current_checkpoint.budget_escrow_ledger[0];
            assert_eq!(entry.reservation_id, i + 1);
            assert_eq!(entry.provider, "gemini");
            pp = rehydrated;
        }
    }

    assert_eq!(pp.current_epoch, total_compactions);
    assert_eq!(pp.current_seq, total_compactions);

    cleanup_temp_dir(&temp_dir);
}
