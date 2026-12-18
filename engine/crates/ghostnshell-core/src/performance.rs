use serde::{Deserialize, Serialize};

/// Performance Modes for GhostNShell 2.0 Engine.
///
/// Each mode provides deterministic hardware pacing, fixed physics step sizes,
/// and target frame tick budgets.
#[derive(Debug, Clone, Copy, PartialEq, Default, Serialize, Deserialize)]
pub enum PerformanceMode {
    /// 120 Hz display target, 120 Hz fixed physics, <= 0.35 ms tick budget.
    HighestPerformance,
    /// 60 Hz display target, 60 Hz fixed physics, <= 0.50 ms tick budget.
    #[default]
    Balanced,
    /// 60-144 Hz display target, 120 Hz physics with spline smoothing, <= 0.80 ms tick budget.
    HighestQuality,
    /// Custom user-configured target between 15 and 240 FPS (physics 15–500 Hz).
    Custom {
        target_fps: u32,
        physics_hz: u32,
        max_tick_ms: f32,
    },
}

impl PerformanceMode {
    /// Target physics tick rate in Hertz (Hz).
    pub fn physics_hz(&self) -> u32 {
        match self {
            Self::HighestPerformance => 120,
            Self::Balanced => 60,
            Self::HighestQuality => 120,
            Self::Custom { physics_hz, .. } => (*physics_hz).clamp(15, 500),
        }
    }

    /// Fixed delta time (dt) in seconds per physics step.
    pub fn fixed_dt(&self) -> f32 {
        1.0 / (self.physics_hz() as f32)
    }

    /// Display refresh target in frames per second (FPS).
    pub fn target_fps(&self) -> u32 {
        match self {
            Self::HighestPerformance => 120,
            Self::Balanced => 60,
            Self::HighestQuality => 120,
            Self::Custom { target_fps, .. } => (*target_fps).clamp(15, 240),
        }
    }

    /// Maximum permissible engine swarm tick time budget in milliseconds.
    pub fn max_tick_budget_ms(&self) -> f32 {
        match self {
            Self::HighestPerformance => 0.35,
            Self::Balanced => 0.50,
            Self::HighestQuality => 0.80,
            Self::Custom { max_tick_ms, .. } => *max_tick_ms,
        }
    }

    /// Full frame budget duration in milliseconds (1000 / FPS).
    pub fn frame_budget_ms(&self) -> f32 {
        1000.0 / (self.target_fps() as f32)
    }

    /// Ratio of tick budget to total frame duration.
    pub fn tick_budget_ratio(&self) -> f32 {
        self.max_tick_budget_ms() / self.frame_budget_ms()
    }
}
