use crate::archetypes::{BehaviorArchetype, DesyncTracker, PhysicalBehaviorPreset};
use crate::performance::PerformanceMode;
use crate::snapshot::CompanionStateSnapshot;
use crate::state::LocomotionState;

/// Physical boundaries of the active screen or overlay area.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct ScreenBoundaries {
    pub min_x: f32,
    pub max_x: f32,
    pub min_y: f32,
    pub max_y: f32,
}

impl Default for ScreenBoundaries {
    fn default() -> Self {
        Self {
            min_x: 0.0,
            max_x: 1920.0,
            min_y: 0.0,
            max_y: 1080.0,
        }
    }
}

/// Spring-damped squash & stretch physical property.
#[derive(Debug, Clone, Copy)]
pub struct SpringDynamics {
    pub scale_x: f32,
    pub scale_y: f32,
    pub vel_scale_x: f32,
    pub vel_scale_y: f32,
    pub stiffness: f32,
    pub damping: f32,
}

impl Default for SpringDynamics {
    fn default() -> Self {
        Self {
            scale_x: 1.0,
            scale_y: 1.0,
            vel_scale_x: 0.0,
            vel_scale_y: 0.0,
            stiffness: 180.0,
            damping: 14.0,
        }
    }
}

impl SpringDynamics {
    pub fn step(&mut self, dt: f32) {
        if !dt.is_finite() || dt <= 0.0 {
            return;
        }
        let safe_dt = dt.min(0.05);
        // Target is resting scale 1.0
        let force_x = -self.stiffness * (self.scale_x - 1.0) - self.damping * self.vel_scale_x;
        let force_y = -self.stiffness * (self.scale_y - 1.0) - self.damping * self.vel_scale_y;

        self.vel_scale_x += force_x * safe_dt;
        self.vel_scale_y += force_y * safe_dt;

        self.scale_x += self.vel_scale_x * safe_dt;
        self.scale_y += self.vel_scale_y * safe_dt;

        // Clamp to prevent visual artifacts
        self.scale_x = self.scale_x.clamp(0.5, 1.8);
        self.scale_y = self.scale_y.clamp(0.5, 1.8);
    }

    pub fn apply_squash(&mut self, intensity: f32) {
        // Horizontal stretch, vertical squash
        self.scale_x = 1.0 + intensity * 0.35;
        self.scale_y = 1.0 - intensity * 0.35;
    }
}

/// Velocity history ring buffer for calculating drag-and-toss fling momentum over the last 100ms.
#[derive(Debug, Clone, Copy)]
pub struct DragHistory {
    pub samples_x: [f32; 8],
    pub samples_y: [f32; 8],
    pub sample_count: usize,
    pub write_idx: usize,
}

impl Default for DragHistory {
    fn default() -> Self {
        Self {
            samples_x: [0.0; 8],
            samples_y: [0.0; 8],
            sample_count: 0,
            write_idx: 0,
        }
    }
}

impl DragHistory {
    pub fn push(&mut self, vx: f32, vy: f32) {
        self.samples_x[self.write_idx] = vx;
        self.samples_y[self.write_idx] = vy;
        self.write_idx = (self.write_idx + 1) % 8;
        if self.sample_count < 8 {
            self.sample_count += 1;
        }
    }

    pub fn average_velocity(&self) -> (f32, f32) {
        if self.sample_count == 0 {
            return (0.0, 0.0);
        }
        let sum_x: f32 = self.samples_x[..self.sample_count].iter().sum();
        let sum_y: f32 = self.samples_y[..self.sample_count].iter().sum();
        let count = self.sample_count as f32;
        (sum_x / count, sum_y / count)
    }

    pub fn clear(&mut self) {
        self.sample_count = 0;
        self.write_idx = 0;
    }
}

/// Fixed-Timestep Semi-Implicit Euler / Verlet Integrator with Biological Jitter
/// and v1 8-Archetype Shimeji Autonomous Locomotion State Transitions.
#[derive(Debug, Clone)]
pub struct KinematicIntegrator {
    pub gravity: f32,
    /// Touch displays use viewport-relative falls and direct release velocities.
    pub viewport_fall: bool,
    pub floor_friction: f32,
    pub air_resistance: f32,
    pub bounce_restitution: f32,
    pub pace_multiplier: f32,
    pub biological_phase: f32,
    pub spring: SpringDynamics,
    pub drag_history: DragHistory,
    pub accumulator: f32,
    pub archetype: BehaviorArchetype,
    pub physical_preset: PhysicalBehaviorPreset,
    pub autonomous_enabled: bool,
    pub desync: DesyncTracker,
    pub land_recovery_timer: f32,
    pub social_pose_timer: f32,
    /// Remaining simulation time for an explicit wall grab or ceiling hang.
    pub surface_hold_seconds: f32,
}

