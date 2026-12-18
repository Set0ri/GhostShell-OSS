use serde::{Deserialize, Serialize};
use std::f32::consts::TAU;

/// 8 Canonical Behavioral Personality Archetypes ported 1:1 from v1 `behavior_archetypes.js`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum BehaviorArchetype {
    Hyperactive = 0,
    #[default]
    StoicWanderer = 1,
    TimidCurious = 2,
    CosmicFloat = 3,
    AloofConfident = 4,
    ChibiCelebrator = 5,
    MethodicalNavigator = 6,
    DynamicRusher = 7,
}

impl BehaviorArchetype {
    pub const ALL: [BehaviorArchetype; 8] = [
        BehaviorArchetype::Hyperactive,
        BehaviorArchetype::StoicWanderer,
        BehaviorArchetype::TimidCurious,
        BehaviorArchetype::CosmicFloat,
        BehaviorArchetype::AloofConfident,
        BehaviorArchetype::ChibiCelebrator,
        BehaviorArchetype::MethodicalNavigator,
        BehaviorArchetype::DynamicRusher,
    ];

    pub fn name(self) -> &'static str {
        match self {
            Self::Hyperactive => "HYPERACTIVE",
            Self::StoicWanderer => "STOIC_WANDERER",
            Self::TimidCurious => "TIMID_CURIOUS",
            Self::CosmicFloat => "COSMIC_FLOAT",
            Self::AloofConfident => "ALOOF_CONFIDENT",
            Self::ChibiCelebrator => "CHIBI_CELEBRATOR",
            Self::MethodicalNavigator => "METHODICAL_NAVIGATOR",
            Self::DynamicRusher => "DYNAMIC_RUSHER",
        }
    }

    pub fn from_id(raw: &str) -> Self {
        match raw.trim().to_ascii_uppercase().as_str() {
            "HYPERACTIVE" => Self::Hyperactive,
            "STOIC_WANDERER" => Self::StoicWanderer,
            "TIMID_CURIOUS" => Self::TimidCurious,
            "COSMIC_FLOAT" => Self::CosmicFloat,
            "ALOOF_CONFIDENT" => Self::AloofConfident,
            "CHIBI_CELEBRATOR" => Self::ChibiCelebrator,
            "METHODICAL_NAVIGATOR" | "SCHOLAR_MENTOR" => Self::MethodicalNavigator,
            "DYNAMIC_RUSHER" | "DYNAMIC_SPEEDSTER" => Self::DynamicRusher,
            _ => Self::StoicWanderer,
        }
    }

    /// Speed multiplier factor for horizontal locomotion.
    pub fn base_speed_factor(self) -> f32 {
        match self {
            Self::Hyperactive => 1.25,
            Self::StoicWanderer => 0.85,
            Self::TimidCurious => 0.95,
            Self::CosmicFloat => 0.75,
            Self::AloofConfident => 1.10,
            Self::ChibiCelebrator => 1.05,
            Self::MethodicalNavigator => 0.95,
            Self::DynamicRusher => 1.20,
        }
    }

    /// Wall and ceiling climb speed multiplier factor.
    pub fn climb_speed_factor(self) -> f32 {
        match self {
            Self::Hyperactive => 1.15,
            Self::StoicWanderer => 0.70,
            Self::TimidCurious => 1.10,
            Self::CosmicFloat => 0.80,
            Self::AloofConfident => 1.20,
            Self::ChibiCelebrator => 1.05,
            Self::MethodicalNavigator => 0.85,
            Self::DynamicRusher => 1.10,
        }
    }

    /// Gravity multiplier factor (`0.40x` zero-g orbital drift for `CosmicFloat`).
    pub fn gravity_factor(self) -> f32 {
        match self {
            Self::Hyperactive => 1.00,
            Self::StoicWanderer => 1.05,
            Self::TimidCurious => 0.95,
            Self::CosmicFloat => 0.40,
            Self::AloofConfident => 0.90,
            Self::ChibiCelebrator => 0.95,
            Self::MethodicalNavigator => 1.00,
            Self::DynamicRusher => 1.00,
        }
    }

    /// Base dwell/idle duration range in seconds (min, max).
    pub fn idle_duration_range(self) -> (f32, f32) {
        match self {
            Self::Hyperactive => (4.0, 7.5),
            Self::DynamicRusher => (4.0, 8.5),
            Self::ChibiCelebrator => (4.5, 9.5),
            Self::TimidCurious => (5.0, 10.5),
            Self::MethodicalNavigator => (5.5, 12.0),
            Self::AloofConfident => (6.0, 13.0),
            Self::CosmicFloat => (6.5, 14.0),
            Self::StoicWanderer => (8.0, 15.0),
        }
    }

    /// Jump frequency propensity factor (0.0 to 1.0).
    pub fn jump_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.22,
            Self::StoicWanderer => 0.03,
            Self::TimidCurious => 0.20,
            Self::CosmicFloat => 0.32,
            Self::AloofConfident => 0.15,
            Self::ChibiCelebrator => 0.22,
            Self::MethodicalNavigator => 0.08,
            Self::DynamicRusher => 0.16,
        }
    }

    /// Wall climb propensity factor (0.0 to 1.0).
    pub fn wall_climb_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.45,
            Self::StoicWanderer => 0.15,
            Self::TimidCurious => 0.70,
            Self::CosmicFloat => 0.50,
            Self::AloofConfident => 0.40,
            Self::ChibiCelebrator => 0.55,
            Self::MethodicalNavigator => 0.20,
            Self::DynamicRusher => 0.35,
        }
    }

    /// Ceiling crawl retention propensity factor (0.0 to 1.0).
    pub fn ceiling_crawl_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.50,
            Self::StoicWanderer => 0.10,
            Self::TimidCurious => 0.35,
            Self::CosmicFloat => 0.85,
            Self::AloofConfident => 0.65,
            Self::ChibiCelebrator => 0.45,
            Self::MethodicalNavigator => 0.15,
            Self::DynamicRusher => 0.30,
        }
    }

    /// Run / burst dash propensity factor (0.0 to 1.0).
    pub fn dash_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.22,
            Self::StoicWanderer => 0.04,
            Self::TimidCurious => 0.08,
            Self::CosmicFloat => 0.02,
            Self::AloofConfident => 0.20,
            Self::ChibiCelebrator => 0.12,
            Self::MethodicalNavigator => 0.10,
            Self::DynamicRusher => 0.26,
        }
    }

    /// Sitting affinity propensity factor (0.0 to 1.0).
    pub fn sit_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.08,
            Self::StoicWanderer => 0.42,
            Self::TimidCurious => 0.25,
            Self::CosmicFloat => 0.15,
            Self::AloofConfident => 0.30,
            Self::ChibiCelebrator => 0.15,
            Self::MethodicalNavigator => 0.32,
            Self::DynamicRusher => 0.18,
        }
    }

    /// Napping / sleeping propensity factor (0.0 to 1.0).
    pub fn nap_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.03,
            Self::StoicWanderer => 0.26,
            Self::TimidCurious => 0.08,
            Self::CosmicFloat => 0.10,
            Self::AloofConfident => 0.08,
            Self::ChibiCelebrator => 0.04,
            Self::MethodicalNavigator => 0.08,
            Self::DynamicRusher => 0.05,
        }
    }

    /// Celebratory cheer propensity factor (0.0 to 1.0).
    pub fn cheer_propensity(self) -> f32 {
        match self {
            Self::Hyperactive => 0.18,
            Self::StoicWanderer => 0.05,
            Self::TimidCurious => 0.12,
            Self::CosmicFloat => 0.12,
            Self::AloofConfident => 0.08,
            Self::ChibiCelebrator => 0.38,
            Self::MethodicalNavigator => 0.10,
            Self::DynamicRusher => 0.14,
        }
    }
}

