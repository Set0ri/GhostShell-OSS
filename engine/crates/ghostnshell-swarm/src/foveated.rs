use ghostnshell_spatial::grid::{FoveatedTier, NeighborMatch, SpatialHashGrid};
use serde::{Deserialize, Serialize};

/// 4 Canonical Unified Distance Tiers for Swarm Foveated Awareness (`grid.rs` == `foveated.rs`):
/// - Contact: $d \le 48\text{px}$
/// - Near: $48\text{px} < d \le 160\text{px}$
/// - Social: $160\text{px} < d \le 320\text{px}$
/// - Peripheral: $320\text{px} < d \le 640\text{px}$
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum SwarmFoveatedTier {
    Contact = 0,
    Near = 1,
    Social = 2,
    Peripheral = 3,
}

impl SwarmFoveatedTier {
    pub const CONTACT_MAX: f32 = FoveatedTier::TIER_CONTACT_MAX;
    pub const NEAR_MAX: f32 = FoveatedTier::TIER_NEAR_MAX;
    pub const SOCIAL_MAX: f32 = FoveatedTier::TIER_SOCIAL_MAX;
    pub const PERIPHERAL_MAX: f32 = FoveatedTier::TIER_PERIPHERAL_MAX;

    #[inline]
    pub fn classify_distance(dist_px: f32) -> Option<Self> {
        FoveatedTier::classify_distance(dist_px).map(Self::from_spatial_tier)
    }

    #[inline]
    pub const fn from_spatial_tier(tier: FoveatedTier) -> Self {
        match tier {
            FoveatedTier::Contact => Self::Contact,
            FoveatedTier::Near => Self::Near,
            FoveatedTier::Social => Self::Social,
            FoveatedTier::Peripheral => Self::Peripheral,
        }
    }

    #[inline]
    pub const fn to_spatial_tier(self) -> FoveatedTier {
        match self {
            Self::Contact => FoveatedTier::Contact,
            Self::Near => FoveatedTier::Near,
            Self::Social => FoveatedTier::Social,
            Self::Peripheral => FoveatedTier::Peripheral,
        }
    }

    pub const fn name(self) -> &'static str {
        match self {
            Self::Contact => "CONTACT",
            Self::Near => "NEAR",
            Self::Social => "SOCIAL",
            Self::Peripheral => "PERIPHERAL",
        }
    }
}

/// Swarm-level neighbor perception match with precise tier.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SwarmNeighbor {
    pub companion_id: u32,
    pub distance: f32,
    pub tier: SwarmFoveatedTier,
    pub dx: f32,
    pub dy: f32,
    pub is_companion: bool,
}

/// Foveated sensory perception system powered by `SpatialHashGrid`.
#[derive(Debug, Default, Clone)]
pub struct FoveatedPerceptionSystem {
    matches_buf: Vec<NeighborMatch>,
}

impl FoveatedPerceptionSystem {
    pub fn new() -> Self {
        Self {
            matches_buf: Vec::with_capacity(64),
        }
    }

    /// Query all surrounding companions and entities within peripheral range (<= 640px)
    /// classified into the 4 unified foveated tiers and ordered nearest-first.
    pub fn scan_neighbors(
        &mut self,
        grid: &SpatialHashGrid,
        origin_id: u32,
        x: f32,
        y: f32,
    ) -> Vec<SwarmNeighbor> {
        let mut results = Vec::new();
        self.scan_into(grid, origin_id, x, y, &mut results);
        results
    }

    /// Reuse one scratch vector for all actors in a simulation pass.
    pub fn scan_into(
        &mut self,
        grid: &SpatialHashGrid,
        origin_id: u32,
        x: f32,
        y: f32,
        results: &mut Vec<SwarmNeighbor>,
    ) {
        results.clear();
        grid.query_neighbors(
            origin_id,
            x,
            y,
            SwarmFoveatedTier::PERIPHERAL_MAX,
            &mut self.matches_buf,
        );

        results.reserve(self.matches_buf.len());
        for m in &self.matches_buf {
            if let Some(tier) = SwarmFoveatedTier::classify_distance(m.distance) {
                results.push(SwarmNeighbor {
                    companion_id: m.entity_id,
                    distance: m.distance,
                    tier,
                    dx: m.dx,
                    dy: m.dy,
                    is_companion: m.is_companion,
                });
            }
        }
        results.sort_by(|a, b| {
            a.distance
                .total_cmp(&b.distance)
                .then_with(|| a.companion_id.cmp(&b.companion_id))
        });
    }
}