impl Default for KinematicIntegrator {
    fn default() -> Self {
        Self {
            gravity: 980.0, // px/s^2
            viewport_fall: cfg!(target_os = "android"),
            floor_friction: 8.5, // damping coefficient
            air_resistance: 0.15,
            bounce_restitution: 0.35,
            pace_multiplier: 1.0,
            biological_phase: 0.0,
            spring: SpringDynamics::default(),
            drag_history: DragHistory::default(),
            accumulator: 0.0,
            archetype: BehaviorArchetype::StoicWanderer,
            physical_preset: PhysicalBehaviorPreset::Default,
            autonomous_enabled: false,
            desync: DesyncTracker::new(1, (2.5, 6.0)),
            land_recovery_timer: 0.0,
            social_pose_timer: 0.0,
            surface_hold_seconds: 0.0,
        }
    }
}

impl KinematicIntegrator {
    pub fn new() -> Self {
        Self::default()
    }

    /// Construct an autonomous Shimeji integrator configured with a shell's v1 `BehaviorArchetype`
    /// and resolved `PhysicalBehaviorPreset`.
    pub fn with_behavior(
        instance_id: u32,
        archetype: BehaviorArchetype,
        physical_preset: PhysicalBehaviorPreset,
    ) -> Self {
        let dwell_mult = physical_preset.dwell_multiplier(instance_id);
        let (min_d, max_d) = archetype.idle_duration_range();
        let desync = DesyncTracker::new(
            instance_id.max(1),
            ((min_d * dwell_mult).max(0.4), (max_d * dwell_mult).max(0.8)),
        );
        let phase_seed = desync.seed_offset;
        Self {
            archetype,
            physical_preset,
            autonomous_enabled: true,
            desync,
            biological_phase: phase_seed,
            ..Self::default()
        }
    }

    /// Update archetype and physical behavior modulation live without losing spring/velocity continuity.
    pub fn set_behavior_profile(
        &mut self,
        instance_id: u32,
        archetype: BehaviorArchetype,
        physical_preset: PhysicalBehaviorPreset,
    ) {
        self.archetype = archetype;
        self.physical_preset = physical_preset;
        self.autonomous_enabled = true;
        let dwell_mult = physical_preset.dwell_multiplier(instance_id);
        let (min_d, max_d) = archetype.idle_duration_range();
        let max_clamped = (max_d * dwell_mult).max(0.8);
        if self.desync.target_duration > max_clamped * 1.5 {
            self.desync
                .reset_with_range(((min_d * dwell_mult).max(0.4), max_clamped));
        }
    }

    /// Compute natural biological speed jitter (+/- 8%).
    ///
    /// Modulates movement speed organically using a smooth harmonic function.
    #[inline]
    pub fn biological_speed_jitter(&self) -> f32 {
        let harmonic1 = (self.biological_phase).sin();
        let harmonic2 = (self.biological_phase * 2.37).sin() * 0.5;
        let normalized = (harmonic1 + harmonic2) / 1.5;
        // Map to [-0.08, +0.08]
        normalized * 0.08
    }

    #[inline]
    pub fn effective_gravity(&self) -> f32 {
        if self.autonomous_enabled {
            self.gravity * self.archetype.gravity_factor()
        } else {
            self.gravity
        }
    }

    /// High-level autonomous + kinematic step (enables Shimeji state transitions + physics).
    pub fn step(
        &mut self,
        snapshot: &mut CompanionStateSnapshot,
        dt: f32,
        bounds: &ScreenBoundaries,
    ) {
        let prev_auto = self.autonomous_enabled;
        self.autonomous_enabled = true;
        self.step_fixed(snapshot, dt, bounds);
        self.autonomous_enabled = prev_auto;
    }

