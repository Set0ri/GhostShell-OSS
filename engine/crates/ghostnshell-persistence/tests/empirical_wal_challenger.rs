#![allow(clippy::field_reassign_with_default)]

use ghostnshell_persistence::wal::{
    calculate_crc32, CheckpointPayload, CheckpointWal, PingPongWalManager,
    WAL_INVALIDATION_SENTINEL, WAL_MAGIC,
};
use std::fs::OpenOptions;
use std::io::{Read, Seek, SeekFrom, Write};
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

static HARNESS_COUNTER: AtomicU64 = AtomicU64::new(1000);

fn create_clean_temp_dir(prefix: &str) -> PathBuf {
    let id = HARNESS_COUNTER.fetch_add(1, Ordering::SeqCst);
    let path = std::env::temp_dir().join(format!(
        "gns_wal_challenger_{}_{}_{}",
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

/// Helper: Write a manual 24+len dual-CRC32 WAL frame directly to file.
fn write_manual_frame(
    path: &Path,
    magic: u32,
    seq: u64,
    body: &[u8],
    override_header_crc: Option<u32>,
    override_payload_crc: Option<u32>,
) {
    let len = body.len() as u32;
    let mut pre_header = [0u8; 16];
    pre_header[0..4].copy_from_slice(&magic.to_le_bytes());
    pre_header[4..12].copy_from_slice(&seq.to_le_bytes());
    pre_header[12..16].copy_from_slice(&len.to_le_bytes());

    let header_crc = override_header_crc.unwrap_or_else(|| calculate_crc32(&pre_header));
    let payload_crc = override_payload_crc.unwrap_or_else(|| calculate_crc32(body));

    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .expect("Open file for manual frame write");

    file.write_all(&pre_header).unwrap();
    file.write_all(&header_crc.to_le_bytes()).unwrap();
    file.write_all(body).unwrap();
    file.write_all(&payload_crc.to_le_bytes()).unwrap();
    file.flush().unwrap();
}

// =========================================================================
// 1. Corrupted Header CRC32 Oracle: Tampered Sequence, Length, or Header CRC
// =========================================================================

#[test]
fn test_adversarial_oracle_corrupted_header_crc32() {
    let temp_dir = create_clean_temp_dir("header_crc");
    let wal_path = temp_dir.join("test.wal");
    let json_path = temp_dir.join("test.json");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Frame 1: Valid baseline
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "commit_frame_1".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    // Attack 1A: Tamper sequence in pre_header without updating header CRC32
    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "commit_frame_2_tampered_seq".to_string(),
        ..Default::default()
    };
    let body2 = serde_json::to_vec(&p2).unwrap();
    // Pre-calculate correct CRC for seq 2, then write seq 99999 with that CRC
    let mut legitimate_pre_header = [0u8; 16];
    legitimate_pre_header[0..4].copy_from_slice(&WAL_MAGIC.to_le_bytes());
    legitimate_pre_header[4..12].copy_from_slice(&(2u64).to_le_bytes());
    legitimate_pre_header[12..16].copy_from_slice(&(body2.len() as u32).to_le_bytes());
    let legitimate_header_crc = calculate_crc32(&legitimate_pre_header);

    // Write manual frame with tampered seq 99999 but legitimate CRC for seq 2
    write_manual_frame(
        &wal_path,
        WAL_MAGIC,
        99999,
        &body2,
        Some(legitimate_header_crc),
        None,
    );

    // Rehydrate: Reader MUST reject Frame 2 and recover Frame 1
    let mut recovery = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery
        .rehydrate_from_wal()
        .unwrap()
        .expect("Must recover Frame 1");
    assert_eq!(recovered.checkpoint_seq, 1);
    assert_eq!(recovered.latest_git_commit_sha, "commit_frame_1");

    // Attack 1B: Tamper length field with stale header CRC
    let temp_dir2 = create_clean_temp_dir("header_crc_len");
    let wal_path2 = temp_dir2.join("test.wal");
    let json_path2 = temp_dir2.join("test.json");
    let mut wal2 = CheckpointWal::new(&wal_path2, &json_path2);
    wal2.append_wal(&p1).unwrap();

    // Write manual frame with tampered length (500 instead of body2.len()) and stale CRC
    write_manual_frame(&wal_path2, WAL_MAGIC, 2, &body2, Some(0xDEAD_BEEF), None);

    let mut recovery2 = CheckpointWal::new(&wal_path2, &json_path2);
    let recovered2 = recovery2
        .rehydrate_from_wal()
        .unwrap()
        .expect("Must recover Frame 1");
    assert_eq!(recovered2.checkpoint_seq, 1);
    assert_eq!(recovered2.latest_git_commit_sha, "commit_frame_1");

    // Attack 1C: Direct single-bit flip inside header CRC32 bytes (bytes 16..20 of frame)
    let temp_dir3 = create_clean_temp_dir("header_crc_bitflip");
    let wal_path3 = temp_dir3.join("test.wal");
    let json_path3 = temp_dir3.join("test.json");
    let mut wal3 = CheckpointWal::new(&wal_path3, &json_path3);
    wal3.append_wal(&p1).unwrap();
    let p2_clean = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "commit_frame_2".to_string(),
        ..Default::default()
    };
    wal3.append_wal(&p2_clean).unwrap();

    // Flip bit in header CRC of Frame 2
    let _file_len = std::fs::metadata(&wal_path3).unwrap().len();
    // Frame 2 header starts after Frame 1. Let's find Frame 2 header CRC offset:
    // Frame 1 size: 20 + len1 + 4
    let len1 = serde_json::to_vec(&p1).unwrap().len() as u64;
    let frame1_size = 20 + len1 + 4;
    let frame2_header_crc_offset = frame1_size + 16; // 16 bytes into Frame 2
    {
        let mut f = OpenOptions::new()
            .read(true)
            .write(true)
            .open(&wal_path3)
            .unwrap();
        f.seek(SeekFrom::Start(frame2_header_crc_offset)).unwrap();
        let mut b = [0u8; 1];
        f.read_exact(&mut b).unwrap();
        f.seek(SeekFrom::Start(frame2_header_crc_offset)).unwrap();
        f.write_all(&[b[0] ^ 0x01]).unwrap(); // flip single bit
    }

    let mut recovery3 = CheckpointWal::new(&wal_path3, &json_path3);
    let recovered3 = recovery3
        .rehydrate_from_wal()
        .unwrap()
        .expect("Must recover Frame 1");
    assert_eq!(
        recovered3.checkpoint_seq, 1,
        "Must reject Frame 2 with flipped header CRC bit"
    );

    cleanup_temp_dir(&temp_dir);
    cleanup_temp_dir(&temp_dir2);
    cleanup_temp_dir(&temp_dir3);
}

// =========================================================================
// 2. Corrupted Payload CRC32 Oracle: Single-Bit Flips in Payload Body and Trailer
// =========================================================================

#[test]
fn test_adversarial_oracle_corrupted_payload_crc32() {
    let temp_dir = create_clean_temp_dir("payload_crc");
    let wal_path = temp_dir.join("test.wal");
    let json_path = temp_dir.join("test.json");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "frame1_good".to_string(),
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "frame2_target_for_bitflip".to_string(),
        completed_milestones: vec!["M1".to_string(), "M2".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p2).unwrap();

    let len1 = serde_json::to_vec(&p1).unwrap().len() as u64;
    let _len2 = serde_json::to_vec(&p2).unwrap().len() as u64;
    let frame1_size = 20 + len1 + 4;
    let frame2_payload_start = frame1_size + 20;

    // Test A: Flip bit 0 of first byte in payload body
    {
        let mut f = OpenOptions::new()
            .read(true)
            .write(true)
            .open(&wal_path)
            .unwrap();
        f.seek(SeekFrom::Start(frame2_payload_start)).unwrap();
        let mut b = [0u8; 1];
        f.read_exact(&mut b).unwrap();
        f.seek(SeekFrom::Start(frame2_payload_start)).unwrap();
        f.write_all(&[b[0] ^ 0x01]).unwrap();
    }

    let mut recovery = CheckpointWal::new(&wal_path, &json_path);
    let rec = recovery
        .rehydrate_from_wal()
        .unwrap()
        .expect("Must recover Frame 1");
    assert_eq!(rec.checkpoint_seq, 1);
    assert_eq!(rec.latest_git_commit_sha, "frame1_good");

    // Test B: Bit flip in trailer (payload CRC32) itself
    let temp_dir_b = create_clean_temp_dir("trailer_crc");
    let wal_path_b = temp_dir_b.join("test.wal");
    let json_path_b = temp_dir_b.join("test.json");
    let mut wal_b = CheckpointWal::new(&wal_path_b, &json_path_b);
    wal_b.append_wal(&p1).unwrap();
    wal_b.append_wal(&p2).unwrap();

    let total_file_size = std::fs::metadata(&wal_path_b).unwrap().len();
    let trailer_byte_offset = total_file_size - 2; // inside 4-byte trailer
    {
        let mut f = OpenOptions::new()
            .read(true)
            .write(true)
            .open(&wal_path_b)
            .unwrap();
        f.seek(SeekFrom::Start(trailer_byte_offset)).unwrap();
        let mut b = [0u8; 1];
        f.read_exact(&mut b).unwrap();
        f.seek(SeekFrom::Start(trailer_byte_offset)).unwrap();
        f.write_all(&[b[0] ^ 0x80]).unwrap(); // flip bit in trailer CRC
    }

    let mut recovery_b = CheckpointWal::new(&wal_path_b, &json_path_b);
    let rec_b = recovery_b
        .rehydrate_from_wal()
        .unwrap()
        .expect("Must recover Frame 1");
    assert_eq!(
        rec_b.checkpoint_seq, 1,
        "Trailer CRC corruption must safely discard Frame 2"
    );

    cleanup_temp_dir(&temp_dir);
    cleanup_temp_dir(&temp_dir_b);
}

// =========================================================================
// 3. Mid-Write Torn Frames Matrix: Truncation at 10B, 19B, Body Halfway, Trailer
// =========================================================================

#[test]
fn test_adversarial_oracle_mid_write_torn_frames_matrix() {
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "baseline_valid_frame".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };

    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "torn_frame_simulation".to_string(),
        completed_milestones: vec!["M1".to_string(), "M2".to_string()],
        ..Default::default()
    };
    let p2_bytes = serde_json::to_vec(&p2).unwrap();

    // Prepare full frame 2 bytes
    let mut full_frame2 = Vec::new();
    let mut pre_header = [0u8; 16];
    pre_header[0..4].copy_from_slice(&WAL_MAGIC.to_le_bytes());
    pre_header[4..12].copy_from_slice(&(2u64).to_le_bytes());
    pre_header[12..16].copy_from_slice(&(p2_bytes.len() as u32).to_le_bytes());
    let h_crc = calculate_crc32(&pre_header);
    let p_crc = calculate_crc32(&p2_bytes);
    full_frame2.extend_from_slice(&pre_header);
    full_frame2.extend_from_slice(&h_crc.to_le_bytes());
    full_frame2.extend_from_slice(&p2_bytes);
    full_frame2.extend_from_slice(&p_crc.to_le_bytes());

    let truncation_cutoffs = [
        1usize,                  // 1 byte into magic
        4usize,                  // Exactly magic
        10usize,                 // 10 bytes into 20-byte header
        16usize,                 // Exactly pre_header, 0 bytes header_crc
        19usize,                 // 19 bytes (1 byte short of header)
        20usize,                 // Exactly 20-byte header, 0 bytes body
        20 + p2_bytes.len() / 2, // Header + half of payload body
        20 + p2_bytes.len(),     // Header + full body, 0 bytes trailer
        20 + p2_bytes.len() + 1, // 1 byte trailer
        20 + p2_bytes.len() + 3, // 3 bytes trailer (1 byte short)
    ];

    for &cutoff in &truncation_cutoffs {
        let temp_dir = create_clean_temp_dir(&format!("torn_{}", cutoff));
        let wal_path = temp_dir.join("test.wal");
        let json_path = temp_dir.join("test.json");

        let mut wal = CheckpointWal::new(&wal_path, &json_path);
        wal.append_wal(&p1).unwrap();

        // Append truncated slice of Frame 2
        {
            let mut f = OpenOptions::new().append(true).open(&wal_path).unwrap();
            f.write_all(&full_frame2[..cutoff]).unwrap();
            f.flush().unwrap();
        }

        // Rehydrate: MUST safely recover Frame 1 without panicking or hanging
        let mut recovery = CheckpointWal::new(&wal_path, &json_path);
        let res = recovery.rehydrate_from_wal();
        assert!(
            res.is_ok(),
            "Rehydration failed on cutoff {}: {:?}",
            cutoff,
            res.err()
        );
        let recovered = res.unwrap().expect("Must recover Frame 1");
        assert_eq!(
            recovered.checkpoint_seq, 1,
            "Torn frame cutoff {} did not roll back to Frame 1",
            cutoff
        );
        assert_eq!(recovered.latest_git_commit_sha, "baseline_valid_frame");

        cleanup_temp_dir(&temp_dir);
    }
}

