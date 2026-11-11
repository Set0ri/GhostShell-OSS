//! Anti-moonwalk regression: a sprite must never visibly travel opposite to the way it faces.
//!
//! All Shimeji / 24fps strip assets face LEFT natively and the hosts mirror them from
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