    fn drive_autonomous_transitions(
        &mut self,
        snapshot: &mut CompanionStateSnapshot,
        fixed_dt: f32,
        bounds: &ScreenBoundaries,
    ) {
        if !fixed_dt.is_finite() || fixed_dt <= 0.0 || snapshot.is_dragging() {
            return;
        }

        let id = snapshot.companion_id.max(1);
        let state = snapshot.locomotion_state_enum();

        // Allow active social/swarm poses to play out for a bounded duration, then recover to Idle
        match state {
            LocomotionState::DuelCasting | LocomotionState::CoupleConverge => {
                self.social_pose_timer += fixed_dt;
                if self.social_pose_timer >= 2.6 {
                    self.social_pose_timer = 0.0;
                    snapshot.vx = 0.0;
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                }
                return;
            }
            LocomotionState::ForagingDash => {
                self.social_pose_timer += fixed_dt;
                if self.social_pose_timer >= 4.5 {
                    self.social_pose_timer = 0.0;
                    snapshot.vx = 0.0;
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                }
                return;
            }
            _ => {
                self.social_pose_timer = 0.0;
            }
        }

        // Strict `Idle` physical preset keeps grounded companions calm on the floor
        if self.physical_preset == PhysicalBehaviorPreset::Idle {
            if matches!(
                state,
                LocomotionState::Walk
                    | LocomotionState::Run
                    | LocomotionState::FloorCrawl
                    | LocomotionState::Land
                    | LocomotionState::ClimbingWall
                    | LocomotionState::CeilingCrawl
            ) {
                if state.is_wall_state() {
                    snapshot.set_climbing(false);
                    snapshot.set_locomotion_state(LocomotionState::Fall);
                } else {
                    snapshot.vx = 0.0;
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                }
            }
            return;
        }

        let pace = if self.pace_multiplier.is_finite() {
            self.pace_multiplier.clamp(0.25, 2.0)
        } else {
            1.0
        };
        let dwell_mult = self.physical_preset.dwell_multiplier(id) / pace;
        let kinetic_mult = self.physical_preset.kinetic_multiplier(id) * pace.sqrt();
        let (idle_min, idle_max) = self.archetype.idle_duration_range();
        let scaled_idle_range = (
            (idle_min * dwell_mult).clamp(3.5, 45.0),
            (idle_max * dwell_mult).clamp(7.0, 90.0),
        );

        // 1. Automatic recovery from `Land` squash (1.5s recovery pause)
        if state == LocomotionState::Land {
            self.land_recovery_timer += fixed_dt;
            if self.land_recovery_timer >= 1.50 {
                self.land_recovery_timer = 0.0;
                let roll = self.desync.next_unit_roll();
                if roll < 0.20 && self.physical_preset != PhysicalBehaviorPreset::Zen {
                    snapshot.set_facing_left(self.desync.next_unit_roll() < 0.5);
                    snapshot.set_locomotion_state(LocomotionState::Walk);
                    self.desync.reset_with_range((4.5, 10.0));
                } else {
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                    self.desync.reset_with_range(scaled_idle_range);
                }
            }
            return;
        } else {
            self.land_recovery_timer = 0.0;
        }

        if !self.desync.tick(fixed_dt) {
            return;
        }

        let roll = self.desync.next_unit_roll();
        match state {
            LocomotionState::Idle
            | LocomotionState::Sitting
            | LocomotionState::Sleeping
            | LocomotionState::Cheer
            | LocomotionState::MeatFeast => {
                // Wake from sleeping to Idle first per state transition table
                if state == LocomotionState::Sleeping {
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                    self.desync.reset_with_range((1.0, 2.5));
                    return;
                }

                let jump_p =
                    (self.archetype.jump_propensity() * 0.42 * kinetic_mult).clamp(0.0, 0.16);
                let dash_p =
                    (self.archetype.dash_propensity() * 0.55 * kinetic_mult).clamp(0.0, 0.22);
                let cheer_p = if self.physical_preset == PhysicalBehaviorPreset::Emotional {
                    (self.archetype.cheer_propensity() * 1.6).clamp(0.0, 0.24)
                } else {
                    (self.archetype.cheer_propensity() * 0.5).clamp(0.0, 0.14)
                };
                let sit_p =
                    (self.archetype.sit_propensity() * dwell_mult.min(2.0)).clamp(0.0, 0.42);
                let nap_p =
                    (self.archetype.nap_propensity() * dwell_mult.min(2.0)).clamp(0.0, 0.20);

                let dir_left = self.desync.next_unit_roll() < 0.5;
                if snapshot.x <= bounds.min_x + 36.0 {
                    snapshot.set_facing_left(false);
                } else if snapshot.x >= bounds.max_x - 36.0 {
                    snapshot.set_facing_left(true);
                } else {
                    snapshot.set_facing_left(dir_left);
                }

                if roll < jump_p {
                    let grav_scale = self.archetype.gravity_factor().sqrt();
                    let dir = if snapshot.is_facing_left() { -1.0 } else { 1.0 };
                    snapshot.vx = dir * 145.0 * self.archetype.base_speed_factor();
                    snapshot.vy = -390.0 * grav_scale;
                    snapshot.set_grounded(false);
                    snapshot.set_locomotion_state(LocomotionState::Jump);
                    self.spring.apply_squash(-0.28);
                    self.desync.reset_with_range((2.8, 5.5));
                } else if roll < jump_p + dash_p {
                    snapshot.set_locomotion_state(LocomotionState::Run);
                    self.desync.reset_with_range((2.2, 4.6));
                } else if roll < jump_p + dash_p + cheer_p && state != LocomotionState::Cheer {
                    snapshot.set_locomotion_state(LocomotionState::Cheer);
                    self.desync.reset_with_range((2.2, 4.0));
                } else if roll > 1.0 - nap_p && state != LocomotionState::Sleeping {
                    snapshot.set_locomotion_state(LocomotionState::Sleeping);
                    self.desync.reset_with_range((8.5, 18.0));
                } else if roll > 1.0 - nap_p - sit_p && state != LocomotionState::Sitting {
                    snapshot.set_locomotion_state(LocomotionState::Sitting);
                    self.desync.reset_with_range(scaled_idle_range);
                } else {
                    snapshot.set_locomotion_state(LocomotionState::Walk);
                    self.desync.reset_with_range((5.0, 12.0));
                }
            }

            LocomotionState::Walk | LocomotionState::Run | LocomotionState::FloorCrawl => {
                let jump_p =
                    (self.archetype.jump_propensity() * 0.10 * kinetic_mult).clamp(0.0, 0.04);
                let dash_p =
                    (self.archetype.dash_propensity() * 0.45 * kinetic_mult).clamp(0.0, 0.18);
                let crawl_p = (0.08 * kinetic_mult).clamp(0.0, 0.12);
                let sit_p = (self.archetype.sit_propensity() * 0.45).clamp(0.05, 0.24);

                if roll < jump_p {
                    let grav_scale = self.archetype.gravity_factor().sqrt();
                    let dir = if snapshot.is_facing_left() { -1.0 } else { 1.0 };
                    snapshot.vx = dir * 150.0 * self.archetype.base_speed_factor();
                    snapshot.vy = -370.0 * grav_scale;
                    snapshot.set_grounded(false);
                    snapshot.set_locomotion_state(LocomotionState::Jump);
                    self.desync.reset_with_range((2.8, 5.5));
                } else if roll < jump_p + dash_p && state == LocomotionState::Walk {
                    snapshot.set_locomotion_state(LocomotionState::Run);
                    self.desync.reset_with_range((2.0, 4.2));
                } else if roll < jump_p + dash_p + crawl_p && state == LocomotionState::Walk {
                    snapshot.set_locomotion_state(LocomotionState::FloorCrawl);
                    self.desync.reset_with_range((3.0, 6.0));
                } else if roll < jump_p + dash_p + crawl_p + sit_p {
                    snapshot.set_locomotion_state(LocomotionState::Sitting);
                    self.desync.reset_with_range(scaled_idle_range);
                } else if roll < jump_p + dash_p + crawl_p + sit_p + 0.22 {
                    snapshot.set_locomotion_state(LocomotionState::Idle);
                    self.desync.reset_with_range(scaled_idle_range);
                } else {
                    // StoicWanderer pauses in Idle when lost; standard shells stroll purposefully to walls
                    let uturn_chance = if self.archetype == BehaviorArchetype::StoicWanderer {
                        0.12
                    } else {
                        0.01
                    };
                    if self.desync.next_unit_roll() < uturn_chance {
                        snapshot.set_facing_left(!snapshot.is_facing_left());
                        if self.archetype == BehaviorArchetype::StoicWanderer {
                            snapshot.set_locomotion_state(LocomotionState::Idle);
                            self.desync.reset_with_range((3.5, 7.0));
                            return;
                        }
                    }
                    snapshot.set_locomotion_state(LocomotionState::Walk);
                    self.desync.reset_with_range((5.0, 12.0));
                }
            }

            LocomotionState::ClimbingWall => {
                // Mid-wall jump-off is rare acrobatics (most climbs reach ceiling)
                let jump_off_chance =
                    (self.archetype.jump_propensity() * 0.16 * kinetic_mult).clamp(0.02, 0.10);
                if roll < jump_off_chance {
                    self.wall_jump_off(
                        snapshot,
                        240.0,
                        320.0 * self.archetype.gravity_factor().sqrt(),
                    );
                    self.desync.reset_with_range((3.0, 6.0));
                } else {
                    self.desync.reset_with_range((4.5, 9.0));
                }
            }

            LocomotionState::CeilingCrawl => {
                let keep_crawl = self.archetype.ceiling_crawl_propensity().clamp(0.10, 0.88);
                if roll > keep_crawl {
                    snapshot.vx = 0.0;
                    snapshot.set_climbing(false);
                    if self.archetype == BehaviorArchetype::CosmicFloat {
                        snapshot.set_locomotion_state(LocomotionState::Balloon);
                    } else {
                        snapshot.set_locomotion_state(LocomotionState::Fall);
                    }
                    self.desync.reset_with_range((2.5, 5.5));
                } else {
                    self.desync.reset_with_range((2.5, 6.0));
                }
            }

            _ => {}
        }
    }

