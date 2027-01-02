// Android sends the projected cell dimensions. The native snapshot remains the
// single position used by the sprite, its craft, the hit target and the tray.
use super::{CompanionStateSnapshot, LocomotionState, SharedGhostEngine};
use std::f32::consts::TAU;

pub(super) struct Flight {
    shell: String,
    radius: f32,
    height: f32,
    depth: f32,
    launch_y: f32,
    elapsed: f32,
    angle: f32,
    held: bool,
}

impl Flight {
    fn align(&mut self, c: &CompanionStateSnapshot, width: f32) {
        let t = ((c.x - self.radius) / (width - 2.0 * self.radius).max(1.0)).clamp(0.0, 1.0);
        self.angle = (1.0 - 2.0 * t).acos() * if c.is_facing_left() { -1.0 } else { 1.0 };
        self.launch_y = c.y;
        self.elapsed = 0.0;
    }
    fn advance(&mut self, c: &mut CompanionStateSnapshot, w: f32, h: f32, dt: f32) {
        let floor = (h - self.depth).max(self.height);
        if !self.held {
            self.elapsed += dt;
            let t = (self.elapsed / 1.15).min(1.0);
            let lift = t * t * (3.0 - 2.0 * t);
            let span = (w / 2.0 - self.radius).max(0.0);
            let speed = (self.height * 1.18 / span.max(1.0)).min(0.95);
            self.angle = (self.angle + speed * lift * dt) % TAU;
            c.x = w / 2.0 - span * self.angle.cos();
            c.set_facing_left(self.angle.sin() < 0.0);
            let wave = TAU * self.elapsed / 3.6;
            let float = self.height * (0.033 * wave.sin() + 0.13 * (wave * 0.41).sin());
            let high = (self.height + floor) * 0.5;
            c.y = self.launch_y + (self.launch_y.min(high) + float - self.launch_y) * lift;
        }
        c.x = c.x.clamp(self.radius, (w - self.radius).max(self.radius));
        c.y = c.y.clamp(self.height, floor);
        c.vx = 0.0;
        c.vy = 0.0;
        c.rotation = 0.0;
        c.set_grounded(false);
        c.set_climbing(false);
        c.set_locomotion_state(LocomotionState::Idle);
    }
}
impl SharedGhostEngine {
    pub(crate) fn ride_mode(&self, id: u32) -> Option<&'static str> {
        self.flights
            .get(&id)
            .map(|f| if f.held { "hover" } else { "fly" })
    }
    pub(crate) fn land_ride(&mut self, id: u32) -> bool {
        if self.flights.remove(&id).is_none() {
            return false;
        }
        if let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            c.set_locomotion_state(LocomotionState::Fall);
            c.set_grounded(false);
            c.set_climbing(false);
            c.vx = 0.0;
            c.vy = 0.0;
        }
        true
    }
    pub(crate) fn start_ride(
        &mut self,
        id: u32,
        radius: f32,
        height: f32,
        depth: f32,
        held: bool,
    ) -> bool {
        let w = self.width as f32;
        let h = self.height as f32;
        let Some(c) = self.companions.iter().find(|c| c.companion_id == id) else {
            return false;
        };
        if c.is_dragging()
            || self.pinned_companions.contains(&id)
            || self.snoozed_companions.contains(&id)
            || !(1.0..=w / 2.0 + 1.0).contains(&radius)
            || !(1.0..=h).contains(&height)
            || !(0.0..=h - height + 1.0).contains(&depth)
        {
            return false;
        }
        let Some(shell) = self.companion_shell_ids.get(&id).cloned() else {
            return false;
        };
        let mut flight = Flight {
            shell,
            radius: radius.min(w / 2.0),
            height,
            depth,
            launch_y: c.y,
            elapsed: 0.,
            angle: 0.,
            held,
        };
        flight.align(c, w);
        self.cancel_route(id);
        self.leave_group_motion(id);
        self.active_actions.remove(&id);
        if let Some(ig) = self.integrators.get_mut(&id) {
            ig.surface_hold_seconds = 0.;
            ig.drag_history.clear();
        }
        self.flights.insert(id, flight);
        self.step_flights(0.0);
        true
    }
    pub(super) fn hover_after_drag(&mut self, id: u32) {
        let Some(flight) = self.flights.get_mut(&id) else {
            return;
        };
        if let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            flight.held = true;
            flight.align(c, self.width as f32);
            flight.advance(c, self.width as f32, self.height as f32, 0.);
        }
    }
    pub(super) fn step_flights(&mut self, dt: f32) {
        if self.flights.is_empty() {
            return;
        }
        let w = self.width as f32;
        let h = self.height as f32;
        self.flights.retain(|id, f| {
            let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == *id) else {
                return false;
            };
            if self.companion_shell_ids.get(id) != Some(&f.shell)
                || self.pinned_companions.contains(id)
                || self.snoozed_companions.contains(id)
            {
                c.set_locomotion_state(LocomotionState::Fall);
                return false;
            }
            if c.is_dragging() {
                return true;
            }
            let paused = self
                .ui_state_machines
                .get(id)
                .is_some_and(|ui| ui.is_attentive_hold_active(false));
            if !paused || dt == 0.0 {
                f.advance(c, w, h, dt.min(0.1));
            }
            true
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn mobile_ride_lift_hover_resume_land_and_recall() {
        let mut e = SharedGhostEngine::new(1080, 2404);
        e.spawn_companion_with_shell(1, "ghostshell", 40., 2404.);
        e.integrators.get_mut(&1).unwrap().viewport_fall = true;
        assert!(!e.start_ride(1, f32::NAN, 200., 38., false));
        assert!(e.start_ride(1, 112., 200., 38., false));
        let mut right = 0.0f32;
        for _ in 0..1440 {
            e.tick(1. / 120.);
            let s = &e.companions[0];
            assert!((112.0..=968.0).contains(&s.x));
            assert!((200.0..=2366.).contains(&s.y));
            assert!(!s.is_grounded());
            right = right.max(s.x);
        }
        assert!(right > 960. && e.companions[0].y < 1500.);
        e.handle_drag(1, 386., 770.);
        e.release_drag(1, 800., -400.);
        e.tick(0.03);
        assert_eq!(e.ride_mode(1), Some("hover"));
        assert_eq!((e.companions[0].x, e.companions[0].y), (386., 770.));
        assert!(e.start_ride(1, 112., 200., 38., false));
        e.tick(0.03);
        assert!((e.companions[0].x - 386.).abs() < 1.);
        assert!(e.land_ride(1));
        for _ in 0..120 {
            e.tick(1. / 60.);
        }
        assert!(e.companions[0].is_grounded());
        assert!(e.start_ride(1, 112., 200., 38., false));
        e.despawn_companion(1);
        assert!(e.ride_mode(1).is_none());
    }
}