/// Resolved Physical Behavior modulation preset applied on top of a shell's `BehaviorArchetype`.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Default, Serialize, Deserialize)]
pub enum PhysicalBehaviorPreset {
    #[default]
    Default,
    Idle,
    Zen,
    Chill,
    Balanced,
    Active,
    Emotional,
    Random,
}

impl PhysicalBehaviorPreset {
    pub fn from_name(raw: &str) -> Self {
        match raw.trim().to_ascii_lowercase().as_str() {
            "idle" => Self::Idle,
            "zen" => Self::Zen,
            "chill" => Self::Chill,
            "balanced" => Self::Balanced,
            "active" => Self::Active,
            "emotional" => Self::Emotional,
            "random" => Self::Random,
            _ => Self::Default,
        }
    }

    /// Speed multiplier applied to archetype locomotion speed.
    pub fn speed_multiplier(self, instance_id: u32) -> f32 {
        match self {
            Self::Default | Self::Balanced => 1.0,
            Self::Idle => 0.0,
            Self::Zen => 0.25,
            Self::Chill => 0.65,
            Self::Active => 1.35,
            Self::Emotional => 1.15,
            Self::Random => {
                let r = ((instance_id.wrapping_mul(1664525).wrapping_add(1013904223) >> 16) as f32)
                    / 65536.0;
                0.55 + r * 0.95
            }
        }
    }

