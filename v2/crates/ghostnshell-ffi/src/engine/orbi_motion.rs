//! The twins share a clock so per-shell speed and drift cannot split a pair.
use super::{LocomotionState, OrbiGroupStage, SharedGhostEngine};

#[derive(Clone, Copy)]
pub(super) struct PairMotion {
    pub(super) ids: [u32; 2],
    stage: OrbiGroupStage,
    center: f32,
    elapsed: f32,
}

impl PairMotion {
    pub(super) fn start(ids: [u32; 2], stage: OrbiGroupStage, center: f32) -> Option<Self> {
        matches!(
            stage,
            OrbiGroupStage::BinaryOrbit | OrbiGroupStage::SyncDash
        )
        .then_some(Self {
            ids,
            stage,
            center,
            elapsed: 0.0,
        })
    }
}

impl SharedGhostEngine {
    /// Return the IDs whose motion has already been integrated this tick.
    pub(super) fn step_pair(&mut self, dt: f32) -> Option<[u32; 2]> {
        let mut pair = self.orbi_motion.take()?;
        let orbit = pair.stage == OrbiGroupStage::BinaryOrbit;
        let expected = if orbit {
            LocomotionState::Balloon
        } else {
            LocomotionState::Run
        };
        let [Some(a), Some(b)] = pair
            .ids
            .map(|id| self.companions.iter().position(|c| c.companion_id == id))
        else {
            return None;
        };
        for index in [a, b] {
            let c = &self.companions[index];
            let id = c.companion_id;
            if c.is_dragging()
                || c.locomotion_state_enum() != expected
                || self.pinned_companions.contains(&id)
                || self.snoozed_companions.contains(&id)
                || self.is_companion_attentive_held(id)
            {
                return None;
            }
        }
        pair.elapsed += dt;
        let floor = self.bounds.max_y;
        let (cx, cy, dx, dy, done) = if orbit {
            let t = (pair.elapsed / 3.2).min(1.0);
            let angle = t * std::f32::consts::TAU;
            let lift = (std::f32::consts::PI * t).sin();
            let rise = (floor - self.bounds.min_y) * 0.6;
            let center = pair
                .center
                .clamp(self.bounds.min_x + 72.0, self.bounds.max_x - 72.0);
            (
                center,
                floor - rise * lift,
                (42.0 + 30.0 * lift) * angle.cos(),
                rise * 0.4 * angle.sin(),
                t >= 1.0,
            )
        } else {
            let dir = if pair.center < self.width as f32 * 0.5 {
                1.0
            } else {
                -1.0
            };
            let x = pair.center + dir * 220.0 * pair.elapsed;
            let end = x.clamp(self.bounds.min_x + 32.0, self.bounds.max_x - 32.0);
            (end, floor, 32.0, 0.0, end != x || pair.elapsed >= 1.6)
        };
        for (index, side) in [(a, -1.0), (b, 1.0)] {
            let c = &mut self.companions[index];
            let (x, y) = (cx + side * dx, cy + side * dy);
            c.vx = (x - c.x) / dt;
            c.vy = (y - c.y) / dt;
            c.x = x;
            c.y = if done {
                floor
            } else {
                y.clamp(self.bounds.min_y, floor)
            };
            c.set_grounded(!orbit || done);
            if done {
                c.vx = 0.0;
                c.vy = 0.0;
                c.set_locomotion_state(LocomotionState::Idle);
                self.active_actions.remove(&c.companion_id);
            }
        }
        if !done {
            self.orbi_motion = Some(pair);
        }
        Some(pair.ids)
    }
}