    /// Step the fixed-timestep semi-implicit Euler integration for a companion snapshot.
    pub fn step_fixed(
        &mut self,
        snapshot: &mut CompanionStateSnapshot,
        fixed_dt: f32,
        bounds: &ScreenBoundaries,
    ) {
        // Sanitize NaN/Inf inputs
        if !snapshot.x.is_finite() {
            snapshot.x = bounds.min_x;
        }
        if !snapshot.y.is_finite() {
            snapshot.y = bounds.max_y;
        }
        if !snapshot.vx.is_finite() {
            snapshot.vx = 0.0;
        }
        if !snapshot.vy.is_finite() {
            snapshot.vy = 0.0;
        }
        let safe_dt = if fixed_dt.is_finite() {
            fixed_dt.clamp(-1.0, 1.0)
        } else {
            0.0
        };

        // Advance biological phase
        if safe_dt > 0.0 {
            self.biological_phase += safe_dt * std::f32::consts::PI;
            if self.biological_phase > 6_283.185 {
                self.biological_phase -= 6_283.185;
            }
        }

        // Advance squash & stretch spring
        self.spring.step(safe_dt);
        snapshot.scale_x = self.spring.scale_x;
        snapshot.scale_y = self.spring.scale_y;

        // Grabbing a surface is stationary. Dragging or leaving the surface
        // cancels the hold immediately, even before its timer has elapsed.
        if self.surface_hold_seconds > 0.0 {
            if snapshot.locomotion_state_enum().is_wall_state() && !snapshot.is_dragging() {
                self.surface_hold_seconds = (self.surface_hold_seconds - safe_dt).max(0.0);
                snapshot.vx = 0.0;
                snapshot.vy = 0.0;
                snapshot.rotation = 0.0;
                return;
            }
            self.surface_hold_seconds = 0.0;
        }

        // If actively dragging, bypass physics kinematics
        if snapshot.is_dragging() {
            self.drag_history.push(snapshot.vx, snapshot.vy);
            return;
        }

        if self.autonomous_enabled && safe_dt > 0.0 {
            self.drive_autonomous_transitions(snapshot, safe_dt, bounds);
        }

        let id = snapshot.companion_id.max(1);
        let pace = if self.pace_multiplier.is_finite() {
            self.pace_multiplier.clamp(0.25, 2.0)
        } else {
            1.0
        };
        let speed_scale = if self.autonomous_enabled {
            self.archetype.base_speed_factor() * self.physical_preset.speed_multiplier(id) * pace
        } else {
            pace
        };
        let climb_scale = if self.autonomous_enabled {
            self.archetype.climb_speed_factor()
                * self.physical_preset.speed_multiplier(id).max(0.35)
                * pace
        } else {
            pace
        };
        let eff_gravity = self.effective_gravity();

        let state = snapshot.locomotion_state_enum();

        match state {
            LocomotionState::Idle | LocomotionState::Sitting | LocomotionState::Sleeping => {
                // Apply horizontal floor friction
                snapshot.vx -= snapshot.vx * self.floor_friction * safe_dt;
                if snapshot.vx.abs() < 1.0 {
                    snapshot.vx = 0.0;
                }
                snapshot.vy = 0.0;
                snapshot.y = bounds.max_y;
                snapshot.set_grounded(true);
                snapshot.set_climbing(false);
            }

            LocomotionState::Walk
            | LocomotionState::Run
            | LocomotionState::ForagingDash
            | LocomotionState::FloorCrawl => {
                let prev_x = snapshot.x;
                let jitter = self.biological_speed_jitter() * 0.25;
                let base_speed = match state {
                    LocomotionState::Walk => 132.0 * speed_scale,
                    LocomotionState::Run => 225.0 * speed_scale,
                    LocomotionState::ForagingDash => 280.0 * speed_scale.max(0.85),
                    LocomotionState::FloorCrawl => 64.0 * speed_scale,
                    _ => 132.0 * speed_scale,
                };
                let effective_speed = base_speed * (1.0 + jitter);
                let dir = if snapshot.is_facing_left() { -1.0 } else { 1.0 };
                snapshot.vx = dir * effective_speed;
                snapshot.x += snapshot.vx * safe_dt;
                snapshot.y = bounds.max_y;
                snapshot.set_grounded(true);
                snapshot.set_climbing(false);

                // Handle screen horizontal boundaries + autonomous Shimeji wall-climb trigger
                if snapshot.x <= bounds.min_x {
                    snapshot.x = bounds.min_x;
                    let hit_from_inside = prev_x > bounds.min_x
                        && state != LocomotionState::ForagingDash
                        && state != LocomotionState::FloorCrawl;
                    let climb_chance = self.archetype.wall_climb_propensity()
                        * self.physical_preset.kinetic_multiplier(id);
                    if self.autonomous_enabled
                        && hit_from_inside
                        && self.desync.next_unit_roll() < climb_chance
                    {
                        snapshot.set_facing_left(true);
                        snapshot.vx = 0.0;
                        snapshot.set_climbing(true);
                        snapshot.set_grounded(false);
                        snapshot.set_locomotion_state(LocomotionState::ClimbingWall);
                        self.desync.reset_with_range((2.2, 5.5));
                    } else {
                        snapshot.set_facing_left(false);
                        snapshot.vx = snapshot.vx.abs();
                    }
                } else if snapshot.x >= bounds.max_x {
                    snapshot.x = bounds.max_x;
                    let hit_from_inside = prev_x < bounds.max_x
                        && state != LocomotionState::ForagingDash
                        && state != LocomotionState::FloorCrawl;
                    let climb_chance = self.archetype.wall_climb_propensity()
                        * self.physical_preset.kinetic_multiplier(id);
                    if self.autonomous_enabled
                        && hit_from_inside
                        && self.desync.next_unit_roll() < climb_chance
                    {
                        snapshot.set_facing_left(false);
                        snapshot.vx = 0.0;
                        snapshot.set_climbing(true);
                        snapshot.set_grounded(false);
                        snapshot.set_locomotion_state(LocomotionState::ClimbingWall);
                        self.desync.reset_with_range((2.2, 5.5));
                    } else {
                        snapshot.set_facing_left(true);
                        snapshot.vx = -snapshot.vx.abs();
                    }
                }
            }

            LocomotionState::ClimbingWall => {
                // Clamp horizontally flush to nearest wall edge and face toward that wall
                if (snapshot.x - bounds.min_x).abs() <= (bounds.max_x - snapshot.x).abs() {
                    snapshot.x = bounds.min_x;
                    snapshot.set_facing_left(true);
                    snapshot.vx = -snapshot.vx.abs();
                } else {
                    snapshot.x = bounds.max_x;
                    snapshot.set_facing_left(false);
                    snapshot.vx = snapshot.vx.abs();
                }
                // Ascend wall vertically
                let climb_speed = 75.0 * climb_scale * (1.0 + self.biological_speed_jitter());
                snapshot.vy = -climb_speed;
                snapshot.y += snapshot.vy * safe_dt;
                snapshot.vx = 0.0;
                snapshot.set_climbing(true);
                snapshot.set_grounded(false);

                // If reached ceiling, transition to CeilingCrawl (or drop if autonomous roll declines)
                if snapshot.y <= bounds.min_y {
                    snapshot.y = bounds.min_y;
                    let crawl_p = self.archetype.ceiling_crawl_propensity();
                    snapshot.vy = 0.0;
                    if !self.autonomous_enabled || self.desync.next_unit_roll() <= crawl_p.max(0.25)
                    {
                        snapshot.set_facing_left(snapshot.x == bounds.max_x);
                        snapshot.set_locomotion_state(LocomotionState::CeilingCrawl);
                        if self.autonomous_enabled {
                            self.desync.reset_with_range((2.5, 6.5));
                        }
                    } else {
                        snapshot.set_climbing(false);
                        snapshot.set_locomotion_state(LocomotionState::Fall);
                    }
                }
            }

            LocomotionState::CeilingCrawl => {
                let crawl_speed = 60.0 * climb_scale * (1.0 + self.biological_speed_jitter());
                let dir = if snapshot.is_facing_left() { -1.0 } else { 1.0 };
                snapshot.vx = dir * crawl_speed;
                snapshot.x += snapshot.vx * safe_dt;
                snapshot.vy = 0.0;
                snapshot.y = bounds.min_y;
                snapshot.set_climbing(true);
                snapshot.set_grounded(false);

                // Check bounds for crawl
                if snapshot.x <= bounds.min_x {
                    snapshot.x = bounds.min_x;
                    snapshot.set_facing_left(false);
                    snapshot.vx = snapshot.vx.abs();
                } else if snapshot.x >= bounds.max_x {
                    snapshot.x = bounds.max_x;
                    snapshot.set_facing_left(true);
                    snapshot.vx = -snapshot.vx.abs();
                }
            }

            LocomotionState::Jump | LocomotionState::Fall => {
                // Semi-implicit Euler integration: v(t+dt) = v(t) + a*dt; x(t+dt) = x(t) + v(t+dt)*dt
                // Scale a fall by viewport height, preserving jump launch, character
                // gravity and the user's multiplier. Default free fall takes ~0.85s.
                let gravity = if self.viewport_fall && state == LocomotionState::Fall {
                    eff_gravity * (bounds.max_y - bounds.min_y).max(1.0) * (2.8 / 980.0)
                } else {
                    eff_gravity
                };
                snapshot.vy = crate::motion::advance(snapshot.vy, gravity, safe_dt);
                snapshot.vx -= snapshot.vx * self.air_resistance * safe_dt;

                snapshot.x = crate::motion::advance(snapshot.x, snapshot.vx, safe_dt);
                snapshot.y = crate::motion::advance(snapshot.y, snapshot.vy, safe_dt);
                snapshot.set_grounded(false);
                snapshot.set_climbing(false);

                // Ceiling clamp: prevent escaping ceiling (pos.y = pos.y.max(min_y))
                if snapshot.y < bounds.min_y {
                    snapshot.y = snapshot.y.max(bounds.min_y);
                    if snapshot.vy < 0.0 {
                        snapshot.vy = -snapshot.vy * self.bounce_restitution;
                    }
                }

                // Transition from Jump to Fall when downward velocity is positive
                if state == LocomotionState::Jump && snapshot.vy > 0.0 {
                    snapshot.set_locomotion_state(LocomotionState::Fall);
                }

                // Check floor impact
                if snapshot.y >= bounds.max_y {
                    snapshot.y = bounds.max_y;
                    // Bounce or Land
                    // A one-step impact must settle even with high gravity or low Hz.
                    let threshold = if self.viewport_fall {
                        (2.0 * gravity * safe_dt).max(120.0)
                    } else {
                        120.0
                    };
                    if snapshot.vy.abs() > threshold {
                        snapshot.vy = -snapshot.vy * self.bounce_restitution;
                        self.spring.apply_squash(0.8);
                    } else {
                        snapshot.vy = 0.0;
                        snapshot.set_grounded(true);
                        snapshot.set_locomotion_state(LocomotionState::Land);
                        self.spring.apply_squash(0.6);
                    }
                    snapshot.scale_x = self.spring.scale_x;
                    snapshot.scale_y = self.spring.scale_y;
                }

                // Screen left/right wall clamp + bounce facing synchronization
                if snapshot.x <= bounds.min_x {
                    snapshot.x = bounds.min_x;
                    snapshot.vx = -snapshot.vx * self.bounce_restitution;
                    snapshot.set_facing_left(false);
                } else if snapshot.x >= bounds.max_x {
                    snapshot.x = bounds.max_x;
                    snapshot.vx = -snapshot.vx * self.bounce_restitution;
                    snapshot.set_facing_left(true);
                }
            }

            LocomotionState::Balloon => {
                // Buoyant gentle float
                let terminal_buoyancy = 40.0 * self.archetype.gravity_factor().max(0.4);
                if snapshot.vy < terminal_buoyancy {
                    snapshot.vy += eff_gravity * 0.15 * safe_dt;
                } else {
                    snapshot.vy = terminal_buoyancy;
                }

                // Gentle horizontal drift
                let drift = (self.biological_phase * 0.7).sin() * 25.0;
                snapshot.vx = drift;
                snapshot.x = (snapshot.x + snapshot.vx * safe_dt).clamp(bounds.min_x, bounds.max_x);
                if snapshot.x <= bounds.min_x {
                    snapshot.set_facing_left(false);
                } else if snapshot.x >= bounds.max_x {
                    snapshot.set_facing_left(true);
                }
                snapshot.y += snapshot.vy * safe_dt;
                snapshot.set_grounded(false);
                snapshot.set_climbing(false);

                // Ground landing
                if snapshot.y >= bounds.max_y {
                    snapshot.y = bounds.max_y;
                    snapshot.vy = 0.0;
                    snapshot.vx = 0.0;
                    snapshot.set_grounded(true);
                    snapshot.set_locomotion_state(LocomotionState::Land);
                    self.spring.apply_squash(0.4);
                    snapshot.scale_x = self.spring.scale_x;
                    snapshot.scale_y = self.spring.scale_y;
                }
            }

            LocomotionState::Land => {
                snapshot.vx -= snapshot.vx * self.floor_friction * safe_dt;
                snapshot.vy = 0.0;
                snapshot.y = bounds.max_y;
                snapshot.set_grounded(true);
                snapshot.set_climbing(false);
            }

            LocomotionState::MeatFeast
            | LocomotionState::Cheer
            | LocomotionState::DuelCasting
            | LocomotionState::CoupleConverge => {
                // Stationary or grounded social action
                snapshot.vx = 0.0;
                snapshot.vy = 0.0;
                snapshot.y = bounds.max_y;
                snapshot.set_grounded(true);
                snapshot.set_climbing(false);
            }
        }

        // Biological flight banking (grounded walking stays upright with zero rocking wobble, matching 1.0)
        match snapshot.locomotion_state_enum() {
            LocomotionState::Jump | LocomotionState::Fall | LocomotionState::Balloon => {
                snapshot.rotation = (snapshot.vx / 600.0).clamp(-0.18, 0.18);
            }
            LocomotionState::Walk
            | LocomotionState::Run
            | LocomotionState::ForagingDash
            | LocomotionState::FloorCrawl => {
                snapshot.rotation = 0.0;
            }
            _ => {
                // Frame-rate-independent half-life exponential decay (matches 0.72 per 1/60s frame)
                const ROTATION_DECAY_HALF_LIFE_SEC: f32 = 0.03517;
                let decay = 0.5_f32.powf(safe_dt.max(0.0) / ROTATION_DECAY_HALF_LIFE_SEC);
                snapshot.rotation *= decay;
                if snapshot.rotation.abs() < 0.002 {
                    snapshot.rotation = 0.0;
                }
            }
        }

        // Final sanitizer to ensure state attributes are strictly finite
        if !snapshot.x.is_finite() {
            snapshot.x = bounds.min_x;
        }
        if !snapshot.y.is_finite() {
            snapshot.y = bounds.max_y;
        }
        if !snapshot.vx.is_finite() {
            snapshot.vx = 0.0;
        }
        if !snapshot.vy.is_finite() {
            snapshot.vy = 0.0;
        }

        // Update contact shadow opacity based on height off the floor
        let altitude = (bounds.max_y - snapshot.y).max(0.0);
        let shadow_falloff = (1.0 - altitude / 400.0).clamp(0.0, 1.0);
        snapshot.contact_shadow_opacity = 0.45 * shadow_falloff;
        snapshot.contact_shadow_y = bounds.max_y;
    }

