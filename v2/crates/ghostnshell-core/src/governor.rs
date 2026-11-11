use crate::performance::PerformanceMode;
use serde::{Deserialize, Serialize};

/// Feature flags governed dynamically by hardware performance and tick load.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum FeatureFlag {
    StreamingSpeech,
    AutonomousTools,
    LiveVisionStream,
    DevTelemetryHud,
    VolumetricHd2dBg,
}

/// Feature Eligibility Governor.
///
/// Decides whether computationally intensive subsystems are allowed to run
/// without exceeding the frame budget.
#[derive(Debug, Clone)]
pub struct FeatureEligibilityGovernor {
    pub mode: PerformanceMode,
    pub rolling_tick_ms: f32,
    pub history_alpha: f32,
}

impl Default for FeatureEligibilityGovernor {
    fn default() -> Self {
        Self {
            mode: PerformanceMode::Balanced,
            rolling_tick_ms: 0.20,
            history_alpha: 0.10,
        }
    }
}

impl FeatureEligibilityGovernor {
    pub fn new(mode: PerformanceMode) -> Self {
        Self {
            mode,
            rolling_tick_ms: 0.20,
            history_alpha: 0.10,
        }
    }

    /// Record a measured frame tick duration (in ms) into exponential moving average.
    pub fn record_tick_ms(&mut self, tick_ms: f32) {
        self.rolling_tick_ms =
            (1.0 - self.history_alpha) * self.rolling_tick_ms + self.history_alpha * tick_ms;
    }

    /// Check if a specific feature is eligible to run in the current frame.
    pub fn is_eligible(&self, feature: FeatureFlag) -> bool {
        let budget_ms = self.mode.max_tick_budget_ms();
        let headroom = budget_ms - self.rolling_tick_ms;

        match feature {
            FeatureFlag::DevTelemetryHud => true, // Telemetry HUD always available
            FeatureFlag::StreamingSpeech => headroom > 0.05,
            FeatureFlag::AutonomousTools => headroom > 0.08,
            FeatureFlag::VolumetricHd2dBg => match self.mode {
                PerformanceMode::HighestPerformance => false, // prioritize pure raw speed
                PerformanceMode::Balanced => headroom > 0.12,
                PerformanceMode::HighestQuality => true,
                PerformanceMode::Custom { .. } => headroom > 0.10,
            },
            FeatureFlag::LiveVisionStream => match self.mode {
                PerformanceMode::HighestPerformance => headroom > 0.10,
                PerformanceMode::Balanced => headroom > 0.15,
                PerformanceMode::HighestQuality => headroom > 0.10,
                PerformanceMode::Custom { .. } => headroom > 0.15,
            },
        }
    }
}
