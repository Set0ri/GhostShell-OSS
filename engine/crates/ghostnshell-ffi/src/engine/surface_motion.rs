//! Routes contain measured edges in overlay coordinates. The host refreshes
//! rectangles only while a companion uses them. Missing ledges release it.
use super::{CompanionStateSnapshot, LocomotionState as State, SharedGhostEngine};
use serde::Deserialize;
use serde_json::Value;
use std::collections::VecDeque;

#[derive(Deserialize)]
struct Ledge {
    id: String,
    x: f32,
    y: f32,
    // A side climb starts with a jump to this point, then a vertical ascent.
    edge: Option<[f32; 2]>,
    #[serde(default)]
    clearance: f32,
    // A ceiling traverse ends with a two-handed hold, rather than a seat.
    #[serde(default)]
    ceiling: bool,
    #[serde(default)]
    dwell: Option<f32>,
}

impl Ledge {
    fn valid(&self, width: i16, height: i16) -> bool {
        let inside = |x, y| (0.0..=width as f32).contains(&x) && (0.0..=height as f32).contains(&y);
        !self.id.is_empty()
            && self.id.len() <= 96
            && inside(self.x, self.y)
            && (!self.ceiling || self.edge.is_some())
            && self.edge.is_none_or(|[x, y]| inside(x, y) && y > self.y)
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Phase {
    Jump,
    Climb,
    Mantle,
    Traverse,
    Sit,
}

pub(super) struct Route {
    points: VecDeque<Ledge>,
    phase: Phase,
    start: [f32; 2],
    elapsed: f32,
    duration: f32,
    stale: f32,
}

impl Route {
    fn begin(&mut self, phase: Phase, c: &CompanionStateSnapshot) {
        self.start = [c.x, c.y];
        self.phase = phase;
        self.elapsed = 0.0;
        let p = &self.points[0];
        let [x, y] = p.edge.unwrap_or([p.x, p.y]);
        self.duration = match phase {
            Phase::Jump => ((x - c.x).hypot(y - c.y) / 520.0).clamp(0.48, 1.55),
            Phase::Climb if p.ceiling => ((y - p.y) / 280.0).clamp(1.0, 4.5),
            Phase::Climb => ((y - p.y) / 155.0).max(0.2),
            Phase::Traverse => ((x - p.x).abs() / 150.0).clamp(0.6, 2.5),
            Phase::Mantle => 0.34,
            Phase::Sit => {
                if let Some(seconds) = p.dwell {
                    seconds.clamp(0.3, 12.0)
                } else if self.points.len() > 1 {
                    0.7
                } else {
                    12.0
                }
            }
        };
    }

    fn advance(&mut self, c: &mut CompanionStateSnapshot, dt: f32) -> Option<&'static str> {
        // Keep the current ID until the final seated frame has been published.
        if self.phase == Phase::Sit && self.elapsed >= self.duration {
            self.points.pop_front();
            if self.points.is_empty() {
                return None;
            }
            self.begin(Phase::Jump, c);
        }
        self.elapsed += dt;
        self.stale += dt;
        if self.stale > 2.0 || self.points.is_empty() {
            return None;
        }
        let t = (self.elapsed / self.duration).min(1.0);
        let p = &self.points[0];
        let [edge_x, edge_y] = p.edge.unwrap_or([p.x, p.y]);
        let [sx, sy] = self.start;
        let (x, y, state, key, next) = match self.phase {
            Phase::Jump | Phase::Mantle => {
                let mantle = self.phase == Phase::Mantle;
                let (x, y) = if mantle { (p.x, p.y) } else { (edge_x, edge_y) };
                let rise = if mantle {
                    26.0
                } else {
                    ((sx - x).abs() * 0.24 + 48.0).min(128.0)
                };
                let ceiling = p.clearance.clamp(18.0, 300.0);
                let rise = rise.min((sy.min(y) - ceiling).max(0.0));
                let pos = ghostnshell_core::motion::Path {
                    x: sx.into(),
                    y: sy.into(),
                    to_x: x.into(),
                    to_y: y.into(),
                    height: rise.into(),
                    began: 0.0,
                    seconds: 1.0,
                }
                .sample(t.into());
                let h = pos.y as f32;
                let (state, key) = if h > c.y {
                    (State::Fall, "Fall")
                } else {
                    (State::Jump, "Jump")
                };
                let next = if !mantle && p.edge.is_some() {
                    Phase::Climb
                } else {
                    Phase::Sit
                };
                (pos.x as f32, h, state, key, next)
            }
            Phase::Climb => {
                c.set_facing_left(if p.ceiling {
                    edge_x < p.x
                } else {
                    edge_x > p.x
                });
                (
                    edge_x,
                    edge_y + (p.y - edge_y) * t,
                    State::ClimbingWall,
                    "ClimbWall",
                    if p.ceiling {
                        Phase::Traverse
                    } else {
                        Phase::Mantle
                    },
                )
            }
            Phase::Traverse => {
                c.set_facing_left(p.x < edge_x);
                (
                    edge_x + (p.x - edge_x) * t,
                    p.y,
                    State::CeilingCrawl,
                    "CeilingCrawl",
                    Phase::Sit,
                )
            }
            Phase::Sit if p.ceiling => (p.x, p.y, State::CeilingCrawl, "CeilingHang", Phase::Jump),
            Phase::Sit => (p.x, p.y, State::Sitting, "SitDangleLegs", Phase::Jump),
        };
        c.vx = (x - c.x) / dt;
        c.vy = (y - c.y) / dt;
        c.x = x;
        c.y = y;
        c.set_grounded(false);
        c.set_climbing(state.is_wall_state());
        if matches!(state, State::Jump | State::Fall) && c.vx.abs() > 1.0 {
            c.set_facing_left(c.vx < 0.0);
        }
        c.set_locomotion_state(state);
        if t >= 1.0 && self.phase != Phase::Sit {
            self.begin(next, c);
        }
        Some(key)
    }
}

impl SharedGhostEngine {
    pub(crate) fn surface_id(&self, id: u32) -> Option<&str> {
        self.routes.get(&id)?.points.front().map(|p| p.id.as_str())
    }

