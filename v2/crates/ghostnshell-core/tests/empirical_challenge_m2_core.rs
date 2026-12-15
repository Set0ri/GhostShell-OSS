use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries};
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;

/// 1. Kinematics Jitter Bounds:
///    Verify biological speed jitter strictly remains within [-0.08, +0.08] across 100,000 steps.
#[test]
fn test_challenge_kinematics_jitter_bounds_100k_steps() {
    let mut integrator = KinematicIntegrator::new();
    let dt = 1.0 / 120.0;
    let total_steps = 100_000;

    let mut min_jitter = f32::MAX;
    let mut max_jitter = f32::MIN;
    let mut sum_jitter = 0.0_f64;
    let mut sum_sq_jitter = 0.0_f64;
    let mut violations = 0;

    for step in 0..total_steps {
        let jitter = integrator.biological_speed_jitter();
        if jitter < min_jitter {
            min_jitter = jitter;
        }
        if jitter > max_jitter {
            max_jitter = jitter;
        }
        sum_jitter += jitter as f64;
        sum_sq_jitter += (jitter as f64) * (jitter as f64);

        if !(-0.0800001..=0.0800001).contains(&jitter) {
            violations += 1;
            println!(
                "[VIOLATION] Jitter {} exceeded [-0.08, +0.08] at step {}",
                jitter, step
            );
        }

        // Advance phase identically to step_fixed
        integrator.biological_phase += dt * std::f32::consts::PI;
        if integrator.biological_phase > 6_283.185 {
            integrator.biological_phase -= 6_283.185;
        }
    }

    let mean_jitter = sum_jitter / (total_steps as f64);
    let variance = (sum_sq_jitter / (total_steps as f64)) - (mean_jitter * mean_jitter);
    let std_dev = variance.sqrt();

    assert_eq!(violations, 0, "Speed jitter violated [-0.08, +0.08] bound!");
    assert!(
        min_jitter >= -0.0800001,
        "Min jitter {} broke lower bound -0.08",
        min_jitter
    );
    assert!(
        max_jitter <= 0.0800001,
        "Max jitter {} broke upper bound +0.08",
        max_jitter
    );
    assert!(
        mean_jitter.abs() < 0.005,
        "Drift detected: mean jitter {:.6} drifted from 0.0",
        mean_jitter
    );
    assert!(
        std_dev > 0.02,
        "Speed jitter lacks dynamic biological variance"
    );
}

/// 2. Anti-Moonwalk Facing Reconciliation:
///    Verify that under rapid direction reversals, velocity facing strictly matches rendering flip
///    with 0px backward sliding.
#[test]
fn test_challenge_anti_moonwalk_facing_reconciliation() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    let mut snap = CompanionStateSnapshot::new(1, 960.0, 1080.0, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Walk);
    snap.set_facing_left(false);

    let total_reversals = 2_000;
    let mut backward_slide_events = 0;

    for i in 0..total_reversals {
        // Reverse direction
        snap.set_facing_left(!snap.is_facing_left());
        let facing_left = snap.is_facing_left();
        let prev_x = snap.x;

        // Step fixed
        integrator.step_fixed(&mut snap, dt, &bounds);

        // Verification:
        // When facing left: vx < 0 and x <= prev_x (strictly non-positive displacement)
        // When facing right: vx > 0 and x >= prev_x (strictly non-negative displacement)
        if facing_left {
            assert!(
                snap.vx < 0.0,
                "Iteration {}: Facing left but vx={} > 0 (moonwalk forward!)",
                i,
                snap.vx
            );
            assert!(
                snap.x <= prev_x,
                "Iteration {}: Facing left but position increased! (prev_x={}, new_x={})",
                i,
                prev_x,
                snap.x
            );
            if snap.x > prev_x {
                backward_slide_events += 1;
            }
        } else {
            assert!(
                snap.vx > 0.0,
                "Iteration {}: Facing right but vx={} < 0 (moonwalk backward!)",
                i,
                snap.vx
            );
            assert!(
                snap.x >= prev_x,
                "Iteration {}: Facing right but position decreased! (prev_x={}, new_x={})",
                i,
                prev_x,
                snap.x
            );
            if snap.x < prev_x {
                backward_slide_events += 1;
            }
        }
    }

    assert_eq!(
        backward_slide_events, 0,
        "Detected {} backward sliding moonwalk events across {} reversals",
        backward_slide_events, total_reversals
    );
}
