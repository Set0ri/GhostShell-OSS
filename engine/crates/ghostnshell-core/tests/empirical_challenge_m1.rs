use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries};
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;
use std::time::Instant;

/// CHALLENGE 1: Adversarial NaN and Infinity Input Sanitization into step_fixed
/// Verify no panic, no crash, and no NaN or Infinity propagation across all states.
#[test]
fn test_challenge_nan_and_infinity_sanitization_all_states() {
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    let adversarial_floats = [
        f32::NAN,
        f32::INFINITY,
        f32::NEG_INFINITY,
        f32::MAX,
        f32::MIN,
        -0.0,
        1e38,
        -1e38,
    ];

    let all_states = [
        LocomotionState::Idle,
        LocomotionState::Walk,
        LocomotionState::Run,
        LocomotionState::Jump,
        LocomotionState::Fall,
        LocomotionState::Land,
        LocomotionState::Sitting,
        LocomotionState::Sleeping,
        LocomotionState::ClimbingWall,
        LocomotionState::CeilingCrawl,
        LocomotionState::Balloon,
        LocomotionState::ForagingDash,
        LocomotionState::MeatFeast,
        LocomotionState::Cheer,
        LocomotionState::DuelCasting,
        LocomotionState::CoupleConverge,
    ];

    let mut tests_run = 0;
    let mut integrator = KinematicIntegrator::new();

    for &state in &all_states {
        for &bad_x in &adversarial_floats {
            for &bad_v in &adversarial_floats {
                let mut snap = CompanionStateSnapshot::new(99, bad_x, bad_x, 1920, 1080);
                snap.set_locomotion_state(state);
                snap.vx = bad_v;
                snap.vy = bad_v;

                // Execute step_fixed - MUST NOT PANIC
                integrator.step_fixed(&mut snap, dt, &bounds);
                tests_run += 1;

                // Strict sanity assertions: NO NaN, NO Inf in snapshot fields
                assert!(
                    snap.x.is_finite(),
                    "snap.x became non-finite ({}) in state {:?} with input x={}, v={}",
                    snap.x,
                    state,
                    bad_x,
                    bad_v
                );
                assert!(
                    snap.y.is_finite(),
                    "snap.y became non-finite ({}) in state {:?} with input y={}, v={}",
                    snap.y,
                    state,
                    bad_x,
                    bad_v
                );
                assert!(
                    snap.vx.is_finite(),
                    "snap.vx became non-finite ({}) in state {:?} with input x={}, v={}",
                    snap.vx,
                    state,
                    bad_x,
                    bad_v
                );
                assert!(
                    snap.vy.is_finite(),
                    "snap.vy became non-finite ({}) in state {:?} with input y={}, v={}",
                    snap.vy,
                    state,
                    bad_x,
                    bad_v
                );
                assert!(
                    snap.scale_x.is_finite(),
                    "snap.scale_x became non-finite ({}) in state {:?}",
                    snap.scale_x,
                    state
                );
                assert!(
                    snap.scale_y.is_finite(),
                    "snap.scale_y became non-finite ({}) in state {:?}",
                    snap.scale_y,
                    state
                );
                assert!(
                    snap.contact_shadow_opacity.is_finite(),
                    "snap.contact_shadow_opacity became non-finite ({}) in state {:?}",
                    snap.contact_shadow_opacity,
                    state
                );
            }
        }
    }

    // Additional check: Dragging state with NaN / Infinity
    for &bad_v in &adversarial_floats {
        let mut snap = CompanionStateSnapshot::new(100, 500.0, 500.0, 1920, 1080);
        snap.set_dragging(true);
        snap.vx = bad_v;
        snap.vy = bad_v;

        integrator.step_fixed(&mut snap, dt, &bounds);
        tests_run += 1;

        assert!(
            snap.vx.is_finite(),
            "Dragging snap.vx must be finite after sanitize"
        );
        assert!(
            snap.vy.is_finite(),
            "Dragging snap.vy must be finite after sanitize"
        );
    }

    println!(
        "[EMPIRICAL CHALLENGE 1] PASS: {} adversarial NaN/Inf state permutations tested. Zero panics, 100% finite sanitization.",
        tests_run
    );
}

