pub mod profile;
pub mod ring_buffer;
pub mod settings_cascade;
pub mod stats;
pub mod wal;

pub use ring_buffer::{EngineEvent, SpmcRingBuffer};
pub use settings_cascade::{
    normalize_model_override, CharacterDefaultProfile, ChatAiMode, ChatDisplayMode,
    CompanionSettings, ConfigValue, DebouncedSettingsStore, EffectiveSettings, MessageTrigger,
    PersistenceError, PhysicalBehavior, PhysicalProfile, SettingCascade, SettingsCascade,
    SettingsCascadeManager, ShellSettingsProfile, SpeechCadence, SystemSettings,
};
pub use stats::{CompanionForagingStats, ForagingStatsManager};
pub use wal::{
    calculate_crc32, BudgetEscrowEntry, CheckpointPayload, CheckpointWal, PingPongWalManager,
    LEGACY_WAL_MAGIC, WAL_INVALIDATION_SENTINEL, WAL_MAGIC,
};

#[cfg(test)]
mod tests {
    use super::*;
    use ghostnshell_core::snapshot::CompanionStateSnapshot;
    use ghostnshell_core::state::LocomotionState;

    #[test]
    fn test_spmc_ring_buffer_publish_and_poll() {
        let mut rb = SpmcRingBuffer::new();
        rb.publish(EngineEvent::StateChange {
            companion_id: 1,
            old_state: 0,
            new_state: 1,
        });
        rb.publish(EngineEvent::ItemSpawned {
            item_id: 10,
            item_type: 1,
            x: 200.0,
            y: 300.0,
        });

        let mut consumer_seq = 0;
        let mut events = Vec::new();
        rb.poll_events(&mut consumer_seq, &mut events);

        assert_eq!(events.len(), 2);
        assert_eq!(consumer_seq, 2);

        // Subsequent poll should yield 0 new events
        let mut next_events = Vec::new();
        rb.poll_events(&mut consumer_seq, &mut next_events);
        assert!(next_events.is_empty());
    }

    #[test]
    fn test_settings_cascade_three_tier_resolution() {
        let mut manager = SettingsCascadeManager::new();
        manager.system_physical_profile = PhysicalProfile::Balanced;
        manager.main_shell_id = Some("kaori".to_string());
        manager.main_shell_settings.physical_profile =
            SettingCascade::Explicit(PhysicalProfile::Active);

        // Main shell inherits main_shell_settings
        assert_eq!(
            manager.resolve_physical_profile("kaori"),
            PhysicalProfile::Active
        );

        // Other shell defaults to system_physical_profile
        assert_eq!(
            manager.resolve_physical_profile("ignis"),
            PhysicalProfile::Balanced
        );

        // Override specific shell
        let custom = CompanionSettings {
            physical_profile: SettingCascade::Explicit(PhysicalProfile::Zen),
            ..Default::default()
        };
        manager
            .per_companion_overrides
            .insert("ignis".to_string(), custom);

        assert_eq!(
            manager.resolve_physical_profile("ignis"),
            PhysicalProfile::Zen
        );
    }

    #[test]
    fn test_foraging_stats_and_leaderboard() {
        let mut manager = ForagingStatsManager::new();
        manager.record_claim("cyber_ta", "meat");
        manager.record_claim("cyber_ta", "meat");
        manager.record_claim("mentor_ta", "coin");

        manager.record_scuffle("cyber_ta", &["mentor_ta"]);

        assert_eq!(manager.global_total_items, 3);
        assert_eq!(manager.global_fights, 1);

        let lb_items = manager.get_leaderboard_by_items();
        assert_eq!(lb_items[0].companion_id, "cyber_ta");
        assert_eq!(lb_items[0].total_items, 2);
        assert_eq!(lb_items[0].fights_won, 1);

        let lb_fights = manager.get_leaderboard_by_fights();
        assert_eq!(lb_fights[0].companion_id, "cyber_ta");
    }

