//! Anti-moonwalk regression: a sprite must never visibly travel opposite to the way it faces.
//!
//! The hosts account for each sprite’s authored orientation when mirroring from
//! `facing_left`, so any sustained mismatch between `facing_left` and real horizontal motion
//! renders as a character walking backwards.

use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::LocomotionState;
use ghostnshell_ffi::engine::SharedGhostEngine;

const SHELLS: [&str; 12] = [
    "luffy_24fps",
    "zoro",
    "nami",
    "sanji",
    "harry",
    "draco_24fps",
    "aria",
    "rei_ayanami_24fps",
    "antigravity",
    "gojo",
    "jinx",
    "vi",
];

fn is_moving_state(s: LocomotionState) -> bool {
    matches!(
        s,
        LocomotionState::Walk
            | LocomotionState::Run
            | LocomotionState::Jump
            | LocomotionState::Fall
            | LocomotionState::Land
            | LocomotionState::CeilingCrawl
            | LocomotionState::Balloon
            | LocomotionState::ForagingDash
            | LocomotionState::FloorCrawl
    )
}

/// Counts mismatches that persist >= 3 consecutive 60 Hz frames (what a human can see).
fn visible_moonwalk_events(engine: &mut SharedGhostEngine, seconds: f32) -> (usize, usize) {
    let dt = 1.0 / 60.0;
    let mut prev: Vec<(u32, f32)> = engine
        .companions
        .iter()
        .map(|c| (c.companion_id, c.x))
        .collect();
    let mut streak = std::collections::HashMap::<u32, u32>::new();
    let (mut events, mut moving_frames) = (0usize, 0usize);
    for _ in 0..(seconds * 60.0) as usize {
        engine.tick(dt);
        for c in &engine.companions {
            let id = c.companion_id;
            let x0 = prev.iter().find(|(pid, _)| *pid == id).map(|(_, x)| *x);
            let s = streak.entry(id).or_insert(0);
            match x0 {
                Some(x0)
                    if is_moving_state(c.locomotion_state_enum())
                        && ((c.x - x0) / dt).abs() > 12.0 =>
                {
                    moving_frames += 1;
                    if c.is_facing_left() != (c.x < x0) {
                        *s += 1;
                        if *s == 3 {
                            events += 1;
                        }
                    } else {
                        *s = 0;
                    }
                }
                _ => *s = 0,
            }
        }
        prev = engine
            .companions
            .iter()
            .map(|c| (c.companion_id, c.x))
            .collect();
    }
    (events, moving_frames)
}

#[test]
fn crowd_of_twelve_never_visibly_moonwalks() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.set_performance_mode(PerformanceMode::Balanced);
    for (i, sid) in SHELLS.iter().enumerate() {
        engine.spawn_companion_with_shell(i as u32 + 1, sid, 160.0 + i as f32 * 140.0, 1080.0);
    }
    let (events, moving) = visible_moonwalk_events(&mut engine, 45.0);
    assert!(
        moving > 2_000,
        "simulation must produce real locomotion (got {moving} moving frames)"
    );
    assert_eq!(
        events, 0,
        "visible moonwalk events detected across {moving} moving frames"
    );
}

#[test]
fn bump_recoil_and_conflicting_writes_are_reconciled() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.spawn_companion_with_shell(1, "zoro", 600.0, 1080.0);
    // Adversarial: walking right while a subsystem claims it faces left.
    {
        let c = &mut engine.companions[0];
        c.set_locomotion_state(LocomotionState::Fall);
        c.set_grounded(false);
        c.y = 700.0;
        c.vx = 260.0;
        c.set_facing_left(true);
    }
    engine.tick(1.0 / 60.0);
    let c = &engine.companions[0];
    assert!(c.x > 600.0, "airborne companion should drift right");
    assert!(
        !c.is_facing_left(),
        "facing must follow real rightward motion after one tick"
    );
}

#[test]
fn floor_crawl_and_wall_climb_facing_stay_synchronized() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    engine.spawn_companion_with_shell(1, "aria", 400.0, 1080.0);
    {
        let c = &mut engine.companions[0];
        c.set_locomotion_state(LocomotionState::FloorCrawl);
        c.set_facing_left(false);
        c.vx = 64.0;
    }
    engine.tick(1.0 / 60.0);
    let c = &engine.companions[0];
    assert!(c.x > 400.0, "FloorCrawl right should move rightward");
    assert!(!c.is_facing_left(), "FloorCrawl facing must match velocity");
    assert_eq!(c.locomotion_state_enum(), LocomotionState::FloorCrawl);
    assert!(c.total_frames > 0);

    // Right wall climb stays flush to max_x and faces right wall (facing_left == false)
    {
        let c = &mut engine.companions[0];
        c.x = engine.bounds.max_x - 2.0;
        c.y = 500.0;
        c.set_locomotion_state(LocomotionState::ClimbingWall);
    }
    engine.tick(1.0 / 60.0);
    let c = &engine.companions[0];
    assert_eq!(c.x, engine.bounds.max_x);
    assert!(!c.is_facing_left());
    assert!(c.is_climbing());
}