/// CHALLENGE 2: Ceiling Clamp under Extreme Upward Velocity (vy < -1000.0)
/// Verify companion stays strictly within bounds [min_y, max_y] and velocity is cleanly reflected upon ceiling impact.
#[test]
fn test_challenge_ceiling_clamp_extreme_upward_velocity() {
    let bounds = ScreenBoundaries::default(); // min_y = 0.0, max_y = 1080.0
    let dt = 1.0 / 120.0;
    let mut integrator = KinematicIntegrator::new();

    let extreme_upward_velocities = [
        -1000.0,
        -1001.0,
        -2500.0,
        -10_000.0,
        -50_000.0,
        -250_000.0,
        -1_000_000.0,
    ];

    // Part 2a: Direct ceiling impact / penetration clamp (single step)
    // Starting at ceiling or within 1 frame distance of ceiling penetration
    let penetration_start_y = [0.0, -10.0, -50.0, 2.0];

    for &vy_in in &extreme_upward_velocities {
        for &start_y in &penetration_start_y {
            let mut snap = CompanionStateSnapshot::new(42, 500.0, start_y, 1920, 1080);
            snap.set_locomotion_state(LocomotionState::Jump);
            snap.vy = vy_in;

            // Step kinematics
            integrator.step_fixed(&mut snap, dt, &bounds);

            // 1. Position must be strictly clamped: y >= min_y (0.0)
            assert!(
                snap.y >= bounds.min_y,
                "Ceiling clamp failed! snap.y ({}) < bounds.min_y ({}) for initial vy={}, start_y={}",
                snap.y,
                bounds.min_y,
                vy_in,
                start_y
            );
            assert!(
                snap.y <= bounds.max_y,
                "Ceiling clamp overshoot! snap.y ({}) > bounds.max_y ({})",
                snap.y,
                bounds.max_y
            );

            // 2. Velocity must be reflected downward (positive vy)
            assert!(
                snap.vy > 0.0,
                "Velocity vy ({}) was not reflected downward for vy_in={}, start_y={}",
                snap.vy,
                vy_in,
                start_y
            );

            // 3. Locomotion state must transition from Jump to Fall because vy > 0.0
            assert_eq!(
                snap.locomotion_state_enum(),
                LocomotionState::Fall,
                "State did not transition to Fall after ceiling bounce"
            );

            // 4. Verify bounce magnitude matches expected bounce_restitution (0.35)
            let vy_intermediate = vy_in + integrator.gravity * dt;
            let expected_rebound_vy = -vy_intermediate * integrator.bounce_restitution;
            let rel_err = ((snap.vy - expected_rebound_vy) / expected_rebound_vy).abs();
            assert!(
                rel_err < 0.01,
                "Rebound velocity {:.2} differs from expected {:.2} by {:.4}%",
                snap.vy,
                expected_rebound_vy,
                rel_err * 100.0
            );
        }
    }

    // Part 2b: Multi-step dynamic trajectory towards ceiling
    // Companion ascends through the air; upon ceiling contact, it MUST NOT escape and MUST reflect.
    // Note: delta_y = v0^2 / (2 * g). For v0 = 1000, max rise is ~510px. So start_y in [10, 50, 200, 400].
    // For v0 >= 1500, max rise is >1100px, reaching from y = 600.
    let test_cases = [
        (-1000.0, 10.0),
        (-1000.0, 50.0),
        (-1000.0, 200.0),
        (-1000.0, 400.0),
        (-1500.0, 600.0),
        (-5000.0, 600.0),
    ];

    for (vy_in, start_y) in test_cases {
        let mut snap = CompanionStateSnapshot::new(43, 500.0, start_y, 1920, 1080);
        snap.set_locomotion_state(LocomotionState::Jump);
        snap.vy = vy_in;

        let mut hit_ceiling = false;
        for _frame in 0..300 {
            integrator.step_fixed(&mut snap, dt, &bounds);

            // Invariant: At every single frame, y must NEVER breach bounds.min_y
            assert!(
                snap.y >= bounds.min_y,
                "Ceiling breached during trajectory! y = {} < min_y = {}",
                snap.y,
                bounds.min_y
            );

            if snap.y == bounds.min_y {
                hit_ceiling = true;
                // Velocity must be reflected downward
                assert!(
                    snap.vy > 0.0,
                    "Velocity at ceiling contact was not reflected: vy = {}",
                    snap.vy
                );
                assert_eq!(
                    snap.locomotion_state_enum(),
                    LocomotionState::Fall,
                    "State at ceiling contact did not transition to Fall"
                );
                break;
            }
        }

        assert!(
            hit_ceiling,
            "Companion with vy_in={} starting at y={} did not reach ceiling within 300 frames",
            vy_in, start_y
        );
    }

    println!(
        "[EMPIRICAL CHALLENGE 2] PASS: Ceiling clamp verified across {} single-step penetration tests (down to vy=-1M px/s) and {} dynamic ascending trajectories. Zero ceiling breaches, 100% velocity reflection.",
        extreme_upward_velocities.len() * penetration_start_y.len(),
        test_cases.len()
    );
}

