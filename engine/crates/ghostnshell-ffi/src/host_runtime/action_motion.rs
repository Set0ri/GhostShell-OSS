//! Map a requested action to its initial physical state. The integrator owns
//! subsequent motion, collision response and transitions between surfaces.
use super::HostRuntime;
use ghostnshell_core::LocomotionState::{self, *};

fn directed(name: &str) -> (&str, Option<bool>) {
    match name {
        "climbleftwall" => return ("climbwall", Some(true)),
        "climbrightwall" => return ("climbwall", Some(false)),
        _ => {}
    }
    for (side, left) in [("left", true), ("right", false)] {
        if let Some(base) = name.strip_suffix(side).or_else(|| name.strip_prefix(side)) {
            return (base, Some(left));
        }
    }
    (name, None)
}

fn motion(name: &str) -> Option<LocomotionState> {
    Some(match name {
        "stand"
        | "standup"
        | "idle"
        | "spin"
        | "castspell"
        | "wandduel"
        | "gear5transform"
        | "evaentryplugboarding" => Idle,
        "walk" | "move" => Walk,
        "run" | "dash" | "chase" | "foragingdash" => Run,
        "climb" | "wallclimb" | "climbwall" | "grabwall" | "holdontowall" | "pullwindow"
        | "peekedge" => ClimbingWall,
        // CeilingCrawlLeft also contains CrawlLeft. Resolve the surface first.
        s if s.contains("ceiling") => CeilingCrawl,
        "crawl" | "floorcrawl" | "crawlfloor" => FloorCrawl,
        "jump" | "highjump" | "superjump" | "bounce" | "flip" | "bajrangdawnpunch" => Jump,
        "fall" | "drop" => Fall,
        "float" | "floatdown" | "parachute" | "balloon" => Balloon,
        "land" | "landing" | "trip" => Land,
        "sit" | "sitdanglelegs" | "sitlookup" | "yawn" | "meditate" | "read" | "eatpopcorn"
        | "drinktea" | "blush" => Sitting,
        "sleep" | "sprawl" | "snooze" | "liedown" => Sleeping,
        "cheer" | "celebrate" | "wave" | "dance" | "splitclone" | "posevictory" => Cheer,
        "meatfeast" | "feast" | "eat" => MeatFeast,
        // Preserve named pack actions such as broom flight and signature dashes.
        s if s.contains("climbwall") || s.contains("grabwall") || s.contains("holdontowall") => {
            ClimbingWall
        }
        s if s.contains("creep") => FloorCrawl,
        s if ["jump", "flight", "broom", "firebolt"]
            .iter()
            .any(|k| s.contains(k)) =>
        {
            Jump
        }
        s if s.contains("balloon") => Balloon,
        s if s.contains("sit") => Sitting,
        s if ["sleep", "snooze", "sprawl", "liedown"]
            .iter()
            .any(|k| s.contains(k)) =>
        {
            Sleeping
        }
        s if s.contains("cheer") => Cheer,
        s if s.contains("dash") || s.contains("chase") || s.contains("run") => Run,
        s if s.contains("walk") => Walk,
        _ => return None,
    })
}

impl HostRuntime {
    pub(super) fn start_action_motion(&mut self, cid: u32, lower: &str, duration: f32) {
        let engine = &mut self.engine;
        engine.leave_group_motion(cid);
        let compact = lower.replace(['_', '-', ' '], "");
        let (name, side) = directed(&compact);
        let state = motion(name);
        if !(lower.contains("sleep") || lower.contains("snooze") || lower == "sit") {
            engine.snoozed_companions.remove(&cid);
            engine.pinned_companions.remove(&cid);
        }
        if let Some((_, ttl)) = engine.active_actions.get_mut(&cid) {
            *ttl = duration;
        }
        let hold = matches!(
            name,
            "grabwall" | "holdontowall" | "ceilinghang" | "pullwindow" | "peekedge"
        );
        if let Some(ig) = engine.integrators.get_mut(&cid) {
            ig.desync.reset_with_range((duration, duration + 1.5));
            ig.surface_hold_seconds = if hold { duration } else { 0.0 };
        }
        let Some(state) = state else { return };
        let Some(snap) = engine.companions.iter_mut().find(|s| s.companion_id == cid) else {
            return;
        };
        let b = engine.bounds;
        let height = b.max_y - b.min_y;
        let previous = snap.locomotion_state_enum();
        let left = side.unwrap_or_else(|| {
            if state == ClimbingWall {
                snap.x - b.min_x <= b.max_x - snap.x
            } else if (state == Jump || state == CeilingCrawl) && previous == ClimbingWall {
                !snap.is_facing_left()
            } else {
                snap.is_facing_left()
            }
        });
        let dir = if left { -1.0 } else { 1.0 };
        snap.set_facing_left(left);
        snap.set_locomotion_state(state);
        snap.set_grounded(state.is_ground_state());
        snap.set_climbing(state.is_wall_state());
        if state.is_ground_state() {
            snap.y = b.max_y;
        }
        (snap.vx, snap.vy) = match state {
            Walk => (dir * 132.0, 0.0),
            Run => (dir * 225.0, 0.0),
            FloorCrawl => (dir * 64.0, 0.0),
            ClimbingWall => {
                let wall = if left { b.min_x } else { b.max_x };
                // A grab or resume on the current wall must not reset altitude.
                if (snap.x - wall).abs() > 2.0 {
                    snap.y = b.min_y + height * 0.65;
                }
                snap.x = wall;
                (0.0, if hold { 0.0 } else { -85.0 })
            }
            CeilingCrawl => {
                snap.y = b.min_y;
                (if hold { 0.0 } else { dir * 60.0 }, 0.0)
            }
            Jump if matches!(name, "highjump" | "superjump") => {
                snap.y = b.max_y;
                (dir * 110.0, -860.0)
            }
            Jump if name == "bounce" => (0.0, -310.0),
            Jump => (dir * 135.0, -440.0),
            Balloon => {
                if previous.is_ground_state() {
                    snap.y = b.min_y + height * 0.12;
                }
                (0.0, 20.0)
            }
            Fall => {
                if previous.is_ground_state() {
                    snap.y = b.min_y + height * 0.25;
                }
                (0.0, 140.0)
            }
            _ => (0.0, 0.0),
        };
        if state == Land {
            engine.apply_squash_impulse(cid, 0.45);
        }
    }
}
