use ghostnshell_persistence::{
    wal::WAL_MAGIC, CheckpointPayload, CheckpointWal, EngineEvent, SpmcRingBuffer,
};
use std::fs::OpenOptions;
use std::io::{Read, Seek, SeekFrom, Write};

#[test]
fn test_spmc_ring_buffer_high_throughput_wraparound() {
    let mut rb = SpmcRingBuffer::new();
    let total_events: u64 = 50_000;

    let mut fast_consumer_seq = 0;
    let mut fast_events = Vec::new();
    let mut fast_events_total = 0;

    let mut slow_consumer_seq = 0;
    let mut slow_events = Vec::new();

    for i in 1..=total_events {
        let seq = rb.publish(EngineEvent::TelemetryTick {
            tick_duration_us: (i % 500) as u32,
            active_companions: (i % 10) as u32,
        });
        assert_eq!(seq, i);

        // Fast consumer polls every 20 events
        if i % 20 == 0 {
            rb.poll_events(&mut fast_consumer_seq, &mut fast_events);
            fast_events_total += fast_events.len();
            assert_eq!(fast_consumer_seq, i);
            fast_events.clear();
        }

        // Slow consumer polls every 500 events (within 1024 capacity)
        if i % 500 == 0 {
            rb.poll_events(&mut slow_consumer_seq, &mut slow_events);
            assert_eq!(slow_consumer_seq, i);
            slow_events.clear();
        }
    }

    // Verify fast consumer read all 50,000 events without loss
    assert_eq!(fast_events_total, total_events as usize);

    // Lagged consumer starts from 0 after 50,000 events
    let mut lagged_consumer_seq = 0;
    let mut lagged_events = Vec::new();
    rb.poll_events(&mut lagged_consumer_seq, &mut lagged_events);

    // Lagged consumer must be clamped to oldest available (50000 - 1024 = 48976)
    println!(
        "Lagged consumer after 50,000 events: clamped to seq {}, retrieved {} events (capacity=1024)",
        lagged_consumer_seq,
        lagged_events.len()
    );
    assert_eq!(lagged_consumer_seq, total_events);
    assert_eq!(lagged_events.len(), 1024);
}

