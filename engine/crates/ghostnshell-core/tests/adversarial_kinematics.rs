use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries};
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;
use std::time::Instant;

/// Adversarial Test 1: NaN and Infinity Velocity and Position Robustness
#[test]
fn test_adversarial_nan_and_infinity_inputs() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    // Case 1a: NaN velocity in Fall state
    let mut snap_nan_v = CompanionStateSnapshot::new(1, 500.0, 500.0, 1920, 1080);
    snap_nan_v.set_locomotion_state(LocomotionState::Fall);
    snap_nan_v.vx = f32::NAN;
    snap_nan_v.vy = f32::NAN;

    integrator.step_fixed(&mut snap_nan_v, dt, &bounds);
    let vx_is_nan = snap_nan_v.vx.is_nan();
    let vy_is_nan = snap_nan_v.vy.is_nan();
    let x_is_nan = snap_nan_v.x.is_nan();
    let y_is_nan = snap_nan_v.y.is_nan();

    println!(
        "[EMPIRICAL FINDING] NaN velocity input test: vx_is_nan={}, vy_is_nan={}, x_is_nan={}, y_is_nan={}",
        vx_is_nan, vy_is_nan, x_is_nan, y_is_nan
    );
    assert!(!vx_is_nan, "vx must be sanitized from NaN");
    assert!(!vy_is_nan, "vy must be sanitized from NaN");
    assert!(!x_is_nan, "x must be sanitized from NaN");
    assert!(!y_is_nan, "y must be sanitized from NaN");

    // Case 1b: Infinity velocity in Fall state
    let mut snap_inf_v = CompanionStateSnapshot::new(2, 500.0, 500.0, 1920, 1080);
    snap_inf_v.set_locomotion_state(LocomotionState::Fall);
    snap_inf_v.vx = f32::INFINITY;
    snap_inf_v.vy = f32::INFINITY;

    integrator.step_fixed(&mut snap_inf_v, dt, &bounds);
    let vx_inf_result_nan = snap_inf_v.vx.is_nan();
    println!(
        "[EMPIRICAL FINDING] Infinity velocity test: vx became NaN due to Inf - Inf*air_resistance: {}",
        vx_inf_result_nan
    );
    assert!(
        !vx_inf_result_nan && !snap_inf_v.vx.is_infinite(),
        "vx must be sanitized from Inf"
    );

    // Case 1c: NaN position input in Walk state
    let mut snap_nan_x = CompanionStateSnapshot::new(3, f32::NAN, 1080.0, 1920, 1080);
    snap_nan_x.set_locomotion_state(LocomotionState::Walk);
    integrator.step_fixed(&mut snap_nan_x, dt, &bounds);
    println!(
        "[EMPIRICAL FINDING] NaN x position input test: x stays NaN: {}",
        snap_nan_x.x.is_nan()
    );
    assert!(
        !snap_nan_x.x.is_nan(),
        "x position must be sanitized from NaN to min_x"
    );
}