    #[test]
    fn test_crc32_and_checkpoint_wal_crash_recovery() {
        let temp_dir = std::env::temp_dir().join("ghostnshell_wal_test");
        let _ = std::fs::remove_dir_all(&temp_dir);
        let _ = std::fs::create_dir_all(&temp_dir);

        let wal_path = temp_dir.join("checkpoint.wal");
        let json_path = temp_dir.join("PROGRESS_CHECKPOINT.json");

        let mut wal = CheckpointWal::new(&wal_path, &json_path);

        // Create snapshot to serialize
        let mut snap = CompanionStateSnapshot {
            companion_id: 101,
            ..Default::default()
        };
        snap.set_locomotion_state(LocomotionState::DuelCasting);

        let payload = CheckpointPayload {
            latest_git_commit_sha: "abc123456789".to_string(),
            completed_milestones: vec!["M1".to_string()],
            active_tasks: vec!["M2".to_string()],
            companion_snapshots_bytes: snap.as_bytes().to_vec(),
            ..Default::default()
        };

        // 1. Test append WAL
        let seq = wal.append_wal(&payload).expect("append_wal should succeed");
        assert_eq!(seq, 1);

        // 2. Test atomic json write
        wal.write_atomic_checkpoint_json(&payload)
            .expect("write_atomic should succeed");
        assert!(json_path.exists());

        // 3. Test rehydrate from WAL
        let mut recovery_wal = CheckpointWal::new(&wal_path, &json_path);
        let recovered = recovery_wal
            .rehydrate_from_wal()
            .expect("rehydrate should succeed");
        assert!(recovered.is_some());
        let rec = recovered.unwrap();
        assert_eq!(rec.latest_git_commit_sha, "abc123456789");
        assert_eq!(rec.completed_milestones, vec!["M1"]);

        // 4. Test snapshot unpacking
        let unpacked = CheckpointWal::unpack_snapshots(&rec);
        assert_eq!(unpacked.len(), 1);
        assert_eq!(unpacked[0].companion_id, 101);
        assert_eq!(
            unpacked[0].locomotion_state_enum(),
            LocomotionState::DuelCasting
        );

        // Cleanup
        let _ = std::fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_four_tier_storage_cascade_resolution() {
        let temp_dir = std::env::temp_dir().join("ghostnshell_cascade_test");
        let _ = std::fs::remove_dir_all(&temp_dir);
        let _ = std::fs::create_dir_all(&temp_dir);

        let user_path = temp_dir.join("user_config.json");
        let ws_path = temp_dir.join("project.json");

        let mut cascade = SettingsCascade::new();
        cascade.set_user_config_path(&user_path);
        cascade.set_workspace_config_path(&ws_path);

        // Tier 1: SystemDefault
        let (val1, tier1) = cascade.resolve_with_tier("theme_id").unwrap();
        assert_eq!(val1.as_str().unwrap(), "google_light");
        assert_eq!(tier1, "SystemDefault");

        // Tier 2: GlobalUser
        cascade
            .persist_user(
                "theme_id".to_string(),
                ConfigValue::String("cyberpunk".to_string()),
            )
            .unwrap();
        let (val2, tier2) = cascade.resolve_with_tier("theme_id").unwrap();
        assert_eq!(val2.as_str().unwrap(), "cyberpunk");
        assert_eq!(tier2, "GlobalUser");

        // Tier 3: WorkspaceProject overrides Tier 2
        cascade
            .persist_workspace(
                "theme_id".to_string(),
                ConfigValue::String("neon_noir".to_string()),
            )
            .unwrap();
        let (val3, tier3) = cascade.resolve_with_tier("theme_id").unwrap();
        assert_eq!(val3.as_str().unwrap(), "neon_noir");
        assert_eq!(tier3, "WorkspaceProject");

        // Tier 4: EphemeralSession overrides Tier 3
        cascade.set_ephemeral(
            "theme_id".to_string(),
            ConfigValue::String("vaporwave".to_string()),
        );
        let (val4, tier4) = cascade.resolve_with_tier("theme_id").unwrap();
        assert_eq!(val4.as_str().unwrap(), "vaporwave");
        assert_eq!(tier4, "EphemeralSession");

        // Check persistence roundtrip from disk
        let mut loaded = SettingsCascade::new();
        loaded.set_user_config_path(&user_path);
        loaded.set_workspace_config_path(&ws_path);
        loaded.load_user_config().unwrap();
        loaded.load_workspace_config().unwrap();

        // Workspace project should win over user config on disk
        let (val_disk, tier_disk) = loaded.resolve_with_tier("theme_id").unwrap();
        assert_eq!(val_disk.as_str().unwrap(), "neon_noir");
        assert_eq!(tier_disk, "WorkspaceProject");

        let _ = std::fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_ping_pong_wal_parity_epochs_and_atomic_compaction() {
        let temp_dir = std::env::temp_dir().join("ghostnshell_ping_pong_test");
        let _ = std::fs::remove_dir_all(&temp_dir);
        let _ = std::fs::create_dir_all(&temp_dir);

        let mut pp = PingPongWalManager::new(&temp_dir).expect("Genesis bootstrap should succeed");
        assert_eq!(pp.current_epoch, 0);
        assert_eq!(pp.current_seq, 0);

        // Append to even epoch (wal_0)
        let p1 = CheckpointPayload {
            latest_git_commit_sha: "epoch0_commit1".to_string(),
            completed_milestones: vec!["M1".to_string()],
            ..Default::default()
        };
        let s1 = pp.append(&p1).unwrap();
        assert_eq!(s1, 1);
        assert!(pp.active_wal_path().ends_with("wal_0.wal"));

        // Append second frame
        let p2 = CheckpointPayload {
            latest_git_commit_sha: "epoch0_commit2".to_string(),
            completed_milestones: vec!["M1".to_string(), "M2".to_string()],
            ..Default::default()
        };
        let s2 = pp.append(&p2).unwrap();
        assert_eq!(s2, 2);

        // Trigger compaction: writes ckpt_1.json, invalidates wal_1, truncates wal_1, flips to epoch 1
        pp.checkpoint_and_compact().unwrap();
        assert_eq!(pp.current_epoch, 1);
        assert!(pp.active_wal_path().ends_with("wal_1.wal"));
        assert!(pp.active_checkpoint_path().ends_with("ckpt_1.json"));

        // Append in odd epoch (wal_1)
        let p3 = CheckpointPayload {
            latest_git_commit_sha: "epoch1_commit3".to_string(),
            completed_milestones: vec!["M1".to_string(), "M2".to_string(), "M3".to_string()],
            ..Default::default()
        };
        let s3 = pp.append(&p3).unwrap();
        assert_eq!(s3, 3);

        // Crash recovery rehydration test
        let rehydrated = PingPongWalManager::new(&temp_dir).unwrap();
        assert_eq!(rehydrated.current_epoch, 1);
        assert_eq!(rehydrated.current_seq, 3);
        assert_eq!(
            rehydrated.current_checkpoint.latest_git_commit_sha,
            "epoch1_commit3"
        );

        let _ = std::fs::remove_dir_all(&temp_dir);
    }
}