    pub(crate) fn can_explore(&self, id: u32) -> bool {
        use ghostnshell_core::PhysicalBehaviorPreset::{Idle, Zen};
        self.integrators
            .get(&id)
            .is_some_and(|ig| ig.autonomous_enabled && !matches!(ig.physical_preset, Idle | Zen))
            && !self.active_actions.contains_key(&id)
            && !self.routes.contains_key(&id)
            && !self.pinned_companions.contains(&id)
            && !self.snoozed_companions.contains(&id)
            && !self
                .ui_state_machines
                .get(&id)
                .is_some_and(|ui| ui.is_attentive_hold_active(false))
            && self
                .companions
                .iter()
                .any(|c| c.companion_id == id && c.is_grounded() && !c.is_dragging())
    }

    pub(crate) fn update_route(&mut self, id: u32, data: &Value, refresh: bool) -> bool {
        if data.as_array().is_none_or(|a| a.len() > 8) {
            return false;
        }
        let Ok(points) = serde_json::from_value::<VecDeque<Ledge>>(data.clone()) else {
            return false;
        };
        if !points.iter().all(|p| p.valid(self.width, self.height)) {
            return false;
        }
        if refresh {
            let Some(route) = self.routes.get_mut(&id) else {
                return false;
            };
            // Never attach to a different window when the original is closed.
            if route
                .points
                .front()
                .is_some_and(|p| !points.iter().any(|q| q.id == p.id))
            {
                route.points.clear();
                return true;
            }
            route.points.retain_mut(|p| {
                if let Some(q) = points.iter().find(|q| q.id == p.id) {
                    p.x = q.x;
                    p.y = q.y;
                    p.edge = q.edge;
                    p.clearance = q.clearance;
                    true
                } else {
                    false
                }
            });
            route.stale = 0.0;
            return true;
        }
        if points.is_empty()
            || self.pinned_companions.contains(&id)
            || self.snoozed_companions.contains(&id)
            || !self
                .companions
                .iter()
                .any(|c| c.companion_id == id && !c.is_dragging())
        {
            return false;
        }
        self.leave_group_motion(id);
        self.active_actions.remove(&id);
        let c = self
            .companions
            .iter()
            .find(|c| c.companion_id == id)
            .unwrap();
        let mut route = Route {
            points,
            phase: Phase::Jump,
            start: [0.0; 2],
            elapsed: 0.0,
            duration: 0.0,
            stale: 0.0,
        };
        route.begin(Phase::Jump, c);
        self.routes.insert(id, route);
        true
    }