#[test]
fn wall_contact_preserves_the_outgoing_heading() {
    let mut engine = SharedGhostEngine::new(900, 540);
    engine.spawn_companion_with_shell(1, "ignis", 1.0, 540.0);
    engine.integrators.get_mut(&1).unwrap().autonomous_enabled = false;
    for left in [true, false] {
        for state in [
            LocomotionState::Walk,
            LocomotionState::FloorCrawl,
            LocomotionState::CeilingCrawl,
        ] {
            let c = &mut engine.companions[0];
            c.x = if left { 0.6 } else { 899.4 };
            c.set_facing_left(left);
            c.set_locomotion_state(state);
            engine.tick(1.0 / 60.0);
            let c = &engine.companions[0];
            assert_eq!(c.is_facing_left(), !left);
            assert_eq!(c.vx > 0.0, left);
            engine.tick(1.0 / 60.0);
            assert!((0.0..900.0).contains(&engine.companions[0].x));
            assert!(engine.companions[0].x > 0.0);
        }
    }
}

#[test]
fn sprint_and_twin_dash_do_not_require_an_item() {
    for left in [false, true] {
        for twins in [false, true] {
            let mut engine = SharedGhostEngine::new(1200, 540);
            let shells = if twins {
                ["orbi_pink", "orbi_navy"]
            } else {
                ["aria", "ignis"]
            };
            let x = if left { 880.0 } else { 200.0 };
            for (idx, shell) in shells.iter().enumerate() {
                let id = idx as u32 + 1;
                engine.spawn_companion_with_shell(id, shell, x + 80.0 * idx as f32, 540.0);
                engine.set_companion_size_scale(id, 0.75);
            }
            if twins {
                engine
                    .trigger_orbi_group_interaction(Some("orbi_sync_dash"))
                    .unwrap();
            } else {
                engine
                    .trigger_generic_group_behavior(Some("group_race"))
                    .unwrap();
            }
            let before = engine.companions.clone();
            for _ in 0..36 {
                engine.tick(1.0 / 60.0);
            }
            for (c, start) in engine.companions.iter().zip(before.iter()) {
                assert_eq!(c.is_facing_left(), left);
                assert_eq!(c.x < start.x, left);
                assert!((c.x - start.x).abs() > 100.0);
                assert!((c.scale_x - 0.75).abs() < 0.05);
            }
            if twins {
                let gap = (engine.companions[0].x - engine.companions[1].x).abs();
                assert!((gap - 64.0).abs() < 0.01);
            }
        }
    }
}

#[test]
fn twins_cross_in_orbit_then_return_to_the_floor() {
    let mut engine = SharedGhostEngine::new(720, 360);
    engine.spawn_companion_with_shell(1, "orbi_pink", 250.0, 360.0);
    engine.spawn_companion_with_shell(2, "orbi_navy", 390.0, 360.0);
    engine
        .trigger_orbi_group_interaction(Some("orbi_binary_orbit"))
        .unwrap();
    let mut crossed = false;
    for _ in 0..195 {
        engine.tick(1.0 / 60.0);
        let a = &engine.companions[0];
        let b = &engine.companions[1];
        crossed |= a.x > b.x;
        assert!((a.x - b.x).hypot(a.y - b.y) > 55.0);
        for c in [a, b] {
            assert!((0.0..=360.0).contains(&c.y));
        }
    }
    assert!(crossed);
    assert!(engine.companions.iter().all(|c| c.is_grounded()));
}

#[test]
fn rivals_wait_their_turn_and_land_beyond_the_line() {
    for width in [320, 960] {
        for left in [true, false] {
            let mut engine = SharedGhostEngine::new(width, 360);
            for (i, shell) in ["ignis", "vesper", "kaori"].iter().enumerate() {
                let x = if left { width as f32 - 140.0 } else { 40.0 };
                engine.spawn_companion_with_shell(i as u32 + 1, shell, x + i as f32 * 45.0, 360.0);
            }
            engine
                .trigger_generic_group_behavior(Some("group_leapfrog"))
                .unwrap();
            for _ in 0..3 {
                let start = engine.companions.clone();
                let moving = start.iter().position(|c| !c.is_grounded()).unwrap();
                for _ in 0..19 {
                    engine.tick(0.05);
                }
                let landed = &engine.companions[moving];
                assert_eq!(landed.y, 360.0);
                assert!((0.0..=width as f32).contains(&landed.x));
                for (i, c) in engine.companions.iter().enumerate() {
                    if i != moving {
                        assert_eq!(c.x, start[i].x);
                        assert_eq!(landed.x < c.x, left);
                    }
                }
                for _ in 0..2 {
                    engine.tick(0.05);
                }
            }
        }
    }
}