    /// Dwell duration multiplier (higher = longer rests).
    pub fn dwell_multiplier(self, instance_id: u32) -> f32 {
        match self {
            Self::Default | Self::Balanced => 1.0,
            Self::Idle => 8.0,
            Self::Zen => 4.0,
            Self::Chill => 1.8,
            Self::Active => 0.45,
            Self::Emotional => 0.65,
            Self::Random => {
                let r =
                    ((instance_id.wrapping_mul(22695477).wrapping_add(1) >> 16) as f32) / 65536.0;
                0.45 + r * 1.65
            }
        }
    }

    /// Climb/jump/dash energy multiplier.
    pub fn kinetic_multiplier(self, instance_id: u32) -> f32 {
        match self {
            Self::Default => 1.0,
            Self::Idle => 0.0,
            Self::Zen => 0.12,
            Self::Chill => 0.45,
            Self::Balanced => 0.95,
            Self::Active => 1.60,
            Self::Emotional => 1.35,
            Self::Random => {
                let r = ((instance_id.wrapping_mul(1103515245).wrapping_add(12345) >> 16) as f32)
                    / 65536.0;
                0.30 + r * 1.40
            }
        }
    }
}

/// Biological Phase Desynchronization Tracker.
///
/// Ensures companions in a swarm don't act in robotic synchrony by maintaining
/// individual randomized timers and phase offsets.
#[derive(Debug, Clone, Copy)]
pub struct DesyncTracker {
    pub timer_seconds: f32,
    pub target_duration: f32,
    pub seed_offset: f32,
}

impl DesyncTracker {
    pub fn new(instance_id: u32, base_range: (f32, f32)) -> Self {
        let (min, max) = base_range;
        // Deterministic pseudo-random seed from instance_id
        let pseudo_random = ((instance_id.wrapping_mul(2654435761) >> 16) as f32) / 65536.0;
        let target = min + pseudo_random * (max - min);
        Self {
            timer_seconds: 0.0,
            target_duration: target.max(0.1),
            seed_offset: (pseudo_random * TAU).max(0.137), // non-zero seed in (0, 2*PI]
        }
    }

    pub fn tick(&mut self, dt: f32) -> bool {
        self.timer_seconds += dt;
        if self.timer_seconds >= self.target_duration {
            self.timer_seconds = 0.0;
            true
        } else {
            false
        }
    }

    /// Advance and return a deterministic pseudo-random float in `[0.0, 1.0)`.
    pub fn next_unit_roll(&mut self) -> f32 {
        let phi = (1.0_f32 + 5.0_f32.sqrt()) * 0.5;
        let next_seed = (self.seed_offset * phi + 0.381_966).fract();
        self.seed_offset = if next_seed <= 0.0001 {
            0.381_966
        } else {
            next_seed
        };
        self.seed_offset
    }

    pub fn reset_with_range(&mut self, range: (f32, f32)) {
        let (min, max) = range;
        let roll = self.next_unit_roll();
        self.target_duration = (min + roll * (max - min)).max(0.1);
        self.timer_seconds = 0.0;
    }
}
