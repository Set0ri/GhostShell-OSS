use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;
use ghostnshell_persistence::wal::{CheckpointPayload, CheckpointWal};
use std::path::PathBuf;

fn main() {
    let base_dir = std::env::current_dir().unwrap_or_else(|_| PathBuf::from("."));
    let wal_path = base_dir.join("checkpoint.wal");
    let json_path = base_dir.join("PROGRESS_CHECKPOINT.json");

    let mut wal = CheckpointWal::new(&wal_path, &json_path);

    // Initial snapshot of main mascot Aria
    let mut aria = CompanionStateSnapshot::new(1, 960.0, 1080.0, 1920, 1080);
    aria.set_locomotion_state(LocomotionState::Idle);

    let payload = CheckpointPayload {
        checkpoint_seq: 1,
        epoch: 0,
        timestamp_utc: "2026-10-26T23:00:00Z".to_string(),
        latest_git_commit_sha: "afebf371466e020120b59a6889923353dab26213".to_string(),
        completed_milestones: vec!["M1 (Rust Shared Engine & Performance Modes)".to_string()],
        active_tasks: vec![
            "M2 (44-Shell Catalog, Animation Engine & Store)".to_string(),
            "M3 (AI Model Hub, Local Gemma & Budget Mode)".to_string(),
            "M4 (Swarm Behaviors, Floating UI UX & Multimodal)".to_string(),
            "M5 (Settings Cascade, Telemetry Lab & v2+ Hooks)".to_string(),
        ],
        budget_escrow_ledger: vec![],
        companion_snapshots_bytes: aria.as_bytes().to_vec(),
    };

    wal.append_wal(&payload).expect("Failed to append WAL");
    wal.write_atomic_checkpoint_json(&payload)
        .expect("Failed to write PROGRESS_CHECKPOINT.json");

    println!("Successfully initialized checkpoint.wal and PROGRESS_CHECKPOINT.json");
}