    /// Process variable time frame with fixed-timestep accumulator loop.
    pub fn update(
        &mut self,
        snapshot: &mut CompanionStateSnapshot,
        dt_seconds: f32,
        mode: PerformanceMode,
        bounds: &ScreenBoundaries,
    ) {
        let fixed_dt = mode.fixed_dt();
        self.accumulator += dt_seconds;
        // The host multiplies these by shell size and deformation each render.
        // A 90/120 Hz frame between fixed steps must start from raw spring scale.
        snapshot.scale_x = self.spring.scale_x;
        snapshot.scale_y = self.spring.scale_y;

        // Prevent spiral of death on long frame delays
        if self.accumulator > 0.25 {
            self.accumulator = 0.25;
        }

        while self.accumulator >= fixed_dt {
            self.step_fixed(snapshot, fixed_dt, bounds);
            self.accumulator -= fixed_dt;
        }
    }

    /// Release drag with fling momentum computed from velocity history.
    pub fn release_drag(&mut self, snapshot: &mut CompanionStateSnapshot, has_balloon: bool) {
        snapshot.set_dragging(false);
        let (avg_vx, avg_vy) = self.drag_history.average_velocity();
        snapshot.vx = avg_vx;
        snapshot.vy = avg_vy;
        self.drag_history.clear();

        if has_balloon {
            snapshot.set_locomotion_state(LocomotionState::Balloon);
        } else {
            snapshot.set_locomotion_state(LocomotionState::Fall);
        }
    }

    /// Wall jump-off impulse: releases climbing hold and propels companion inward and upward.
    pub fn wall_jump_off(
        &mut self,
        snapshot: &mut CompanionStateSnapshot,
        push_inward_speed: f32,
        upward_impulse: f32,
    ) {
        snapshot.set_climbing(false);
        let inward_dir = if snapshot.is_facing_left() { 1.0 } else { -1.0 };
        snapshot.vx = inward_dir * push_inward_speed.abs();
        snapshot.set_facing_left(inward_dir < 0.0);
        snapshot.set_grounded(false);
        snapshot.vy = -upward_impulse.abs();
        snapshot.set_locomotion_state(LocomotionState::Fall);
    }
}
