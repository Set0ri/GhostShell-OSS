use serde::{Deserialize, Serialize};

/// 8 Sequential Couple Stages for Companion Romance Progression.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum CoupleStage {
    Stage0Bump = 0,
    Stage1StumbleOrBlush = 1,
    Stage2GlanceOrHands = 2,
    Stage3BlushOrLean = 3,
    Stage4HoldHandsOrHug = 4,
    Stage5LeanOrWhisper = 5,
    Stage6EmbraceOrCuddle = 6,
    Stage7Kiss = 7,
}

impl CoupleStage {
    pub const CANONICAL_NAMES: [&'static str; 8] = [
        "couple_bump",
        "couple_stumble",
        "couple_glance",
        "couple_blush",
        "couple_hold_hands",
        "couple_lean",
        "couple_embrace",
        "couple_kiss",
    ];

    pub const ALTERNATIVE_NAMES: [&'static str; 8] = [
        "couple_bump",
        "couple_blush",
        "couple_hold_hands",
        "couple_lean",
        "couple_hug",
        "couple_whisper",
        "couple_cuddle",
        "couple_kiss",
    ];

    pub fn from_index(index: usize) -> Self {
        match index {
            0 => Self::Stage0Bump,
            1 => Self::Stage1StumbleOrBlush,
            2 => Self::Stage2GlanceOrHands,
            3 => Self::Stage3BlushOrLean,
            4 => Self::Stage4HoldHandsOrHug,
            5 => Self::Stage5LeanOrWhisper,
            6 => Self::Stage6EmbraceOrCuddle,
            _ => Self::Stage7Kiss,
        }
    }

    pub fn to_index(self) -> usize {
        self as usize
    }

    pub fn name(self) -> &'static str {
        Self::CANONICAL_NAMES[self.to_index()]
    }

    pub fn from_name(name: &str) -> Option<Self> {
        let n = name.trim();
        for (idx, &canon) in Self::CANONICAL_NAMES.iter().enumerate() {
            if n.eq_ignore_ascii_case(canon) {
                return Some(Self::from_index(idx));
            }
        }
        for (idx, &alt) in Self::ALTERNATIVE_NAMES.iter().enumerate() {
            if n.eq_ignore_ascii_case(alt) {
                return Some(Self::from_index(idx));
            }
        }
        None
    }
}

/// Generic Companion Couple Progression State Machine.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CoupleProgressionState {
    pub current_stage_index: i32,
    pub is_active: bool,
    pub stage_timer_seconds: f32,
    pub auto_advance_interval: f32,
}

impl Default for CoupleProgressionState {
    fn default() -> Self {
        Self {
            current_stage_index: -1,
            is_active: false,
            stage_timer_seconds: 0.0,
            auto_advance_interval: 5.0,
        }
    }
}

/// Generic Couple Progression Engine decoupled from hardcoded franchise roles.
/// Default partners: Kaori ↔ Vesper.
pub struct CoupleProgressionEngine;

impl CoupleProgressionEngine {
    pub const DEFAULT_PARTNER_A: &'static str = "kaori";
    pub const DEFAULT_PARTNER_B: &'static str = "vesper";

    /// Advance to the next couple stage (clamped at stage 7 `couple_kiss`).
    /// Applies spatial convergence: companions move 35% closer toward each other's midpoint.
    pub fn advance_stage(
        current_idx: i32,
        partner_a_x: &mut f32,
        partner_b_x: &mut f32,
    ) -> (usize, &'static str) {
        let next_idx = if current_idx < 0 {
            0
        } else if current_idx >= 7 {
            7
        } else {
            (current_idx + 1) as usize
        };

        // Convergence impulse: 35% toward mutual center
        let mid_x = (*partner_a_x + *partner_b_x) / 2.0;
        *partner_a_x += (mid_x - *partner_a_x) * 0.35;
        *partner_b_x += (mid_x - *partner_b_x) * 0.35;

        let stage = CoupleStage::from_index(next_idx);
        (next_idx, stage.name())
    }

    /// Step autonomous progression given elapsed seconds.
    /// If within social proximity (`distance <= 320px`) and timer triggers, advances to next stage.
    pub fn tick_autonomous(
        state: &mut CoupleProgressionState,
        dt_seconds: f32,
        partner_a_x: &mut f32,
        partner_b_x: &mut f32,
    ) -> Option<(usize, &'static str)> {
        let dist = (*partner_a_x - *partner_b_x).abs();
        if dist > crate::foveated::SwarmFoveatedTier::SOCIAL_MAX {
            // Out of social range (> 320px), pause timer
            return None;
        }

        state.stage_timer_seconds += dt_seconds;
        if state.stage_timer_seconds >= state.auto_advance_interval {
            state.stage_timer_seconds = 0.0;
            if state.current_stage_index < 7 {
                let (next_idx, name) =
                    Self::advance_stage(state.current_stage_index, partner_a_x, partner_b_x);
                state.current_stage_index = next_idx as i32;
                state.is_active = true;
                return Some((next_idx, name));
            }
        }
        None
    }

    /// 2D Euclidean proximity variant of `tick_autonomous` (`distance <= 320px`).
    pub fn tick_autonomous_2d(
        state: &mut CoupleProgressionState,
        dt_seconds: f32,
        partner_a_x: &mut f32,
        partner_a_y: f32,
        partner_b_x: &mut f32,
        partner_b_y: f32,
    ) -> Option<(usize, &'static str)> {
        let dx = *partner_a_x - *partner_b_x;
        let dy = partner_a_y - partner_b_y;
        let dist = (dx * dx + dy * dy).sqrt();
        if dist > crate::foveated::SwarmFoveatedTier::SOCIAL_MAX {
            return None;
        }
        Self::tick_autonomous(state, dt_seconds, partner_a_x, partner_b_x)
    }

    /// Set manual stage directly.
    pub fn set_stage_manual(
        state: &mut CoupleProgressionState,
        target_stage: CoupleStage,
        partner_a_x: &mut f32,
        partner_b_x: &mut f32,
    ) -> (usize, &'static str) {
        state.current_stage_index = target_stage.to_index() as i32;
        state.is_active = true;
        state.stage_timer_seconds = 0.0;

        // Apply spatial convergence
        let mid_x = (*partner_a_x + *partner_b_x) / 2.0;
        *partner_a_x += (mid_x - *partner_a_x) * 0.35;
        *partner_b_x += (mid_x - *partner_b_x) * 0.35;

        (target_stage.to_index(), target_stage.name())
    }
}

/// Backwards-compatible alias for existing tests and call sites.
pub type HarryDracoRomanceEngine = CoupleProgressionEngine;
pub type RivalryRomanceEngine = CoupleProgressionEngine;
