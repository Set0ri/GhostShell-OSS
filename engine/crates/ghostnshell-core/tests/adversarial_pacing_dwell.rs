use ghostnshell_core::archetypes::{BehaviorArchetype, PhysicalBehaviorPreset};
use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries};
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;

/// Empirical Challenge 1: Archetype Idle Spectrum Invariant
/// All 8 archetypes must strictly abide by the 4.0s - 15.0s spectrum.
#[test]
fn test_all_8_archetypes_idle_spectrum_invariants() {
    let mut min_spectrum = f32::MAX;
    let mut max_spectrum = f32::MIN;

    for arch in BehaviorArchetype::ALL {
        let (idle_min, idle_max) = arch.idle_duration_range();
        println!(
            "[EMPIRICAL] Archetype {:?}: idle_range = ({:.1}, {:.1})s",
            arch, idle_min, idle_max
        );

        assert!(
            idle_min >= 4.0,
            "Archetype {:?} idle_min {:.2} is below the 4.0s lower bound!",
            arch,
            idle_min
        );
        assert!(
            idle_max <= 15.0,
            "Archetype {:?} idle_max {:.2} exceeds the 15.0s upper bound!",
            arch,
            idle_max
        );
        assert!(
            idle_min < idle_max,
            "Archetype {:?} idle_min >= idle_max",
            arch
        );

        if idle_min < min_spectrum {
            min_spectrum = idle_min;
        }
        if idle_max > max_spectrum {
            max_spectrum = idle_max;
        }
    }

    assert_eq!(
        min_spectrum, 4.0,
        "Lowest idle duration across all archetypes must be 4.0s"
    );
    assert_eq!(
        max_spectrum, 15.0,
        "Highest idle duration across all archetypes must be 15.0s"
    );
}

/// Empirical Challenge 2: scaled_idle_range Lower Bound Clamp Invariant (>= 3.5s)
/// Even with extreme pace multipliers (pace=2.0) and high-kinetic presets,
/// dwell cannot collapse below 3.5s to prevent sub-second fidgeting.
#[test]
fn test_scaled_idle_range_min_clamp_invariant() {
    let bounds = ScreenBoundaries::default();
    let dt = 1.0 / 60.0;

    // Test across all archetypes and physical presets under maximum pace (pace=2.0)
    for arch in BehaviorArchetype::ALL {
        for preset in [
            PhysicalBehaviorPreset::Default,
            PhysicalBehaviorPreset::Active,
            PhysicalBehaviorPreset::Emotional,
            PhysicalBehaviorPreset::Zen,
        ] {
            let mut integrator = KinematicIntegrator::with_behavior(1, arch, preset);
            integrator.pace_multiplier = 2.0; // Extreme double pace

            let mut snap = CompanionStateSnapshot::new(1, 500.0, bounds.max_y, 1920, 1080);
            snap.set_locomotion_state(LocomotionState::Idle);

            // Step fixed time and observe desync target duration
            integrator.step(&mut snap, dt, &bounds);

            let dwell_target = integrator.desync.target_duration;
            println!(
                "[EMPIRICAL] Arch={:?} Preset={:?} pace=2.0 -> target_duration={:.3}s",
                arch, preset, dwell_target
            );

            // Target duration for idle dwell must never fall below 3.5s
            // (Note: desync initial target is initialized from archetype or step)
            // Force transition through Land -> Idle to test scaled_idle_range
            snap.set_locomotion_state(LocomotionState::Land);
            // Advance land timer to 1.50s
            for _ in 0..95 {
                integrator.step(&mut snap, dt, &bounds);
            }
            if snap.locomotion_state_enum() == LocomotionState::Idle {
                let target = integrator.desync.target_duration;
                assert!(
                    target >= 3.5,
                    "Scaled idle target {:.3}s dropped below 3.5s clamp for {:?} with {:?}",
                    target,
                    arch,
                    preset
                );
            }
        }
    }
}