/// Adversarial Test 2: Extreme Off-Screen Boundary Collisions and Ceiling Escape
#[test]
fn test_extreme_boundary_collisions_and_ceiling_escape() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    // Case 2a: Extreme left off-screen in Walk state
    let mut snap = CompanionStateSnapshot::new(10, -50000.0, 1080.0, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Walk);
    snap.set_facing_left(true);
    integrator.step_fixed(&mut snap, dt, &bounds);
    assert_eq!(
        snap.x, bounds.min_x,
        "Left off-screen Walk did not clamp to min_x"
    );
    assert!(
        !snap.is_facing_left(),
        "Did not turn right after hitting left wall"
    );

    // Case 2b: Extreme right off-screen in Walk state
    let mut snap_right = CompanionStateSnapshot::new(11, 50000.0, 1080.0, 1920, 1080);
    snap_right.set_locomotion_state(LocomotionState::Walk);
    snap_right.set_facing_left(false);
    integrator.step_fixed(&mut snap_right, dt, &bounds);
    assert_eq!(
        snap_right.x, bounds.max_x,
        "Right off-screen Walk did not clamp to max_x"
    );
    assert!(
        snap_right.is_facing_left(),
        "Did not turn left after hitting right wall"
    );

    // Case 2c: Extreme upward velocity escaping ceiling in Jump state
    let mut snap_up = CompanionStateSnapshot::new(12, 500.0, 100.0, 1920, 1080);
    snap_up.set_locomotion_state(LocomotionState::Jump);
    snap_up.vy = -5000.0; // high upward velocity
    integrator.step_fixed(&mut snap_up, dt, &bounds);
    let escaped_ceiling = snap_up.y < bounds.min_y;
    println!(
        "[EMPIRICAL FINDING] Jump upward velocity ceiling escape: y = {}, bounds.min_y = {}, escaped = {}",
        snap_up.y, bounds.min_y, escaped_ceiling
    );
    assert!(
        !escaped_ceiling,
        "Ceiling clamp must prevent escaping above bounds.min_y"
    );

    // Case 2d: Direct ceiling boundary penetration clamp
    let mut snap_ceiling_penetrate = CompanionStateSnapshot::new(13, 500.0, 5.0, 1920, 1080);
    snap_ceiling_penetrate.set_locomotion_state(LocomotionState::Jump);
    snap_ceiling_penetrate.vy = -5000.0;
    integrator.step_fixed(&mut snap_ceiling_penetrate, dt, &bounds);
    assert_eq!(
        snap_ceiling_penetrate.y, bounds.min_y,
        "Ceiling clamp must hold companion at bounds.min_y"
    );
}