/// CHALLENGE 3: Wall Jump-Off Impulse Logic
/// Verify climbing hold release, inward & upward impulse, and directional correctness.
#[test]
fn test_challenge_wall_jump_off_impulse_logic() {
    let bounds = ScreenBoundaries::default();
    let dt = 1.0 / 120.0;
    let mut integrator = KinematicIntegrator::new();

    // Case 3a: Left wall climb - facing left (facing the wall)
    // Wall jump-off should push INWARD towards the right (vx > 0) and UPWARD (vy < 0)
    let mut snap_left = CompanionStateSnapshot::new(1, bounds.min_x, 600.0, 1920, 1080);
    snap_left.set_locomotion_state(LocomotionState::ClimbingWall);
    snap_left.set_climbing(true);
    snap_left.set_facing_left(true);

    let push_inward = 320.0;
    let upward_impulse = 480.0;
    integrator.wall_jump_off(&mut snap_left, push_inward, upward_impulse);

    // Assert pre-step impulse assignments
    assert!(
        !snap_left.is_climbing(),
        "wall_jump_off must clear climbing flag"
    );
    assert_eq!(
        snap_left.locomotion_state_enum(),
        LocomotionState::Fall,
        "wall_jump_off must set state to Fall"
    );
    assert_eq!(
        snap_left.vx, push_inward,
        "vx must equal inward impulse speed"
    );
    assert_eq!(
        snap_left.vy, -upward_impulse,
        "vy must be negative upward impulse"
    );

    // Execute step_fixed to verify physical movement into room
    integrator.step_fixed(&mut snap_left, dt, &bounds);
    assert!(
        snap_left.x > bounds.min_x,
        "snap_left.x ({}) must move inward away from left wall ({})",
        snap_left.x,
        bounds.min_x
    );
    assert!(
        snap_left.y < 600.0,
        "snap_left.y ({}) must ascend upward from initial y (600.0)",
        snap_left.y
    );

    // Case 3b: Right wall climb - facing right (facing_left = false)
    // Wall jump-off should push INWARD towards the left (vx < 0) and UPWARD (vy < 0)
    let mut snap_right = CompanionStateSnapshot::new(2, bounds.max_x, 600.0, 1920, 1080);
    snap_right.set_locomotion_state(LocomotionState::ClimbingWall);
    snap_right.set_climbing(true);
    snap_right.set_facing_left(false);

    integrator.wall_jump_off(&mut snap_right, push_inward, upward_impulse);

    assert!(
        !snap_right.is_climbing(),
        "wall_jump_off must clear climbing flag on right wall"
    );
    assert_eq!(
        snap_right.vx, -push_inward,
        "vx must be negative inward towards center"
    );
    assert_eq!(
        snap_right.vy, -upward_impulse,
        "vy must be negative upward impulse"
    );

    integrator.step_fixed(&mut snap_right, dt, &bounds);
    assert!(
        snap_right.x < bounds.max_x,
        "snap_right.x ({}) must move inward away from right wall ({})",
        snap_right.x,
        bounds.max_x
    );
    assert!(
        snap_right.y < 600.0,
        "snap_right.y ({}) must ascend upward from initial y (600.0)",
        snap_right.y
    );

    // Case 3c: Adversarial signed inputs (negative speed / impulse parameters)
    // Should safely use absolute values without inverting intended direction
    let mut snap_neg = CompanionStateSnapshot::new(3, bounds.min_x, 600.0, 1920, 1080);
    snap_neg.set_locomotion_state(LocomotionState::ClimbingWall);
    snap_neg.set_facing_left(true);
    integrator.wall_jump_off(&mut snap_neg, -320.0, -480.0);

    assert_eq!(
        snap_neg.vx, 320.0,
        "Negative speed input must be normalized with .abs()"
    );
    assert_eq!(
        snap_neg.vy, -480.0,
        "Negative impulse input must be normalized with .abs()"
    );

    println!("[EMPIRICAL CHALLENGE 3] PASS: Wall jump-off impulse logic verified on left & right walls and signed parameter resilience.");
}

