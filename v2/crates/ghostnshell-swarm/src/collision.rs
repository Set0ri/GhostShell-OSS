use serde::{Deserialize, Serialize};

/// Bump recoil parameters.
pub const DEFAULT_RECOIL_DAMPING: f32 = 0.6;
pub const BUMP_COLLISION_RADIUS: f32 = 24.0;

/// State outcome of a mid-walk bump collision.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct BumpCollisionResult {
    pub companion_a_id: u32,
    pub companion_b_id: u32,
    pub new_vx_a: f32,
    pub new_vx_b: f32,
    pub separation_dx: f32,
}

pub struct BumpCollisionEngine;

impl BumpCollisionEngine {
    /// Detect and resolve mid-walk bump collision between two companions.
    ///
    /// If companions are within collision distance (`dist <= threshold`) and moving
    /// toward each other (`(x_a - x_b) * (vx_a - vx_b) < 0`), inverts their horizontal
    /// velocities with spring recoil damping and separates them cleanly.
    #[allow(clippy::too_many_arguments)]
    pub fn check_and_resolve_bump(
        id_a: u32,
        x_a: &mut f32,
        y_a: f32,
        vx_a: &mut f32,
        id_b: u32,
        x_b: &mut f32,
        y_b: f32,
        vx_b: &mut f32,
        threshold_px: f32,
        recoil_damping: f32,
    ) -> Option<BumpCollisionResult> {
        // Vertical proximity check (must be on similar ground plane, e.g. within 32px)
        let dy = (y_a - y_b).abs();
        if dy > 32.0 {
            return None;
        }

        let dx = *x_b - *x_a;
        let dist = dx.abs();
        if dist > threshold_px {
            return None;
        }

        // Relative velocity: check if they are moving towards each other
        // If x_a < x_b (dx > 0), then vx_a > vx_b means moving towards each other
        // i.e., dx * (vx_a - vx_b) > 0 means closing in
        let closing_in = dx * (*vx_a - *vx_b) > 0.0;
        if !closing_in && dist > 1.0 {
            return None;
        }

        // Apply velocity reflection with damping
        let prev_vx_a = *vx_a;
        let prev_vx_b = *vx_b;

        // If stationary or nearly stationary, impart a small outward impulse
        if prev_vx_a.abs() < 0.1 && prev_vx_b.abs() < 0.1 {
            let sign = if dx >= 0.0 { 1.0 } else { -1.0 };
            *vx_a = -sign * 1.5;
            *vx_b = sign * 1.5;
        } else {
            *vx_a = -prev_vx_a * recoil_damping;
            *vx_b = -prev_vx_b * recoil_damping;
        }

        // Positional separation to prevent sticking
        let overlap = (threshold_px - dist).max(0.0);
        let sep = overlap * 0.5 + 1.0;
        if dx >= 0.0 {
            *x_a -= sep;
            *x_b += sep;
        } else {
            *x_a += sep;
            *x_b -= sep;
        }

        Some(BumpCollisionResult {
            companion_a_id: id_a,
            companion_b_id: id_b,
            new_vx_a: *vx_a,
            new_vx_b: *vx_b,
            separation_dx: sep * 2.0,
        })
    }
}