/// Adversarial Test 3: Biological Speed Jitter Bounds & Drift Verification across 100,000 steps
#[test]
fn test_speed_jitter_bounds_and_drift_100k_steps() {
    let mut integrator = KinematicIntegrator::new();
    let dt = 1.0 / 120.0; // 120 Hz fixed timestep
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

        if !(-0.080001..=0.080001).contains(&jitter) {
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

    println!("==================================================");
    println!("BIOLOGICAL SPEED JITTER EMPIRICAL METRICS (100k steps)");
    println!("Total steps: {}", total_steps);
    println!("Min jitter observed: {:.6}", min_jitter);
    println!("Max jitter observed: {:.6}", max_jitter);
    println!("Mean jitter: {:.8}", mean_jitter);
    println!("Std dev: {:.6}", std_dev);
    println!("Bound violations count: {}", violations);
    println!(
        "Biological phase after 100k steps: {:.4}",
        integrator.biological_phase
    );
    println!("==================================================");

    assert_eq!(violations, 0, "Speed jitter violated [-0.08, +0.08] bound!");
    assert!(
        min_jitter >= -0.080001,
        "Min jitter {} broke lower bound -0.08",
        min_jitter
    );
    assert!(
        max_jitter <= 0.080001,
        "Max jitter {} broke upper bound +0.08",
        max_jitter
    );
    assert!(
        mean_jitter.abs() < 0.005,
        "Drift detected: mean jitter {:.6} deviated significantly from 0.0",
        mean_jitter
    );
}

/// Adversarial Test 4: High-Velocity Wall Collisions and Jump-Off Transitions
#[test]
fn test_high_velocity_wall_collisions_and_jump_off() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    // Case 4a: Extreme rightward velocity wall collision (vx = +25,000.0)
    let mut snap = CompanionStateSnapshot::new(20, 1800.0, 500.0, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Fall);
    snap.vx = 25000.0;
    snap.vy = 0.0;

    integrator.step_fixed(&mut snap, dt, &bounds);

    println!(
        "[EMPIRICAL FINDING] High-velocity right wall collision: x = {}, vx = {}, scale_x = {}, scale_y = {}",
        snap.x, snap.vx, snap.scale_x, snap.scale_y
    );
    assert_eq!(
        snap.x, bounds.max_x,
        "Wall collision did not clamp to max_x"
    );
    assert!(
        snap.vx < 0.0,
        "Velocity vx was not inverted towards interior"
    );
    let expected_rebound = -25000.0 * (1.0 - 0.15 * dt) * integrator.bounce_restitution;
    let diff = (snap.vx - expected_rebound).abs();
    println!(
        "Expected rebound vx: {:.2}, actual vx: {:.2}, diff: {:.4}",
        expected_rebound, snap.vx, diff
    );

    // Case 4b: Extreme leftward velocity wall collision (vx = -25,000.0)
    let mut snap_left = CompanionStateSnapshot::new(21, 100.0, 500.0, 1920, 1080);
    snap_left.set_locomotion_state(LocomotionState::Fall);
    snap_left.vx = -25000.0;
    snap_left.vy = 0.0;

    integrator.step_fixed(&mut snap_left, dt, &bounds);
    assert_eq!(
        snap_left.x, bounds.min_x,
        "Wall collision did not clamp to min_x"
    );
    assert!(
        snap_left.vx > 0.0,
        "Velocity vx was not inverted towards interior"
    );

    // Case 4c: Climbing wall ascending and transition to CeilingCrawl
    let mut snap_climb = CompanionStateSnapshot::new(22, 0.0, 50.0, 1920, 1080);
    snap_climb.set_locomotion_state(LocomotionState::ClimbingWall);
    integrator.step_fixed(&mut snap_climb, dt, &bounds);
    assert!(
        snap_climb.is_climbing(),
        "Companion should have climbing flag set"
    );

    // Advance climbing until ceiling hit
    for _ in 0..150 {
        integrator.step_fixed(&mut snap_climb, dt, &bounds);
        if snap_climb.y <= bounds.min_y {
            break;
        }
    }
    assert_eq!(
        snap_climb.y, bounds.min_y,
        "Climber did not reach ceiling bounds.min_y"
    );
    assert_eq!(
        snap_climb.locomotion_state_enum(),
        LocomotionState::CeilingCrawl,
        "Climber did not transition to CeilingCrawl upon reaching ceiling"
    );

    // Case 4d: Wall jump-off transition verification
    // Audit whether `wall_jump_off` transition is supported in state machine
    let can_climb_to_jump = LocomotionState::ClimbingWall.can_transition_to(LocomotionState::Jump);
    let can_climb_to_fall = LocomotionState::ClimbingWall.can_transition_to(LocomotionState::Fall);
    let can_climb_to_balloon =
        LocomotionState::ClimbingWall.can_transition_to(LocomotionState::Balloon);

    println!(
        "[EMPIRICAL FINDING] State transition permissions from ClimbingWall: Jump={}, Fall={}, Balloon={}",
        can_climb_to_jump, can_climb_to_fall, can_climb_to_balloon
    );
    assert!(can_climb_to_jump);
    assert!(can_climb_to_fall);
    assert!(can_climb_to_balloon);

    // Wall jump-off impulse via wall_jump_off method
    let mut snap_walljump = CompanionStateSnapshot::new(23, 0.0, 600.0, 1920, 1080);
    snap_walljump.set_locomotion_state(LocomotionState::ClimbingWall);
    snap_walljump.set_climbing(true);
    snap_walljump.set_facing_left(true);

    // Inward impulse (pushing away from left wall into room: vx > 0, vy < 0 upward)
    let jump_speed = 330.0; // px/s
    let jump_force = 420.0; // px/s
    integrator.wall_jump_off(&mut snap_walljump, jump_speed, jump_force);

    integrator.step_fixed(&mut snap_walljump, dt, &bounds);
    assert!(
        snap_walljump.x > bounds.min_x,
        "Wall jump-off should move inward into the room"
    );
    assert!(
        !snap_walljump.is_climbing(),
        "Wall jump-off must clear climbing flag"
    );
}

