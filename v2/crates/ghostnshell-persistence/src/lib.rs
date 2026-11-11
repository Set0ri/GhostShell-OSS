pub mod ring_buffer;
pub mod settings_cascade;
pub mod stats;
pub mod wal;

pub use ring_buffer::{EngineEvent, SpmcRingBuffer};
pub use settings_cascade::{
    normalize_model_override, CharacterDefaultProfile, ChatAiMode, ChatDisplayMode,
    CompanionSettings, DebouncedSettingsStore, EffectiveSettings, MessageTrigger, PhysicalBehavior,
    PhysicalProfile, SettingCascade, SettingsCascade, SettingsCascadeManager, ShellSettingsProfile,
    SpeechCadence, SystemSettings,
};
pub use stats::{CompanionForagingStats, ForagingStatsManager};
pub use wal::{calculate_crc32, BudgetEscrowEntry, CheckpointPayload, CheckpointWal};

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
        manager.main_shell_id = Some("harry".to_string());
        manager.main_shell_settings.physical_profile =
            SettingCascade::Explicit(PhysicalProfile::Active);

        // Main shell inherits main_shell_settings
        assert_eq!(
            manager.resolve_physical_profile("harry"),
            PhysicalProfile::Active
        );

        // Other shell defaults to system_physical_profile
        assert_eq!(
            manager.resolve_physical_profile("zoro"),
            PhysicalProfile::Balanced
        );

        // Override specific shell
        let custom = CompanionSettings {
            physical_profile: SettingCascade::Explicit(PhysicalProfile::Zen),
            ..Default::default()
        };
        manager
            .per_companion_overrides
            .insert("zoro".to_string(), custom);

        assert_eq!(
            manager.resolve_physical_profile("zoro"),
            PhysicalProfile::Zen
        );
    }

    #[test]
    fn test_foraging_stats_and_leaderboard() {
        let mut manager = ForagingStatsManager::new();
        manager.record_claim("luffy", "meat");
        manager.record_claim("luffy", "meat");
        manager.record_claim("draco", "coin");

        manager.record_scuffle("luffy", &["draco"]);

        assert_eq!(manager.global_total_items, 3);
        assert_eq!(manager.global_fights, 1);

        let lb_items = manager.get_leaderboard_by_items();
        assert_eq!(lb_items[0].companion_id, "luffy");
        assert_eq!(lb_items[0].total_items, 2);
        assert_eq!(lb_items[0].fights_won, 1);

        let lb_fights = manager.get_leaderboard_by_fights();
        assert_eq!(lb_fights[0].companion_id, "luffy");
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
}
