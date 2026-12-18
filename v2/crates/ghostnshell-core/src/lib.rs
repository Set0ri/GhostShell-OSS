pub mod archetypes;
pub mod governor;
pub mod group;
pub mod kinematics;
pub mod motion;
pub mod performance;
pub mod snapshot;
pub mod state;

pub use archetypes::{BehaviorArchetype, DesyncTracker, PhysicalBehaviorPreset};
pub use governor::{FeatureEligibilityGovernor, FeatureFlag};
pub use kinematics::{DragHistory, KinematicIntegrator, ScreenBoundaries, SpringDynamics};
pub use performance::PerformanceMode;
pub use snapshot::CompanionStateSnapshot;
pub use state::LocomotionState;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_17_locomotion_states_completeness() {
        assert_eq!(LocomotionState::ALL.len(), 17);
        for state in LocomotionState::ALL {
            let val = state.to_u8();
            assert_eq!(LocomotionState::from_u8(val), Some(state));
            assert!(!state.name().is_empty());
        }
        assert_eq!(LocomotionState::FloorCrawl.to_u8(), 16);
        assert!(LocomotionState::FloorCrawl.is_ground_state());
    }

    #[test]
    fn test_snapshot_cache_line_alignment_and_size() {
        assert_eq!(std::mem::size_of::<CompanionStateSnapshot>(), 64);
        assert_eq!(std::mem::align_of::<CompanionStateSnapshot>(), 64);

        let mut snap = CompanionStateSnapshot {
            companion_id: 42,
            x: 100.0,
            y: 200.0,
            ..Default::default()
        };
        snap.set_locomotion_state(LocomotionState::ForagingDash);
        snap.set_facing_left(true);
        snap.set_dragging(true);

        // Test zero-copy Pod round-trip
        let bytes = snap.as_bytes();
        assert_eq!(bytes.len(), 64);

        let recovered: &CompanionStateSnapshot = bytemuck::from_bytes(bytes);
        assert_eq!(recovered.companion_id, 42);
        assert_eq!(recovered.x, 100.0);
        assert_eq!(recovered.y, 200.0);
        assert_eq!(
            recovered.locomotion_state_enum(),
            LocomotionState::ForagingDash
        );
        assert!(recovered.is_facing_left());
        assert!(recovered.is_dragging());
    }

    #[test]
    fn test_biological_speed_jitter_bounds() {
        let mut integrator = KinematicIntegrator::new();
        for _ in 0..100 {
            let jitter = integrator.biological_speed_jitter();
            assert!(
                (-0.080001..=0.080001).contains(&jitter),
                "Jitter {} out of +/- 8% bounds",
                jitter
            );
            integrator.biological_phase += 0.1;
        }
    }

    #[test]
    fn test_performance_modes_and_budgets() {
        let hp = PerformanceMode::HighestPerformance;
        assert_eq!(hp.physics_hz(), 120);
        assert_eq!(hp.target_fps(), 120);
        assert!(hp.max_tick_budget_ms() <= 0.35);

        let bal = PerformanceMode::Balanced;
        assert_eq!(bal.physics_hz(), 60);
        assert_eq!(bal.target_fps(), 60);
        assert!(bal.max_tick_budget_ms() <= 0.50);

        let hq = PerformanceMode::HighestQuality;
        assert_eq!(hq.physics_hz(), 120);
        assert!(hq.max_tick_budget_ms() <= 0.80);

        let custom = PerformanceMode::Custom {
            target_fps: 144,
            physics_hz: 240,
            max_tick_ms: 0.25,
        };
        assert_eq!(custom.target_fps(), 144);
        assert_eq!(custom.physics_hz(), 240);
        assert_eq!(custom.max_tick_budget_ms(), 0.25);
    }

    #[test]
    fn test_kinematic_integration_and_landing() {
        let mut integrator = KinematicIntegrator::new();
        let bounds = ScreenBoundaries {
            min_x: 0.0,
            max_x: 1000.0,
            min_y: 0.0,
            max_y: 500.0,
        };
        let mut snap = CompanionStateSnapshot::new(1, 100.0, 100.0, 1000, 500);
        snap.set_locomotion_state(LocomotionState::Fall);
        snap.vy = 200.0;

        // Step fixed-timestep integration until ground impact settles all bounces
        for _ in 0..150 {
            integrator.step_fixed(&mut snap, 0.016, &bounds);
        }

        assert_eq!(snap.y, bounds.max_y);
        assert!(snap.is_grounded());
        assert_eq!(snap.locomotion_state_enum(), LocomotionState::Land);
    }

    #[test]
    fn test_drag_and_fling_momentum() {
        let mut integrator = KinematicIntegrator::new();
        let mut snap = CompanionStateSnapshot::default();
        snap.set_dragging(true);
        snap.vx = 150.0;
        snap.vy = -300.0;

        let bounds = ScreenBoundaries::default();
        integrator.step_fixed(&mut snap, 0.016, &bounds);
        integrator.step_fixed(&mut snap, 0.016, &bounds);

        integrator.release_drag(&mut snap, true);
        assert!(!snap.is_dragging());
        assert_eq!(snap.locomotion_state_enum(), LocomotionState::Balloon);
    }

    #[test]
    fn test_8_archetypes_cosmic_float_and_autonomous_transitions() {
        assert_eq!(BehaviorArchetype::ALL.len(), 8);
        assert_eq!(
            BehaviorArchetype::from_id("DYNAMIC_RUSHER"),
            BehaviorArchetype::DynamicRusher
        );
        assert!((BehaviorArchetype::CosmicFloat.gravity_factor() - 0.40).abs() < 1e-6);

        for arch in BehaviorArchetype::ALL {
            assert!(arch.base_speed_factor() > 0.0);
            assert!(arch.climb_speed_factor() > 0.0);
            let (min, max) = arch.idle_duration_range();
            assert!(min < max);
        }

        let mut desync1 = DesyncTracker::new(1, (1.0, 5.0));
        let desync2 = DesyncTracker::new(2, (1.0, 5.0));
        assert_ne!(desync1.target_duration, desync2.target_duration);
        assert!(!desync1.tick(0.5));

        // Verify autonomous recovery out of Idle and Land + wall climbing
        let bounds = ScreenBoundaries {
            min_x: 0.0,
            max_x: 400.0,
            min_y: 0.0,
            max_y: 400.0,
        };
        let mut auto_int = KinematicIntegrator::with_behavior(
            7,
            BehaviorArchetype::TimidCurious,
            PhysicalBehaviorPreset::Active,
        );
        let mut snap = CompanionStateSnapshot::new(7, 200.0, 400.0, 400, 400);
        snap.set_locomotion_state(LocomotionState::Land);
        for _ in 0..120 {
            auto_int.step(&mut snap, 0.016, &bounds);
        }
        assert_ne!(snap.locomotion_state_enum(), LocomotionState::Land);

        let mut saw_climb_or_jump = false;
        for _ in 0..900 {
            auto_int.step(&mut snap, 0.016, &bounds);
            if matches!(
                snap.locomotion_state_enum(),
                LocomotionState::ClimbingWall
                    | LocomotionState::CeilingCrawl
                    | LocomotionState::Jump
                    | LocomotionState::Walk
                    | LocomotionState::Run
            ) {
                saw_climb_or_jump = true;
            }
        }
        assert!(saw_climb_or_jump);
    }

    #[test]
    fn test_feature_eligibility_governor() {
        let mut gov = FeatureEligibilityGovernor::new(PerformanceMode::Balanced);
        assert!(gov.is_eligible(FeatureFlag::DevTelemetryHud));
        assert!(gov.is_eligible(FeatureFlag::StreamingSpeech));

        // Simulate high load over multiple frames to shift moving average
        for _ in 0..50 {
            gov.record_tick_ms(0.49);
        }
        assert!(!gov.is_eligible(FeatureFlag::LiveVisionStream));
    }

    #[test]
    fn test_floor_crawl_balloon_wall_and_safe_dt_invariants() {
        let mut integrator = KinematicIntegrator::new();
        integrator.autonomous_enabled = false;
        let bounds = ScreenBoundaries {
            min_x: 0.0,
            max_x: 1000.0,
            min_y: 0.0,
            max_y: 600.0,
        };

        // 1. FloorCrawl stays grounded, moves at slow pace, and turns at walls
        let mut crawl = CompanionStateSnapshot::new(1, 5.0, 600.0, 1000, 600);
        crawl.set_locomotion_state(LocomotionState::FloorCrawl);
        crawl.set_facing_left(true);
        for _ in 0..20 {
            integrator.step_fixed(&mut crawl, 0.016, &bounds);
        }
        assert_eq!(crawl.locomotion_state_enum(), LocomotionState::FloorCrawl);
        assert!(crawl.is_grounded());
        assert!(!crawl.is_climbing());
        assert!(!crawl.is_facing_left(), "Should turn inward at min_x");

        // 2. Jump/Fall sanitizes NaN dt cleanly and flips facing on wall bounce
        let mut jump = CompanionStateSnapshot::new(2, 2.0, 200.0, 1000, 600);
        jump.set_locomotion_state(LocomotionState::Jump);
        jump.vx = -300.0;
        jump.vy = -100.0;
        jump.set_facing_left(true);
        integrator.step_fixed(&mut jump, f32::NAN, &bounds);
        assert!(jump.x.is_finite() && jump.y.is_finite());

        integrator.step_fixed(&mut jump, 0.016, &bounds);
        assert_eq!(jump.x, bounds.min_x);
        assert!(jump.vx > 0.0);
        assert!(
            !jump.is_facing_left(),
            "Wall bounce should flip facing_left"
        );

        // 3. Balloon always clears lingering climbing flag
        let mut balloon = CompanionStateSnapshot::new(3, 500.0, 100.0, 1000, 600);
        balloon.set_locomotion_state(LocomotionState::Balloon);
        balloon.set_climbing(true);
        integrator.step_fixed(&mut balloon, 0.016, &bounds);
        assert!(!balloon.is_climbing());

        // 4. ClimbingWall clamps flush to nearest wall edge and aligns facing
        let mut climb_right = CompanionStateSnapshot::new(4, 985.0, 400.0, 1000, 600);
        climb_right.set_locomotion_state(LocomotionState::ClimbingWall);
        integrator.step_fixed(&mut climb_right, 0.016, &bounds);
        assert_eq!(climb_right.x, bounds.max_x);
        assert!(!climb_right.is_facing_left());
    }

    #[test]
    fn test_rotation_half_life_framerate_invariance() {
        let bounds = ScreenBoundaries::default();
        let run_decay = |steps: usize, dt: f32| -> f32 {
            let mut integrator = KinematicIntegrator::new();
            integrator.autonomous_enabled = false;
            let mut snap = CompanionStateSnapshot::new(10, 500.0, bounds.max_y, 1920, 1080);
            snap.set_locomotion_state(LocomotionState::Idle);
            snap.rotation = 0.18;
            for _ in 0..steps {
                integrator.step_fixed(&mut snap, dt, &bounds);
            }
            snap.rotation
        };

        // 0.10s total duration at 30Hz (3 steps), 60Hz (6 steps), and 120Hz (12 steps)
        let r30 = run_decay(3, 0.10 / 3.0);
        let r60 = run_decay(6, 0.10 / 6.0);
        let r120 = run_decay(12, 0.10 / 12.0);
        assert!(
            r30 > 0.01 && r30 < 0.10,
            "Unexpected decayed rotation: {}",
            r30
        );
        assert!((r30 - r60).abs() < 1e-4, "30Hz={} vs 60Hz={}", r30, r60);
        assert!((r60 - r120).abs() < 1e-4, "60Hz={} vs 120Hz={}", r60, r120);
    }
}
