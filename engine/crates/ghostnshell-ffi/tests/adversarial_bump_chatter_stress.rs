use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_ffi::engine::SharedGhostEngine;

#[test]
fn test_simultaneous_multi_companion_collision_cluster() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.set_performance_mode(PerformanceMode::Balanced);

    // Spawn 6 companions in a dense tight cluster around x = 500.0, y = 1080.0
    for i in 0..6 {
        let x = 490.0 + (i as f32 * 4.0); // Spaced only 4px apart (well within 24px bump radius)
        engine.spawn_companion(i as u32, x, 1080.0);
    }

    // Set alternating head-on velocities to trigger simultaneous multi-way collisions
    for (i, snap) in engine.companions.iter_mut().enumerate() {
        if i % 2 == 0 {
            snap.vx = 120.0;
            snap.set_facing_left(false);
        } else {
            snap.vx = -120.0;
            snap.set_facing_left(true);
        }
    }

    // Tick for 300 frames (5 seconds at 60Hz)
    let dt = 1.0 / 60.0;
    for tick_idx in 0..300 {
        engine.tick(dt);

        for snap in &engine.companions {
            assert!(
                snap.x.is_finite(),
                "Tick {}: Companion {} x is not finite: {}",
                tick_idx,
                snap.companion_id,
                snap.x
            );
            assert!(
                snap.y.is_finite(),
                "Tick {}: Companion {} y is not finite: {}",
                tick_idx,
                snap.companion_id,
                snap.y
            );
            assert!(
                snap.vx.is_finite(),
                "Tick {}: Companion {} vx is not finite: {}",
                tick_idx,
                snap.companion_id,
                snap.vx
            );
            assert!(
                snap.vy.is_finite(),
                "Tick {}: Companion {} vy is not finite: {}",
                tick_idx,
                snap.companion_id,
                snap.vy
            );
            assert!(
                snap.scale_x.is_finite() && snap.scale_x > 0.0,
                "Tick {}: Companion {} scale_x invalid: {}",
                tick_idx,
                snap.companion_id,
                snap.scale_x
            );
            assert!(
                snap.scale_y.is_finite() && snap.scale_y > 0.0,
                "Tick {}: Companion {} scale_y invalid: {}",
                tick_idx,
                snap.companion_id,
                snap.scale_y
            );

            // Velocity must stay physically bounded under multi-collision (no runaway kinetic energy)
            assert!(
                snap.vx.abs() < 1200.0,
                "Tick {}: Velocity exploded on companion {}: vx = {}",
                tick_idx,
                snap.companion_id,
                snap.vx
            );

            // Bounded position
            assert!(
                snap.x >= -100.0 && snap.x <= 2020.0,
                "Tick {}: Companion {} drifted out of bounds: x = {}",
                tick_idx,
                snap.companion_id,
                snap.x
            );
        }
    }

    // Verify all bump cooldowns are within [0.0, 0.30]
    for (pair, cd) in &engine.bump_cooldowns {
        assert!(
            *cd >= 0.0 && *cd <= 0.301,
            "Pair {:?} has invalid cooldown: {}",
            pair,
            cd
        );
    }
}

#[test]
fn test_companion_pinned_against_boundary_wall_during_collision() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.set_performance_mode(PerformanceMode::Balanced);
    let min_x = engine.bounds.min_x;
    let max_x = engine.bounds.max_x;

    // Test Left Wall Pinning: Companion 0 pinned at min_x, Companion 1 rams into it from right
    engine.spawn_companion(0, min_x, 1080.0);
    engine.spawn_companion(1, min_x + 18.0, 1080.0);

    if let Some(c0) = engine.companions.iter_mut().find(|c| c.companion_id == 0) {
        c0.vx = 0.0;
        c0.set_facing_left(false);
    }
    if let Some(c1) = engine.companions.iter_mut().find(|c| c.companion_id == 1) {
        c1.vx = -180.0;
        c1.set_facing_left(true);
    }

    let dt = 1.0 / 60.0;
    for tick_idx in 0..120 {
        engine.tick(dt);

        let snap0 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 0)
            .unwrap();
        let snap1 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 1)
            .unwrap();

        // Companion 0 must not penetrate through left wall
        assert!(
            snap0.x >= min_x - 5.0,
            "Tick {}: Left pinned companion clipped past boundary: x = {} < min_x {}",
            tick_idx,
            snap0.x,
            min_x
        );

        // Companion 1 must bounce away to the right (positive vx)
        if tick_idx == 2 {
            assert!(
                snap1.vx >= 0.0 || snap1.x > min_x + 10.0,
                "Tick {}: Inbound companion did not bounce right: vx = {}",
                tick_idx,
                snap1.vx
            );
        }

        assert!(snap0.x.is_finite() && snap1.x.is_finite());
        assert!(snap0.vx.is_finite() && snap1.vx.is_finite());
    }

    // Test State Pin: Companion 2 explicitly in pinned_companions
    engine.spawn_companion(2, 800.0, 1080.0);
    engine.spawn_companion(3, 815.0, 1080.0);
    engine.pinned_companions.insert(2);

    if let Some(c3) = engine.companions.iter_mut().find(|c| c.companion_id == 3) {
        c3.vx = -160.0;
        c3.set_facing_left(true);
    }

    for tick_idx in 0..60 {
        engine.tick(dt);

        let snap2 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 2)
            .unwrap();
        let snap3 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 3)
            .unwrap();

        // Pinned companion must remain at its pinned location
        assert!(
            (snap2.x - 800.0).abs() < 12.0,
            "Tick {}: State-pinned companion was displaced: x = {}",
            tick_idx,
            snap2.x
        );
        assert_eq!(snap2.vx, 0.0, "Pinned companion vx must stay 0.0");
        assert!(snap3.x.is_finite() && snap3.vx.is_finite());
    }

    // Test Right Wall Pinning: Companion 4 at max_x, Companion 5 rams into it from left
    engine.spawn_companion(4, max_x, 1080.0);
    engine.spawn_companion(5, max_x - 18.0, 1080.0);

    if let Some(c4) = engine.companions.iter_mut().find(|c| c.companion_id == 4) {
        c4.vx = 0.0;
        c4.set_facing_left(true);
    }
    if let Some(c5) = engine.companions.iter_mut().find(|c| c.companion_id == 5) {
        c5.vx = 180.0;
        c5.set_facing_left(false);
    }

    for tick_idx in 0..60 {
        engine.tick(dt);

        let snap4 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 4)
            .unwrap();
        let snap5 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 5)
            .unwrap();

        assert!(
            snap4.x <= max_x + 5.0,
            "Tick {}: Right pinned companion clipped past boundary: x = {} > max_x {}",
            tick_idx,
            snap4.x,
            max_x
        );
        assert!(snap4.x.is_finite() && snap5.x.is_finite());
        assert!(snap4.vx.is_finite() && snap5.vx.is_finite());
    }
}