    pub(crate) fn cancel_route(&mut self, id: u32) {
        if self.routes.remove(&id).is_some() {
            self.active_actions.remove(&id);
        }
    }

    pub(super) fn step_routes(&mut self, dt: f32) {
        if self.routes.is_empty() {
            return;
        }
        self.routes.retain(|id, route| {
            let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == *id) else {
                return false;
            };
            let locked = c.is_dragging()
                || self.pinned_companions.contains(id)
                || self.snoozed_companions.contains(id);
            if !locked {
                // A tray must stay under the finger even halfway through a jump.
                if !route.points.is_empty()
                    && self
                        .ui_state_machines
                        .get(id)
                        .is_some_and(|ui| ui.is_attentive_hold_active(false))
                {
                    c.vx = 0.0;
                    c.vy = 0.0;
                    return true;
                }
                if let Some(action) = route.advance(c, dt) {
                    if self.active_actions.get(id).is_none_or(|(a, _)| a != action) {
                        self.active_actions.insert(*id, (action.to_owned(), 15.0));
                    }
                    return true;
                }
                c.set_climbing(false);
                c.set_grounded(false);
                c.set_locomotion_state(State::Fall);
                c.vx = 0.0;
                c.vy = 0.0;
            }
            self.active_actions.remove(id);
            false
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn phone_edges_use_real_wall_then_traverse_hang_and_release() {
        let mut world = SharedGhostEngine::new(810, 1800);
        world.spawn_companion_with_shell(1, "ghostshell", 390.0, 1800.0);
        let route = json!([{"id":"border:left","x":260,"y":54,"edge":[25,1360],
            "ceiling":true,"clearance":54,"dwell":1.5}]);
        assert!(world.can_explore(1));
        assert!(world.update_route(1, &route, false));
        let mut actions = Vec::new();
        for i in 0..700 {
            if i % 20 == 0 && world.surface_id(1).is_some() {
                assert!(world.update_route(1, &route, true));
            }
            world.tick(1.0 / 60.0);
            let c = &world.companions[0];
            assert!((25.0..=390.0).contains(&c.x));
            assert!((54.0..=1800.0).contains(&c.y));
            if let Some((key, _)) = world.active_actions.get(&1) {
                if actions.last() != Some(key) {
                    actions.push(key.clone());
                }
                if key == "CeilingHang" {
                    assert!(c.is_climbing());
                    assert_eq!((c.x, c.y), (260.0, 54.0));
                }
            } else if !actions.is_empty() {
                assert_eq!(c.locomotion_state_enum(), State::Fall);
                break;
            }
        }
        assert!(world.surface_id(1).is_none());
        assert_eq!(
            actions,
            ["Jump", "Fall", "ClimbWall", "CeilingCrawl", "CeilingHang"]
        );
    }

    #[test]
    fn phone_perches_track_controls_and_release_missing_edges() {
        let mut world = SharedGhostEngine::new(810, 1800);
        world.spawn_companion_with_shell(1, "ghostshell", 390.0, 1800.0);
        let mut route = json!([{"id":"card","x":300,"y":1130}]);
        world.pinned_companions.insert(1);
        assert!(!world.can_explore(1));
        world.pinned_companions.remove(&1);
        assert!(world.update_route(1, &route, false));
        for i in 0..115 {
            if i % 20 == 0 {
                world.update_route(1, &route, true);
            }
            world.tick(1.0 / 60.0);
        }
        assert_eq!(world.active_actions[&1].0, "SitDangleLegs");
        route[0]["y"] = json!(1090);
        world.update_route(1, &route, true);
        world.tick(1.0 / 60.0);
        assert_eq!(world.companions[0].y, 1090.0);
        world.update_route(1, &json!([]), true);
        world.tick(1.0 / 60.0);
        assert!(world.surface_id(1).is_none());
        assert!(!world.companions[0].is_grounded());
    }
}