/// CHALLENGE 4: 100,000 Steps Numerical Stability & Frame Execution Time Benchmark (<0.1ms)
/// Stress test continuous multi-state integration lifecycle over 100,000 steps.
#[test]
fn test_challenge_100k_steps_stability_and_performance_benchmark() {
    let bounds = ScreenBoundaries::default();
    let mode = PerformanceMode::HighestPerformance; // 120 Hz fixed timestep
    let dt = mode.fixed_dt();
    let mut integrator = KinematicIntegrator::new();
    let total_steps = 100_000;

    let mut snap = CompanionStateSnapshot::new(777, 100.0, bounds.max_y, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Walk);

    let mut nan_inf_count = 0;
    let mut out_of_bounds_count = 0;
    let mut cycle_count = 0;

    let mut step_durations_ns = Vec::with_capacity(total_steps);

    // Benchmark loop
    let global_start = Instant::now();

    for step in 0..total_steps {
        // Drive state machine through active lifecycles
        match snap.locomotion_state_enum() {
            LocomotionState::Walk => {
                // When hitting right wall, start climbing
                if snap.x >= bounds.max_x - 1.0 {
                    snap.set_locomotion_state(LocomotionState::ClimbingWall);
                    snap.set_facing_left(false);
                }
            }
            LocomotionState::ClimbingWall => {
                // Midway up wall, 50% chance of wall jump-off
                if snap.y < 500.0 && step % 2 == 0 {
                    integrator.wall_jump_off(&mut snap, 300.0, 400.0);
                }
            }
            LocomotionState::CeilingCrawl => {
                // Drop from ceiling into Fall
                if snap.x < bounds.min_x + 50.0 {
                    snap.set_locomotion_state(LocomotionState::Fall);
                }
            }
            LocomotionState::Land => {
                // Resume Walk after landing
                snap.set_locomotion_state(LocomotionState::Walk);
                cycle_count += 1;
            }
            _ => {}
        }

        let frame_start = Instant::now();
        integrator.step_fixed(&mut snap, dt, &bounds);
        let frame_elapsed = frame_start.elapsed().as_nanos();
        step_durations_ns.push(frame_elapsed);

        // Check for NaN or Infinity
        if !snap.x.is_finite()
            || !snap.y.is_finite()
            || !snap.vx.is_finite()
            || !snap.vy.is_finite()
        {
            nan_inf_count += 1;
        }

        // Check bounds compliance (allowing epsilon 0.001)
        if snap.x < bounds.min_x - 0.001
            || snap.x > bounds.max_x + 0.001
            || snap.y < bounds.min_y - 0.001
            || snap.y > bounds.max_y + 0.001
        {
            out_of_bounds_count += 1;
        }
    }

    let global_elapsed = global_start.elapsed();

    // Calculate latency metrics
    step_durations_ns.sort_unstable();
    let total_ns: u128 = step_durations_ns.iter().sum();
    let mean_ns = (total_ns as f64) / (total_steps as f64);
    let mean_us = mean_ns / 1000.0;
    let mean_ms = mean_us / 1000.0;

    let min_us = (step_durations_ns[0] as f64) / 1000.0;
    let p50_us = (step_durations_ns[total_steps / 2] as f64) / 1000.0;
    let p95_us = (step_durations_ns[(total_steps * 95) / 100] as f64) / 1000.0;
    let p99_us = (step_durations_ns[(total_steps * 99) / 100] as f64) / 1000.0;
    let max_us = (*step_durations_ns.last().unwrap() as f64) / 1000.0;
    let max_ms = max_us / 1000.0;

    println!("============================================================");
    println!("EMPIRICAL CHALLENGE 4: 100,000 STEPS KINEMATIC STRESS BENCHMARK");
    println!("Total Steps Executed: {}", total_steps);
    println!(
        "Total Wall-Climb/Jump/Land Lifecycles Completed: {}",
        cycle_count
    );
    println!("Total Wall-Clock Time: {:?}", global_elapsed);
    println!("NaN / Infinity Anomaly Count: {}", nan_inf_count);
    println!("Out-of-Bounds Violations Count: {}", out_of_bounds_count);
    println!("------------------------------------------------------------");
    println!("PER-FRAME EXECUTION TIMING METRICS:");
    println!("  Target Budget: < 0.1000 ms (100.00 µs)");
    println!("  Mean Frame Time: {:.6} ms ({:.3} µs)", mean_ms, mean_us);
    println!("  Min Frame Time: {:.3} µs", min_us);
    println!("  P50 Frame Time: {:.3} µs", p50_us);
    println!("  P95 Frame Time: {:.3} µs", p95_us);
    println!("  P99 Frame Time: {:.3} µs", p99_us);
    println!("  Max Frame Time: {:.6} ms ({:.3} µs)", max_ms, max_us);
    println!("  Speedup vs 0.1ms Budget: {:.1}x headroom", 0.1 / mean_ms);
    println!("============================================================");

    // Numerical stability assertions
    assert_eq!(
        nan_inf_count, 0,
        "Numerical instability detected: NaN/Inf produced during 100k steps"
    );
    assert_eq!(
        out_of_bounds_count, 0,
        "Boundary violation detected: position left screen bounds"
    );

    // Frame execution budget assertion: must be < 0.1 ms (100 µs)
    assert!(
        mean_ms < 0.1,
        "FAILED: Mean frame execution time {:.4}ms exceeded 0.1ms budget limit!",
        mean_ms
    );
    assert!(
        p99_us < 100.0,
        "FAILED: P99 frame execution time {:.2}µs exceeded 100µs limit!",
        p99_us
    );
}