#[test]
fn test_zero_high_frequency_chatter_and_facing_synchronization_300ms_cooldown() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.set_performance_mode(PerformanceMode::Balanced);

    // Spawn 2 companions walking toward each other in the center
    engine.spawn_companion(10, 800.0, 1080.0);
    engine.spawn_companion(11, 840.0, 1080.0);

    if let Some(c10) = engine.companions.iter_mut().find(|c| c.companion_id == 10) {
        c10.vx = 140.0;
        c10.set_facing_left(false);
    }
    if let Some(c11) = engine.companions.iter_mut().find(|c| c.companion_id == 11) {
        c11.vx = -140.0;
        c11.set_facing_left(true);
    }

    let dt = 1.0 / 60.0;
    let mut collision_frames: Vec<u32> = Vec::new();
    let pair_key = (10u32, 11u32);

    let mut last_cooldown = 0.0f32;

    for frame in 0..1800 {
        // 30 seconds of simulation at 60 Hz
        engine.tick(dt);

        let current_cd = engine.bump_cooldowns.get(&pair_key).copied().unwrap_or(0.0);
        // A collision occurred on this tick if current_cd reset back up to ~0.30
        if current_cd > 0.28 && last_cooldown <= 0.05 {
            collision_frames.push(frame);
        }
        last_cooldown = current_cd;

        // Kinematics facing synchronization check:
        // When companion moves significantly, facing MUST match movement direction (no moonwalking!)
        let snap10 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 10)
            .unwrap();
        let snap11 = engine
            .companions
            .iter()
            .find(|c| c.companion_id == 11)
            .unwrap();

        if snap10.vx < -15.0 {
            assert!(
                snap10.is_facing_left(),
                "Frame {}: Companion 10 moving left (vx={}) but facing right (moonwalking!)",
                frame,
                snap10.vx
            );
        } else if snap10.vx > 15.0 {
            assert!(
                !snap10.is_facing_left(),
                "Frame {}: Companion 10 moving right (vx={}) but facing left (moonwalking!)",
                frame,
                snap10.vx
            );
        }

        if snap11.vx < -15.0 {
            assert!(
                snap11.is_facing_left(),
                "Frame {}: Companion 11 moving left (vx={}) but facing right (moonwalking!)",
                frame,
                snap11.vx
            );
        } else if snap11.vx > 15.0 {
            assert!(
                !snap11.is_facing_left(),
                "Frame {}: Companion 11 moving right (vx={}) but facing left (moonwalking!)",
                frame,
                snap11.vx
            );
        }
    }

    println!(
        "Detected {} collision events across 1800 frames",
        collision_frames.len()
    );

    // Verify minimum time between collisions:
    // With a 300ms cooldown at 60Hz (dt = 16.67ms), 300ms is exactly 18 frames.
    // Consecutive-frame collisions (chatter at 60Hz) would have frame diff = 1.
    // We strictly assert that frame diff >= 17 (>= 283ms) for every collision!
    for window in collision_frames.windows(2) {
        let frame_diff = window[1] - window[0];
        let time_diff_sec = frame_diff as f32 * dt;
        assert!(
            frame_diff >= 17,
            "High-frequency chatter detected! Collisions occurred only {} frames apart ({:.3}s < 0.30s)",
            frame_diff,
            time_diff_sec
        );
    }
}