#[test]
fn test_checkpoint_wal_byte_flip_rejection() {
    let temp_dir = std::env::temp_dir().join("ghostnshell_wal_byte_flip_test");
    let _ = std::fs::remove_dir_all(&temp_dir);
    let _ = std::fs::create_dir_all(&temp_dir);

    let wal_path = temp_dir.join("checkpoint.wal");
    let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");
    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Write Frame 1 (valid)
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "commit_111111".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    // Write Frame 2 (valid)
    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "commit_222222".to_string(),
        completed_milestones: vec!["M1".to_string(), "M2".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p2).unwrap();

    // Write Frame 3 (to be corrupted)
    let p3 = CheckpointPayload {
        checkpoint_seq: 3,
        latest_git_commit_sha: "commit_333333".to_string(),
        completed_milestones: vec!["M1".to_string(), "M2".to_string(), "M3".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p3).unwrap();

    // Corrupt Frame 3 by flipping a byte inside its payload body
    let mut file = OpenOptions::new()
        .read(true)
        .write(true)
        .open(&wal_path)
        .unwrap();
    let file_len = file.metadata().unwrap().len();
    file.seek(SeekFrom::Start(file_len - 5)).unwrap();
    let mut b = [0u8; 1];
    file.read_exact(&mut b).unwrap();
    file.seek(SeekFrom::Start(file_len - 5)).unwrap();
    file.write_all(&[b[0] ^ 0xFF]).unwrap();
    drop(file);

    // Rehydrate: Must reject corrupted Frame 3 and cleanly recover Frame 2
    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some(), "Must recover valid prior frame");
    let rec = recovered.unwrap();
    assert_eq!(
        rec.latest_git_commit_sha, "commit_222222",
        "Must cleanly roll back to last uncorrupted frame (Frame 2)"
    );
    assert_eq!(rec.completed_milestones, vec!["M1", "M2"]);

    let _ = std::fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_checkpoint_wal_truncated_frame_rejection() {
    let temp_dir = std::env::temp_dir().join("ghostnshell_wal_truncated_test");
    let _ = std::fs::remove_dir_all(&temp_dir);
    let _ = std::fs::create_dir_all(&temp_dir);

    let wal_path = temp_dir.join("checkpoint.wal");
    let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");
    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Write Frame 1 (valid)
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "commit_valid_root".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    // Write Frame 2 (valid)
    let p2 = CheckpointPayload {
        checkpoint_seq: 2,
        latest_git_commit_sha: "commit_valid_m2".to_string(),
        completed_milestones: vec!["M1".to_string(), "M2".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p2).unwrap();

    // Append incomplete / torn Frame 3 (only 12 bytes of header + truncated body)
    let mut file = OpenOptions::new().append(true).open(&wal_path).unwrap();
    file.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
    file.write_all(&(500u32).to_le_bytes()).unwrap(); // length says 500 bytes
    file.write_all(&(12345u32).to_le_bytes()).unwrap(); // crc
    file.write_all(&(3u64).to_le_bytes()).unwrap(); // seq
    file.write_all(b"torn partial write... only 30 bytes instead of 500")
        .unwrap();
    drop(file);

    // Rehydrate: Must detect truncated read and cleanly recover Frame 2
    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some());
    let rec = recovered.unwrap();
    assert_eq!(rec.latest_git_commit_sha, "commit_valid_m2");
    assert_eq!(rec.completed_milestones, vec!["M1", "M2"]);

    let _ = std::fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_checkpoint_wal_corrupted_crc32_and_magic() {
    let temp_dir = std::env::temp_dir().join("ghostnshell_wal_crc_magic_test");
    let _ = std::fs::remove_dir_all(&temp_dir);
    let _ = std::fs::create_dir_all(&temp_dir);

    let wal_path = temp_dir.join("checkpoint.wal");
    let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");
    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Frame 1
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "frame_1_clean".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    // Append frame with invalid magic
    let mut file = OpenOptions::new().append(true).open(&wal_path).unwrap();
    let bad_magic: u32 = 0xDEAD_BEEF;
    file.write_all(&bad_magic.to_le_bytes()).unwrap();
    file.write_all(&(100u32).to_le_bytes()).unwrap();
    file.write_all(&(999u32).to_le_bytes()).unwrap();
    file.write_all(&(2u64).to_le_bytes()).unwrap();
    file.write_all(&[0u8; 100]).unwrap();
    drop(file);

    // Rehydrate: Must halt on invalid magic and recover Frame 1
    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some());
    assert_eq!(recovered.unwrap().latest_git_commit_sha, "frame_1_clean");

    let _ = std::fs::remove_dir_all(&temp_dir);
}

#[test]
fn test_checkpoint_wal_oversized_length_rejection() {
    let temp_dir = std::env::temp_dir().join("ghostnshell_wal_oversized_test");
    let _ = std::fs::remove_dir_all(&temp_dir);
    let _ = std::fs::create_dir_all(&temp_dir);

    let wal_path = temp_dir.join("checkpoint.wal");
    let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");
    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Frame 1 (valid)
    let p1 = CheckpointPayload {
        checkpoint_seq: 1,
        latest_git_commit_sha: "frame_1_clean".to_string(),
        completed_milestones: vec!["M1".to_string()],
        ..Default::default()
    };
    wal.append_wal(&p1).unwrap();

    // Append frame with length > 32MB (e.g. 100MB corrupted header)
    let mut file = OpenOptions::new().append(true).open(&wal_path).unwrap();
    file.write_all(&WAL_MAGIC.to_le_bytes()).unwrap();
    let giant_len: u32 = 100 * 1024 * 1024;
    file.write_all(&giant_len.to_le_bytes()).unwrap();
    file.write_all(&(12345u32).to_le_bytes()).unwrap();
    file.write_all(&(2u64).to_le_bytes()).unwrap();
    drop(file);

    // Rehydrate: Must halt on length > 32MB without allocating or panicking, and recover Frame 1
    let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
    let recovered = recovery_wal.rehydrate_from_wal().unwrap();
    assert!(recovered.is_some());
    assert_eq!(recovered.unwrap().latest_git_commit_sha, "frame_1_clean");

    let _ = std::fs::remove_dir_all(&temp_dir);
}
