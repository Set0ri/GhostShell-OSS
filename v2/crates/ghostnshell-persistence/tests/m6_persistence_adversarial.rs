#![allow(clippy::field_reassign_with_default)]

use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_persistence::wal::{CheckpointPayload, CheckpointWal, WAL_MAGIC};
use std::fs::{File, OpenOptions};
use std::io::Write;
use std::sync::atomic::{AtomicU64, Ordering};

static TEST_COUNTER: AtomicU64 = AtomicU64::new(1);

fn unique_temp_paths(prefix: &str) -> (std::path::PathBuf, std::path::PathBuf) {
    let id = TEST_COUNTER.fetch_add(1, Ordering::SeqCst);
    let tmp = std::env::temp_dir();
    let wal = tmp.join(format!(
        "gns_test_{}_{}_{}.wal",
        prefix,
        std::process::id(),
        id
    ));
    let json = tmp.join(format!(
        "gns_test_{}_{}_{}.json",
        prefix,
        std::process::id(),
        id
    ));
    let _ = std::fs::remove_file(&wal);
    let _ = std::fs::remove_file(&json);
    (wal, json)
}

/// 1. CheckpointWal: Corrupted CRC32 and Synthetic Bit Flips
#[test]
fn test_adversarial_wal_crc_mismatch_and_bit_flips() {
    let (wal_path, json_path) = unique_temp_paths("crc_mismatch");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Write a valid frame 1
    let mut payload1 = CheckpointPayload::default();
    payload1.checkpoint_seq = 1;
    payload1.latest_git_commit_sha = "1111111111111111111111111111111111111111".to_string();
    wal.append_wal(&payload1).unwrap();

    // Now manually append a frame 2 with an intentionally corrupt CRC32
    let payload2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "2222222222222222222222222222222222222222".to_string(),
        ..Default::default()
    };
    let serialized2 = serde_json::to_vec(&payload2).unwrap();
    let bad_crc: u32 = 0xDEAD_BEEF;

    {
        let mut f = OpenOptions::new().append(true).open(&wal_path).unwrap();
        f.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
        f.write_all(&(serialized2.len() as u32).to_le_bytes())
            .unwrap();
        f.write_all(&bad_crc.to_le_bytes()).unwrap();
        f.write_all(&2u64.to_le_bytes()).unwrap();
        f.write_all(&serialized2).unwrap();
        f.flush().unwrap();
    }

    // Rehydrate: should safely stop at frame 1 and return payload1
    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(
        recovered.is_some(),
        "Should recover frame 1 despite frame 2 CRC corruption"
    );
    let rec_payload = recovered.unwrap();
    assert_eq!(rec_payload.checkpoint_seq, 1);
    assert_eq!(
        rec_payload.latest_git_commit_sha,
        "1111111111111111111111111111111111111111"
    );
}

/// 2. CheckpointWal: Partial and Torn Writes (Simulating Sudden Power Loss)
#[test]
fn test_adversarial_wal_torn_and_truncated_writes() {
    let (wal_path, json_path) = unique_temp_paths("torn_writes");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Frame 1: Valid write
    let mut payload1 = CheckpointPayload::default();
    payload1.checkpoint_seq = 1;
    payload1.completed_milestones = vec!["M1".to_string(), "M2".to_string()];
    wal.append_wal(&payload1).unwrap();

    // Frame 2: Partial torn write (only 12 bytes of header written)
    {
        let mut f = OpenOptions::new().append(true).open(&wal_path).unwrap();
        f.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
        f.write_all(&1024u32.to_le_bytes()).unwrap();
        f.write_all(&0x12345678u32.to_le_bytes()).unwrap();
        // abruptly stops before seq or body!
        f.flush().unwrap();
    }

    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some());
    let rec = recovered.unwrap();
    assert_eq!(rec.checkpoint_seq, 1);
    assert_eq!(rec.completed_milestones, vec!["M1", "M2"]);
}

/// 3. CheckpointWal: Truncated Body (Header promises 500 bytes, only 100 written)
#[test]
fn test_adversarial_wal_truncated_body_rejection() {
    let (wal_path, json_path) = unique_temp_paths("trunc_body");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Valid frame 1
    let mut payload1 = CheckpointPayload::default();
    payload1.checkpoint_seq = 100;
    wal.append_wal(&payload1).unwrap();

    // Partial body frame 2
    {
        let mut f = OpenOptions::new().append(true).open(&wal_path).unwrap();
        f.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
        f.write_all(&500u32.to_le_bytes()).unwrap(); // promises 500 bytes
        f.write_all(&0x12345678u32.to_le_bytes()).unwrap();
        f.write_all(&101u64.to_le_bytes()).unwrap();
        f.write_all(&[0xAA; 100]).unwrap(); // only 100 bytes written!
        f.flush().unwrap();
    }

    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some());
    assert_eq!(recovered.unwrap().checkpoint_seq, 100);
}

/// 4. CheckpointWal: Corrupted Magic Word Rejection
#[test]
fn test_adversarial_wal_corrupt_magic_word() {
    let (wal_path, json_path) = unique_temp_paths("bad_magic");

    // Write file starting with wrong magic
    {
        let mut f = File::create(&wal_path).unwrap();
        f.write_all(&0x1234_5678u32.to_le_bytes()).unwrap(); // invalid magic
        f.write_all(&100u32.to_le_bytes()).unwrap();
        f.write_all(&0u32.to_le_bytes()).unwrap();
        f.write_all(&1u64.to_le_bytes()).unwrap();
        f.write_all(&[0u8; 100]).unwrap();
    }

    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(
        recovered.is_none(),
        "WAL with corrupted magic must yield None"
    );
}

/// 5. CheckpointWal: CompanionStateSnapshot Pod Packing and Unpacking
#[test]
fn test_adversarial_wal_snapshot_pod_packing_roundtrip() {
    let (wal_path, json_path) = unique_temp_paths("pod_snapshots");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Create 100 distinct companion state snapshots
    let mut snapshots = Vec::with_capacity(100);
    for i in 0..100 {
        let mut snap =
            CompanionStateSnapshot::new(i as u32, (i * 10) as f32, (i * 5) as f32, 1920, 1080);
        snap.vx = (i as f32) * 1.5;
        snap.vy = (i as f32) * -2.0;
        snapshots.push(snap);
    }

    // Serialize to byte buffer
    let raw_bytes = CompanionStateSnapshot::slice_as_bytes(&snapshots).to_vec();
    assert_eq!(raw_bytes.len(), 100 * 64);

    let mut payload = CheckpointPayload::default();
    payload.checkpoint_seq = 500;
    payload.companion_snapshots_bytes = raw_bytes;

    wal.append_wal(&payload).unwrap();

    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap().unwrap();
    assert_eq!(recovered.checkpoint_seq, 500);

    let unpacked = CheckpointWal::unpack_snapshots(&recovered);
    assert_eq!(unpacked.len(), 100);
    for (i, snap) in unpacked.iter().enumerate() {
        assert_eq!(snap.companion_id, i as u32);
        assert_eq!(snap.x, (i * 10) as f32);
        assert_eq!(snap.y, (i * 5) as f32);
        assert_eq!(snap.vx, (i as f32) * 1.5);
        assert_eq!(snap.vy, (i as f32) * -2.0);
    }
}