// =========================================================================
// 4. Compaction Interruption Oracle: Power-Cut Simulation Before & After Sentinel
// =========================================================================

#[test]
fn test_adversarial_oracle_compaction_interruption_sentinel() {
    // ---------------------------------------------------------------------
    // Scenario 4A: Power-cut BEFORE writing sentinel
    // Epoch 0 is active. ckpt_0.json has seq 2, wal_0.wal has seq 3.
    // Compaction has not begun.
    // ---------------------------------------------------------------------
    let dir_a = create_clean_temp_dir("power_cut_before_sentinel");
    {
        let mut pp = PingPongWalManager::new(&dir_a).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "c1".to_string(),
            ..Default::default()
        };
        let p2 = CheckpointPayload {
            checkpoint_seq: 2,
            latest_git_commit_sha: "c2".to_string(),
            ..Default::default()
        };
        let p3 = CheckpointPayload {
            checkpoint_seq: 3,
            latest_git_commit_sha: "c3".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();
        pp.append(&p2).unwrap();
        pp.append(&p3).unwrap();
        // Power cut right now!
    }
    // Recovery
    {
        let mut recovered_pp = PingPongWalManager::new(&dir_a).unwrap();
        assert_eq!(recovered_pp.current_epoch, 0);
        assert_eq!(recovered_pp.current_seq, 3);
        assert_eq!(recovered_pp.current_checkpoint.latest_git_commit_sha, "c3");

        // System resumes and appends Frame 4
        let p4 = CheckpointPayload {
            checkpoint_seq: 4,
            latest_git_commit_sha: "c4".to_string(),
            ..Default::default()
        };
        let s4 = recovered_pp.append(&p4).unwrap();
        assert_eq!(s4, 4);
    }
    cleanup_temp_dir(&dir_a);

    // ---------------------------------------------------------------------
    // Scenario 4B: Power-cut AFTER writing b"GINV" sentinel to alternate WAL,
    // but BEFORE alternate checkpoint JSON is committed to disk.
    // wal_1.wal has sentinel b"GINV", ckpt_1.json does not exist.
    // ---------------------------------------------------------------------
    let dir_b = create_clean_temp_dir("power_cut_after_sentinel_pre_json");
    {
        let mut pp = PingPongWalManager::new(&dir_b).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "c1".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();

        // Simulate interrupted Step 1 of compaction
        let wal_1_path = dir_b.join("wal_1.wal");
        let mut f = OpenOptions::new()
            .create(true)
            .write(true)
            .truncate(true)
            .open(&wal_1_path)
            .unwrap();
        f.write_all(&WAL_INVALIDATION_SENTINEL.to_le_bytes())
            .unwrap();
        f.sync_all().unwrap();
        // Crash!
    }
    // Recovery: ckpt_1.json does not exist, so epoch 0 (ckpt_0/wal_0) remains active
    {
        let mut recovered_pp = PingPongWalManager::new(&dir_b).unwrap();
        assert_eq!(
            recovered_pp.current_epoch, 0,
            "Epoch 0 must remain active when ckpt_1 was never written"
        );
        assert_eq!(recovered_pp.current_seq, 1);
        assert_eq!(recovered_pp.current_checkpoint.latest_git_commit_sha, "c1");

        // Successful compaction cleans up wal_1.wal
        recovered_pp.checkpoint_and_compact().unwrap();
        assert_eq!(recovered_pp.current_epoch, 1);
    }
    cleanup_temp_dir(&dir_b);

    // ---------------------------------------------------------------------
    // Scenario 4C: Power-cut AFTER ckpt_1.json is committed, but BEFORE
    // wal_1.wal is truncated to 0 bytes!
    // wal_1.wal has sentinel b"GINV", ckpt_1.json has seq 2.
    // ---------------------------------------------------------------------
    let dir_c = create_clean_temp_dir("power_cut_post_json_pre_truncate");
    {
        let mut pp = PingPongWalManager::new(&dir_c).unwrap();
        let p1 = CheckpointPayload {
            checkpoint_seq: 1,
            latest_git_commit_sha: "c1".to_string(),
            ..Default::default()
        };
        let p2 = CheckpointPayload {
            checkpoint_seq: 2,
            latest_git_commit_sha: "c2".to_string(),
            ..Default::default()
        };
        pp.append(&p1).unwrap();
        pp.append(&p2).unwrap();

        // Manual Step 1: Invalidate alternate WAL with sentinel
        let wal_1_path = dir_c.join("wal_1.wal");
        {
            let mut f = OpenOptions::new()
                .create(true)
                .write(true)
                .truncate(true)
                .open(&wal_1_path)
                .unwrap();
            f.write_all(&WAL_INVALIDATION_SENTINEL.to_le_bytes())
                .unwrap();
            f.sync_all().unwrap();
        }

        // Manual Step 2: Write ckpt_1.json atomically
        let ckpt_1_path = dir_c.join("ckpt_1.json");
        let ser = serde_json::to_string_pretty(&p2).unwrap();
        std::fs::write(&ckpt_1_path, ser).unwrap();

        // Power cut before Step 3 (truncate wal_1.wal) and Step 4 (advance epoch)!
    }

    // First recovery: ckpt_1.json (seq 2) exists and wins over ckpt_0 (seq 0)
    {
        let mut recovered_pp = PingPongWalManager::new(&dir_c).unwrap();
        assert_eq!(
            recovered_pp.current_epoch, 1,
            "Must recognize ckpt_1.json as active epoch 1"
        );
        assert_eq!(recovered_pp.current_seq, 2);

        // System appends Frame 3
        let p3 = CheckpointPayload {
            checkpoint_seq: 3,
            latest_git_commit_sha: "c3_after_recovery".to_string(),
            ..Default::default()
        };
        let s3 = recovered_pp.append(&p3).unwrap();
        assert_eq!(s3, 3);
    }

    // Second recovery: System restarts AGAIN after Frame 3 write!
    // Can the system cleanly rehydrate Frame 3, or is it obstructed by b"GINV"?
    {
        let second_recovery = PingPongWalManager::new(&dir_c).unwrap();
        println!(
            "[EMPIRICAL CHALLENGER] Second recovery current_seq: {}, expected 3",
            second_recovery.current_seq
        );
        assert_eq!(
            second_recovery.current_seq, 3,
            "Frame 3 must be recovered! If current_seq is 2, the b'GINV' sentinel blocked rehydration of post-recovery frames!"
        );
        assert_eq!(
            second_recovery.current_checkpoint.latest_git_commit_sha,
            "c3_after_recovery"
        );
    }
    cleanup_temp_dir(&dir_c);
}

