use serde::{Deserialize, Serialize};

/// 16-State Locomotion and Behavior State Machine for GhostNShell 2.0.
///
/// Designed with zero heap overhead and compact `u8` representation.
#[repr(u8)]
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum LocomotionState {
    Idle = 0,
    Walk = 1,
    Run = 2,
    Jump = 3,
    Fall = 4,
    Land = 5,
    ClimbingWall = 6,
    CeilingCrawl = 7,
    Sitting = 8,
    Sleeping = 9,
    Balloon = 10,
    MeatFeast = 11,
    Cheer = 12,
    DuelCasting = 13,
    CoupleConverge = 14,
    ForagingDash = 15,
    FloorCrawl = 16,
}

impl LocomotionState {
    pub const ALL: [LocomotionState; 17] = [
        LocomotionState::Idle,
        LocomotionState::Walk,
        LocomotionState::Run,
        LocomotionState::Jump,
        LocomotionState::Fall,
        LocomotionState::Land,
        LocomotionState::ClimbingWall,
        LocomotionState::CeilingCrawl,
        LocomotionState::Sitting,
        LocomotionState::Sleeping,
        LocomotionState::Balloon,
        LocomotionState::MeatFeast,
        LocomotionState::Cheer,
        LocomotionState::DuelCasting,
        LocomotionState::CoupleConverge,
        LocomotionState::ForagingDash,
        LocomotionState::FloorCrawl,
    ];

    #[inline]
    pub const fn to_u8(self) -> u8 {
        self as u8
    }

    #[inline]
    pub const fn from_u8(value: u8) -> Option<Self> {
        match value {
            0 => Some(Self::Idle),
            1 => Some(Self::Walk),
            2 => Some(Self::Run),
            3 => Some(Self::Jump),
            4 => Some(Self::Fall),
            5 => Some(Self::Land),
            6 => Some(Self::ClimbingWall),
            7 => Some(Self::CeilingCrawl),
            8 => Some(Self::Sitting),
            9 => Some(Self::Sleeping),
            10 => Some(Self::Balloon),
            11 => Some(Self::MeatFeast),
            12 => Some(Self::Cheer),
            13 => Some(Self::DuelCasting),
            14 => Some(Self::CoupleConverge),
            15 => Some(Self::ForagingDash),
            16 => Some(Self::FloorCrawl),
            _ => None,
        }
    }

    pub const fn name(self) -> &'static str {
        match self {
            Self::Idle => "IDLE",
            Self::Walk => "WALK",
            Self::Run => "RUN",
            Self::Jump => "JUMP",
            Self::Fall => "FALL",
            Self::Land => "LAND",
            Self::ClimbingWall => "CLIMBING_WALL",
            Self::CeilingCrawl => "CEILING_CRAWL",
            Self::Sitting => "SITTING",
            Self::Sleeping => "SLEEPING",
            Self::Balloon => "BALLOON",
            Self::MeatFeast => "MEAT_FEAST",
            Self::Cheer => "CHEER",
            Self::DuelCasting => "DUEL_CASTING",
            Self::CoupleConverge => "COUPLE_CONVERGE",
            Self::ForagingDash => "FORAGING_DASH",
            Self::FloorCrawl => "FLOOR_CRAWL",
        }
    }

    #[inline]
    pub const fn is_ground_state(self) -> bool {
        matches!(
            self,
            Self::Idle
                | Self::Walk
                | Self::Run
                | Self::Land
                | Self::Sitting
                | Self::Sleeping
                | Self::MeatFeast
                | Self::Cheer
                | Self::DuelCasting
                | Self::CoupleConverge
                | Self::ForagingDash
                | Self::FloorCrawl
        )
    }

    #[inline]
    pub const fn is_aerial_state(self) -> bool {
        matches!(self, Self::Jump | Self::Fall | Self::Balloon)
    }

    #[inline]
    pub const fn is_wall_state(self) -> bool {
        matches!(self, Self::ClimbingWall | Self::CeilingCrawl)
    }

    #[inline]
    pub const fn is_interactive_or_social(self) -> bool {
        matches!(
            self,
            Self::DuelCasting
                | Self::CoupleConverge
                | Self::ForagingDash
                | Self::MeatFeast
                | Self::Cheer
        )
    }

    #[inline]
    pub const fn can_transition_to(self, target: LocomotionState) -> bool {
        match self {
            Self::Sleeping => matches!(target, Self::Idle | Self::Sleeping),
            Self::ClimbingWall => matches!(
                target,
                Self::ClimbingWall
                    | Self::CeilingCrawl
                    | Self::Jump
                    | Self::Fall
                    | Self::Balloon
                    | Self::Idle
            ),
            Self::CeilingCrawl => matches!(
                target,
                Self::CeilingCrawl | Self::ClimbingWall | Self::Fall | Self::Balloon | Self::Jump
            ),
            Self::Balloon => matches!(target, Self::Balloon | Self::Fall | Self::Land | Self::Idle),
            _ => true,
        }
    }
}
