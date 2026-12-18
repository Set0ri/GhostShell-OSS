//! A group owns its participants until a new action or a manual grab.
use super::{ActiveLeapfrog, LocomotionState as State, SharedGhostEngine};

use ghostnshell_core::group::RELAY_BEAT as BEAT;
const AIRTIME: f32 = 0.9;

impl SharedGhostEngine {
    pub(super) fn in_group_motion(&self, id: u32) -> bool {
        self.routes.contains_key(&id)
            || self.orbi_motion.is_some_and(|p| p.ids.contains(&id))
            || self.stack_links.contains_key(&id)
            || self.stack_links.values().any(|r| r.0 == id)
            || self
                .active_group_race
                .as_ref()
                .is_some_and(|r| r.runners.contains(&id))
            || self
                .active_leapfrog
                .as_ref()
                .is_some_and(|r| r.participants.contains(&id))
    }

    pub(crate) fn leave_group_motion(&mut self, id: u32) {
        self.cancel_route(id);
        if self.orbi_motion.is_some_and(|p| p.ids.contains(&id)) {
            self.orbi_motion = None;
        }
        self.stack_links.remove(&id);
        self.stack_links.retain(|_, link| link.0 != id);
        if let Some(race) = &mut self.active_group_race {
            race.runners.retain(|&runner| runner != id);
            if race.runners.len() < 2 {
                self.active_group_race = None;
            }
        }
        // The landing point depends on the number of waiting participants.
        if self
            .active_leapfrog
            .as_ref()
            .is_some_and(|r| r.participants.contains(&id))
        {
            self.active_leapfrog = None;
        }
    }

    fn relay_spacing(&self, n: usize) -> f32 {
        // Leave room for every participant to land beyond the front of the line.
        76.0_f32.min((self.bounds.max_x - self.bounds.min_x) / (n + n.max(3) - 1) as f32)
    }

    pub(super) fn start_relay(&mut self, participants: Vec<u32>, mid: f32, dir: f32) {
        let n = participants.len();
        let step = self.relay_spacing(n);
        let span = (n + n.max(3) - 1) as f32 * step;
        let lo = self.bounds.min_x;
        let hi = self.bounds.max_x;
        let proposed = mid - dir * (n - 1) as f32 * step * 0.5;
        let start = if dir > 0.0 {
            proposed.clamp(lo, (hi - span).max(lo))
        } else {
            proposed.clamp((lo + span).min(hi), hi)
        };
        for (i, id) in participants.iter().enumerate() {
            if let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == *id) {
                c.x = start + dir * i as f32 * step;
            }
        }
        self.active_leapfrog = Some(ActiveLeapfrog {
            participants,
            dir,
            hops_remaining: n.max(3) as u8 - 1,
            hop_cooldown_sec: BEAT,
        });
        self.step_relay(0.0);
    }

    pub(super) fn step_relay(&mut self, dt: f32) {
        let Some(mut relay) = self.active_leapfrog.take() else {
            return;
        };
        if relay.participants.iter().any(|id| {
            self.pinned_companions.contains(id)
                || self.snoozed_companions.contains(id)
                || self.is_companion_attentive_held(*id)
                || self
                    .companions
                    .iter()
                    .any(|c| c.companion_id == *id && c.is_dragging())
        }) {
            return;
        }
        let n = relay.participants.len();
        let spacing = self.relay_spacing(n);
        let floor = self.bounds.max_y;
        let rise = (floor - self.bounds.min_y).min(128.0);
        let speed = relay.dir * n as f32 * spacing / AIRTIME;
        let before = (BEAT - relay.hop_cooldown_sec).min(AIRTIME);
        relay.hop_cooldown_sec -= dt;
        let t = (BEAT - relay.hop_cooldown_sec).min(AIRTIME);
        let u = t / AIRTIME;
        let done = relay.hop_cooldown_sec <= 0.0 && relay.hops_remaining == 0;
        for (i, &id) in relay.participants.iter().enumerate() {
            let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == id) else {
                return;
            };
            let airborne = i == 0 && u < 1.0;
            if i == 0 {
                c.x = (c.x + speed * (t - before)).clamp(self.bounds.min_x, self.bounds.max_x);
            }
            c.set_grounded(!airborne);
            c.set_facing_left(relay.dir < 0.0);
            let (state, action) = if airborne {
                c.vx = speed;
                c.vy = 4.0 * rise * (2.0 * u - 1.0) / AIRTIME;
                c.y = floor - 4.0 * rise * u * (1.0 - u);
                if u < 0.5 {
                    (State::Jump, "jump")
                } else {
                    (State::Fall, "fall")
                }
            } else {
                c.vx = 0.0;
                c.vy = 0.0;
                c.y = floor;
                if done {
                    (State::Cheer, "cheer")
                } else if i == 0 {
                    (State::Land, "land")
                } else {
                    (State::Sitting, "sit")
                }
            };
            if c.locomotion_state_enum() != state || dt == 0.0 {
                c.set_locomotion_state(state);
                self.active_actions
                    .insert(id, (action.into(), if done { 2.5 } else { BEAT + 0.1 }));
            }
        }
        if done {
            self.active_speeches.insert(
                relay.participants[0],
                ("Leapfrog relay complete! High five!".into(), 3.2),
            );
        } else {
            let next = relay.hop_cooldown_sec <= 0.0;
            if next {
                relay.hops_remaining -= 1;
                relay.participants.rotate_left(1);
                relay.hop_cooldown_sec += BEAT;
            }
            self.active_leapfrog = Some(relay);
            if next {
                self.step_relay(0.0);
            }
        }
    }
}