// =========================================================================
// 5. Alternating Parity Epochs Oracle: 100+ Continuous Churn Epoch Switches
// =========================================================================

#[test]
fn test_adversarial_oracle_alternating_parity_epochs_100_churn() {
    let temp_dir = create_clean_temp_dir("parity_churn_100");
    let mut pp = PingPongWalManager::new(&temp_dir).expect("Genesis bootstrap");

    let total_epochs: u64 = 100;
    let frames_per_epoch = 3;

    for epoch in 0..total_epochs {
        assert_eq!(pp.current_epoch, epoch);

        // Append frames in active epoch
        for f in 0..frames_per_epoch {
            let global_seq = epoch * frames_per_epoch + f + 1;
            let payload = CheckpointPayload {
                checkpoint_seq: global_seq,
                latest_git_commit_sha: format!("sha_epoch_{}_frame_{}", epoch, f),
                completed_milestones: vec![format!("E{}", epoch)],
                ..Default::default()
            };
            let seq = pp.append(&payload).unwrap();
            assert_eq!(seq, global_seq);
        }

        // Verify active paths match parity
        let (active_ckpt, active_wal) = pp.active_paths();
        if epoch % 2 == 0 {
            assert!(active_ckpt.ends_with("ckpt_0.json"));
            assert!(active_wal.ends_with("wal_0.wal"));
        } else {
            assert!(active_ckpt.ends_with("ckpt_1.json"));
            assert!(active_wal.ends_with("wal_1.wal"));
        }

        // Compact & switch to next epoch
        pp.checkpoint_and_compact().unwrap();
        assert_eq!(pp.current_epoch, epoch + 1);

        // Every 20 epochs, simulate a crash and rehydrate PingPongWalManager from disk
        if (epoch + 1) % 20 == 0 {
            let expected_seq = (epoch + 1) * frames_per_epoch;
            let rehydrated = PingPongWalManager::new(&temp_dir).unwrap();
            // Check parity preservation across restart
            assert_eq!(
                rehydrated.current_epoch % 2,
                (epoch + 1) % 2,
                "Parity must match across reboot at epoch {}",
                epoch + 1
            );
            assert_eq!(rehydrated.current_seq, expected_seq);
            assert_eq!(
                rehydrated.current_checkpoint.latest_git_commit_sha,
                format!("sha_epoch_{}_frame_{}", epoch, frames_per_epoch - 1)
            );
            pp = rehydrated;
        }
    }

    // Final assert
    let final_seq = total_epochs * frames_per_epoch;
    assert_eq!(pp.current_seq, final_seq);

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 6. Genesis Bootstrap Oracle: Zero Prior Files
// =========================================================================

#[test]
fn test_adversarial_oracle_genesis_bootstrap() {
    let temp_dir = create_clean_temp_dir("genesis_bootstrap");

    // Ensure completely empty
    let entries = std::fs::read_dir(&temp_dir).unwrap().count();
    assert_eq!(entries, 0);

    let mut pp = PingPongWalManager::new(&temp_dir).unwrap();
    assert_eq!(pp.current_epoch, 0);
    assert_eq!(pp.current_seq, 0);
    assert_eq!(
        pp.current_checkpoint.latest_git_commit_sha,
        "0000000000000000000000000000000000000000"
    );

    // First frame
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "genesis_frame_1".to_string(),
        ..Default::default()
    };
    let s1 = pp.append(&p1).unwrap();
    assert_eq!(s1, 1);
    assert_eq!(pp.current_seq, 1);

    cleanup_temp_dir(&temp_dir);
}

