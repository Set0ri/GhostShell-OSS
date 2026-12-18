use ghostnshell_core::kinematics::ScreenBoundaries;
use serde::{Deserialize, Serialize};

/// Strongly-typed screen edge / border conditions.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum BorderCondition {
    Floor,
    LeftWall,
    RightWall,
    Ceiling,
    Air,
}

impl BorderCondition {
    pub fn name(self) -> &'static str {
        match self {
            Self::Floor => "Floor",
            Self::LeftWall => "LeftWall",
            Self::RightWall => "RightWall",
            Self::Ceiling => "Ceiling",
            Self::Air => "Air",
        }
    }

    #[inline]
    pub fn is_wall(self) -> bool {
        matches!(self, Self::LeftWall | Self::RightWall)
    }

    #[inline]
    pub fn is_boundary(self) -> bool {
        !matches!(self, Self::Air)
    }
}

/// Boundary detector with configurable edge proximity threshold.
#[derive(Debug, Clone, Copy)]
pub struct BoundaryDetector {
    pub wall_threshold_px: f32,
    pub floor_threshold_px: f32,
    pub ceiling_threshold_px: f32,
}

impl Default for BoundaryDetector {
    fn default() -> Self {
        Self {
            wall_threshold_px: 24.0,
            floor_threshold_px: 16.0,
            ceiling_threshold_px: 24.0,
        }
    }
}

impl BoundaryDetector {
    pub fn new(wall_thresh: f32, floor_thresh: f32, ceiling_thresh: f32) -> Self {
        Self {
            wall_threshold_px: wall_thresh,
            floor_threshold_px: floor_thresh,
            ceiling_threshold_px: ceiling_thresh,
        }
    }

    /// Detect the primary border condition for an entity at (x, y) with bounding dimensions.
    pub fn detect_condition(&self, x: f32, y: f32, bounds: &ScreenBoundaries) -> BorderCondition {
        // Floor has highest precedence for ground locomotion
        if y >= bounds.max_y - self.floor_threshold_px {
            return BorderCondition::Floor;
        }

        // Ceiling
        if y <= bounds.min_y + self.ceiling_threshold_px {
            return BorderCondition::Ceiling;
        }

        // Left wall
        if x <= bounds.min_x + self.wall_threshold_px {
            return BorderCondition::LeftWall;
        }

        // Right wall
        if x >= bounds.max_x - self.wall_threshold_px {
            return BorderCondition::RightWall;
        }

        BorderCondition::Air
    }
}