/// Empirical Challenge 3: land_recovery_timer Invariant (holds squash for 1.50s without floor ricochet)
#[test]
fn test_land_recovery_timer_holds_squash_1_50s() {
    let bounds = ScreenBoundaries::default();
    let dt = 1.0 / 60.0; // 16.666ms per step

    let mut integrator = KinematicIntegrator::with_behavior(
        2,
        BehaviorArchetype::Hyperactive,
        PhysicalBehaviorPreset::Active,
    );

    let mut snap = CompanionStateSnapshot::new(2, 500.0, bounds.max_y, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Land);
    snap.set_grounded(true);

    // 1. Check at 0.5s (30 steps): MUST remain in Land
    for step in 1..=30 {
        integrator.step(&mut snap, dt, &bounds);
        assert_eq!(
            snap.locomotion_state_enum(),
            LocomotionState::Land,
            "Ricocheted out of Land at step {} (t={:.3}s)",
            step,
            step as f32 * dt
        );
    }

    // 2. Check at 1.0s (60 steps): MUST remain in Land
    for step in 31..=60 {
        integrator.step(&mut snap, dt, &bounds);
        assert_eq!(
            snap.locomotion_state_enum(),
            LocomotionState::Land,
            "Ricocheted out of Land at step {} (t={:.3}s)",
            step,
            step as f32 * dt
        );
    }

    // 3. Check at 1.48s (89 steps): MUST remain in Land
    for step in 61..=89 {
        integrator.step(&mut snap, dt, &bounds);
        assert_eq!(
            snap.locomotion_state_enum(),
            LocomotionState::Land,
            "Ricocheted out of Land prematurely at step {} (t={:.3}s)",
            step,
            step as f32 * dt
        );
    }

    // 4. Check at 1.55s (93 steps): MUST have completed recovery transition
    for _ in 90..=95 {
        integrator.step(&mut snap, dt, &bounds);
    }

    let recovered_state = snap.locomotion_state_enum();
    println!(
        "[EMPIRICAL] Land recovery state after 1.55s: {:?}",
        recovered_state
    );
    assert_ne!(
        recovered_state,
        LocomotionState::Land,
        "Companion should have transitioned out of Land after 1.50s"
    );
    assert!(
        recovered_state == LocomotionState::Idle || recovered_state == LocomotionState::Walk,
        "Recovered state must be Idle or Walk, got {:?}",
        recovered_state
    );
}

/// Empirical Challenge 4: Preservation of Active Recoil Impulses under Floor Friction
#[test]
fn test_active_recoil_impulse_preservation() {
    let bounds = ScreenBoundaries::default();
    let dt = 1.0 / 60.0;

    let mut integrator = KinematicIntegrator::with_behavior(
        3,
        BehaviorArchetype::StoicWanderer,
        PhysicalBehaviorPreset::Default,
    );

    let mut snap = CompanionStateSnapshot::new(3, 500.0, bounds.max_y, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Idle);
    snap.set_grounded(true);

    // Inject bump recoil impulse: -180.0 px/s
    snap.vx = -180.0;
    snap.set_facing_left(true);

    // Step fixed frame: impulse must NOT be instantly wiped to 0.0 or overwritten
    integrator.step(&mut snap, dt, &bounds);

    println!(
        "[EMPIRICAL] After 1 frame: vx = {:.2} (expected negative and preserved)",
        snap.vx
    );
    assert!(
        snap.vx < -140.0,
        "Recoil velocity was wiped out or damped too violently: vx = {:.2}",
        snap.vx
    );

    // Step across 6 frames (0.1s): recoil remains smoothly decelerating
    for _ in 0..5 {
        integrator.step(&mut snap, dt, &bounds);
    }
    println!("[EMPIRICAL] After 6 frames (0.10s): vx = {:.2}", snap.vx);
    assert!(
        snap.vx < -60.0,
        "Recoil velocity decayed to zero too fast: vx = {:.2}",
        snap.vx
    );
}