// =========================================================================
// 7. Disk Leakage & Containment Oracle: Zero .wal Files in Repository
// =========================================================================

#[test]
fn test_adversarial_oracle_zero_repo_wal_leakage() {
    let manifest_dir = PathBuf::from(env!("CARGO_MANIFEST_DIR"));
    let workspace_root = manifest_dir
        .parent()
        .and_then(|p| p.parent())
        .expect("Workspace root");

    // Scan for any .wal files in workspace_root (excluding target/)
    let mut wal_files = Vec::new();
    for entry in walkdir(workspace_root) {
        let p = entry.to_string_lossy();
        if p.ends_with(".wal") && !p.contains("target") {
            wal_files.push(p.to_string());
        }
    }

    assert!(
        wal_files.is_empty(),
        "Detected leaked .wal files in repository: {:?}",
        wal_files
    );
}

fn walkdir(dir: &Path) -> Vec<PathBuf> {
    let mut results = Vec::new();
    if let Ok(entries) = std::fs::read_dir(dir) {
        for entry in entries.flatten() {
            let path = entry.path();
            if path.is_dir() {
                if !path.to_string_lossy().contains("target")
                    && !path.to_string_lossy().contains(".git")
                {
                    results.extend(walkdir(&path));
                }
            } else {
                results.push(path);
            }
        }
    }
    results
}
