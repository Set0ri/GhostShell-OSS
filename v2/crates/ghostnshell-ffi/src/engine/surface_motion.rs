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
}

impl Ledge {
    fn valid(&self, width: i16, height: i16) -> bool {
        let inside = |x, y| (0.0..=width as f32).contains(&x) && (0.0..=height as f32).contains(&y);
        !self.id.is_empty()
            && self.id.len() <= 96
            && inside(self.x, self.y)
            && self.edge.is_none_or(|[x, y]| inside(x, y) && y > self.y)
    }
}

#[derive(Clone, Copy, PartialEq)]
enum Phase {
    Jump,
    Climb,
    Mantle,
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
            Phase::Climb => ((y - p.y) / 155.0).max(0.2),
            Phase::Mantle => 0.34,
            Phase::Sit => {
                if self.points.len() > 1 {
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
                let h = sy + (y - sy) * t - 4.0 * rise * t * (1.0 - t);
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
                (sx + (x - sx) * t, h, state, key, next)
            }
            Phase::Climb => {
                c.set_facing_left(edge_x > p.x);
                (
                    edge_x,
                    edge_y + (p.y - edge_y) * t,
                    State::ClimbingWall,
                    "ClimbWall",
                    Phase::Mantle,
                )
            }
            Phase::Sit => (p.x, p.y, State::Sitting, "SitDangleLegs", Phase::Jump),
        };
        c.vx = (x - c.x) / dt;
        c.vy = (y - c.y) / dt;
        c.x = x;
        c.y = y;
        c.set_grounded(false);
        c.set_climbing(state == State::ClimbingWall);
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