/// Adversarial Test 5: Frame Budget Stress Testing (10, 50, and 100 Companions under HighestPerformance)
#[test]
fn test_frame_budget_10_50_100_companions_highest_performance() {
    let mode = PerformanceMode::HighestPerformance; // 120 Hz, max tick budget <= 0.35ms (350 µs)
    let budget_ms = mode.max_tick_budget_ms();
    let budget_us = budget_ms * 1000.0;
    let bounds = ScreenBoundaries::default();
    let dt = mode.fixed_dt();
    let num_warmup_frames = 500;
    let num_measurement_frames = 5_000;

    for companion_count in [10, 50, 100] {
        let mut integrators: Vec<KinematicIntegrator> = (0..companion_count)
            .map(|_| KinematicIntegrator::new())
            .collect();
        let mut companions: Vec<CompanionStateSnapshot> = (0..companion_count)
            .map(|i| {
                let mut snap = CompanionStateSnapshot::new(
                    i as u32,
                    (100 + (i * 15)) as f32,
                    500.0,
                    1920,
                    1080,
                );
                // Mix states across companions
                match i % 5 {
                    0 => snap.set_locomotion_state(LocomotionState::Walk),
                    1 => snap.set_locomotion_state(LocomotionState::Run),
                    2 => snap.set_locomotion_state(LocomotionState::Jump),
                    3 => snap.set_locomotion_state(LocomotionState::Fall),
                    _ => snap.set_locomotion_state(LocomotionState::Balloon),
                }
                snap
            })
            .collect();

        // Warmup
        for _ in 0..num_warmup_frames {
            for (snap, integrator) in companions.iter_mut().zip(integrators.iter_mut()) {
                integrator.step_fixed(snap, dt, &bounds);
            }
        }

        // Measurement
        let mut frame_durations_ns = Vec::with_capacity(num_measurement_frames);
        for _ in 0..num_measurement_frames {
            let start = Instant::now();
            for (snap, integrator) in companions.iter_mut().zip(integrators.iter_mut()) {
                integrator.step_fixed(snap, dt, &bounds);
            }
            let elapsed = start.elapsed();
            frame_durations_ns.push(elapsed.as_nanos());
        }

        frame_durations_ns.sort_unstable();
        let total_ns: u128 = frame_durations_ns.iter().sum();
        let mean_us = (total_ns as f64) / (num_measurement_frames as f64) / 1000.0;
        let min_us = (frame_durations_ns[0] as f64) / 1000.0;
        let max_us = (*frame_durations_ns.last().unwrap() as f64) / 1000.0;
        let p50_us = (frame_durations_ns[num_measurement_frames / 2] as f64) / 1000.0;
        let p95_us = (frame_durations_ns[(num_measurement_frames * 95) / 100] as f64) / 1000.0;
        let p99_us = (frame_durations_ns[(num_measurement_frames * 99) / 100] as f64) / 1000.0;

        let mean_ms = mean_us / 1000.0;
        let max_ms = max_us / 1000.0;

        println!("--------------------------------------------------");
        println!(
            "FRAME BUDGET BENCHMARK: {} COMPANIONS (HighestPerformance 120Hz)",
            companion_count
        );
        println!(
            "Target budget: <= {:.3} ms ({:.1} µs)",
            budget_ms, budget_us
        );
        println!("Mean tick time: {:.4} ms ({:.2} µs)", mean_ms, mean_us);
        println!("Min tick time: {:.2} µs", min_us);
        println!("P50 tick time: {:.2} µs", p50_us);
        println!("P95 tick time: {:.2} µs", p95_us);
        println!("P99 tick time: {:.2} µs", p99_us);
        println!("Max tick time: {:.4} ms ({:.2} µs)", max_ms, max_us);
        let budget_headroom_pct = ((budget_ms as f64 - mean_ms) / budget_ms as f64) * 100.0;
        println!("Budget headroom: {:.2}%", budget_headroom_pct);
        println!("--------------------------------------------------");

        assert!(
            mean_ms <= budget_ms as f64,
            "Cohort {} companions exceeded tick budget! Mean {:.4}ms > {:.3}ms",
            companion_count,
            mean_ms,
            budget_ms
        );
    }
}
