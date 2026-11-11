use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Supported animation formats across GhostNShell 2.0.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AnimationFormat {
    Gif,
    Strip1xN,
    Cel24fps,
    Atlas6x6,
    VectorRig,
}

impl AnimationFormat {
    pub fn as_str(&self) -> &'static str {
        match self {
            Self::Gif => "GIF",
            Self::Strip1xN => "STRIP_1XN",
            Self::Cel24fps => "CEL_24FPS",
            Self::Atlas6x6 => "ATLAS_6X6",
            Self::VectorRig => "VECTOR_RIG",
        }
    }

    pub fn from_str_name(name: &str) -> Option<Self> {
        match name.to_uppercase().as_str() {
            "GIF" => Some(Self::Gif),
            "STRIP_1XN" | "STRIP" => Some(Self::Strip1xN),
            "CEL_24FPS" | "CEL" => Some(Self::Cel24fps),
            "ATLAS_6X6" | "ATLAS" => Some(Self::Atlas6x6),
            "VECTOR_RIG" | "RIG" => Some(Self::VectorRig),
            _ => None,
        }
    }
}

/// Normalized UV sub-rectangle inside a sprite sheet or texture.
/// [u_min, v_min, u_max, v_max]
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct UvRect {
    pub u_min: f32,
    pub v_min: f32,
    pub u_max: f32,
    pub v_max: f32,
}

impl Default for UvRect {
    fn default() -> Self {
        Self {
            u_min: 0.0,
            v_min: 0.0,
            u_max: 1.0,
            v_max: 1.0,
        }
    }
}

/// Decoded frame data returned by an `AnimationSource`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FrameData {
    pub index: usize,
    pub duration_ms: u32,
    pub uv_rect: UvRect,
    pub ground_anchor_y: i32,
    pub width: u32,
    pub height: u32,
}

/// Core interface implemented by all 5 animation format pillars.
pub trait AnimationSource: Send + Sync {
    fn decode_frame(&self, frame_index: usize) -> FrameData;
    fn frame_count(&self) -> usize;
    fn frame_duration_ms(&self, frame_index: usize) -> u32;
    fn total_duration_ms(&self) -> u64;
    fn format_type(&self) -> AnimationFormat;
}

// =========================================================================
// Pillar 1: First-Class GIF Format Source
// =========================================================================

/// First-class GIF animation source with per-frame variable delays and looping.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GifAnimationSource {
    pub frame_count: usize,
    pub frame_delays_ms: Vec<u32>,
    /// None = loop forever; Some(count) = play N times.
    pub loop_count: Option<u32>,
    pub width: u32,
    pub height: u32,
    pub ground_anchor_y: i32,
}

impl GifAnimationSource {
    pub fn new(
        frame_delays_ms: Vec<u32>,
        loop_count: Option<u32>,
        width: u32,
        height: u32,
    ) -> Self {
        let count = frame_delays_ms.len();
        Self {
            frame_count: count,
            frame_delays_ms,
            loop_count,
            width,
            height,
            ground_anchor_y: 236,
        }
    }

    /// Evaluates the frame index given elapsed milliseconds.
    /// Returns (frame_index, is_completed).
    #[inline]
    pub fn frame_at_elapsed(&self, elapsed_ms: u64) -> (usize, bool) {
        if self.frame_count == 0 {
            return (0, true);
        }
        let mut total_loop_ms: u64 = 0;
        for &d in &self.frame_delays_ms {
            total_loop_ms += d as u64;
        }
        if total_loop_ms == 0 {
            return (0, true);
        }

        let loop_iteration = elapsed_ms / total_loop_ms;
        if let Some(max_loops) = self.loop_count {
            if loop_iteration >= max_loops as u64 {
                return (self.frame_count.saturating_sub(1), true);
            }
        }

        let remainder = elapsed_ms % total_loop_ms;
        let mut accumulated: u64 = 0;
        let mut i = 0;
        while i < self.frame_delays_ms.len() {
            accumulated += self.frame_delays_ms[i] as u64;
            if remainder < accumulated {
                return (i, false);
            }
            i += 1;
        }
        (self.frame_count.saturating_sub(1), false)
    }
}

impl AnimationSource for GifAnimationSource {
    fn decode_frame(&self, frame_index: usize) -> FrameData {
        let idx = if self.frame_count == 0 {
            0
        } else {
            frame_index % self.frame_count
        };
        let dur = self.frame_delays_ms.get(idx).copied().unwrap_or(100);
        FrameData {
            index: idx,
            duration_ms: dur,
            uv_rect: UvRect::default(),
            ground_anchor_y: self.ground_anchor_y,
            width: self.width,
            height: self.height,
        }
    }

    fn frame_count(&self) -> usize {
        self.frame_count
    }

    fn frame_duration_ms(&self, frame_index: usize) -> u32 {
        if self.frame_count == 0 {
            return 100;
        }
        self.frame_delays_ms
            .get(frame_index % self.frame_count)
            .copied()
            .unwrap_or(100)
    }

    fn total_duration_ms(&self) -> u64 {
        self.frame_delays_ms.iter().map(|&d| d as u64).sum()
    }

    fn format_type(&self) -> AnimationFormat {
        AnimationFormat::Gif
    }
}

// =========================================================================
// Pillar 2: 1xN Horizontal Strips
// =========================================================================

/// 1xN horizontal sprite strip source with configurable ground anchor (default Y=236).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Strip1xNSource {
    pub frame_count: usize,
    pub frame_width: u32,
    pub frame_height: u32,
    pub ground_anchor_y: i32,
    pub duration_per_frame_ms: u32,
}

impl Strip1xNSource {
    pub fn new(
        frame_count: usize,
        frame_width: u32,
        frame_height: u32,
        duration_per_frame_ms: u32,
    ) -> Self {
        Self {
            frame_count,
            frame_width,
            frame_height,
            ground_anchor_y: 236, // Requirement R2: default ground anchor Y=236
            duration_per_frame_ms,
        }
    }

    pub fn with_anchor(mut self, anchor_y: i32) -> Self {
        self.ground_anchor_y = anchor_y;
        self
    }

    /// Calculate normalized UV coordinates for horizontal strip slice.
    pub fn uv_for_frame(&self, frame_index: usize) -> UvRect {
        if self.frame_count == 0 {
            return UvRect::default();
        }
        let idx = (frame_index % self.frame_count) as f32;
        let total = self.frame_count as f32;
        UvRect {
            u_min: idx / total,
            v_min: 0.0,
            u_max: (idx + 1.0) / total,
            v_max: 1.0,
        }
    }
}

impl AnimationSource for Strip1xNSource {
    fn decode_frame(&self, frame_index: usize) -> FrameData {
        let idx = if self.frame_count == 0 {
            0
        } else {
            frame_index % self.frame_count
        };
        FrameData {
            index: idx,
            duration_ms: self.duration_per_frame_ms,
            uv_rect: self.uv_for_frame(idx),
            ground_anchor_y: self.ground_anchor_y,
            width: self.frame_width,
            height: self.frame_height,
        }
    }

    fn frame_count(&self) -> usize {
        self.frame_count
    }

    fn frame_duration_ms(&self, _frame_index: usize) -> u32 {
        self.duration_per_frame_ms
    }

    fn total_duration_ms(&self) -> u64 {
        (self.frame_count as u64) * (self.duration_per_frame_ms as u64)
    }

    fn format_type(&self) -> AnimationFormat {
        AnimationFormat::Strip1xN
    }
}

// =========================================================================
// Pillar 3: Discrete 24fps Cels
// =========================================================================

/// Discrete 24fps cel sequence source with standard frame timing.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Cel24fpsSource {
    pub cel_count: usize,
    pub width: u32,
    pub height: u32,
    pub ground_anchor_y: i32,
    pub loop_mode: bool,
}

impl Cel24fpsSource {
    /// 24fps corresponds to ~41.666 ms per cel (approximated to 42ms for discrete non-GIF cel sheets).
    pub const CEL_DURATION_MS: u32 = 42;
    /// Exact 24.000 fps GIF89a centisecond cadence (`4+4+4+4+4+5 = 25cs = 250ms` per 6 frames = `24.000 fps`).
    pub const GIF89A_CADENCE_MS: [u32; 6] = [40, 40, 40, 40, 40, 50];
    pub const GIF89A_CADENCE_CS: [u16; 6] = [4, 4, 4, 4, 4, 5];

    /// Generate exact 24.000 fps GIF89a-compatible millisecond delays for `frame_count` frames.
    pub fn gif89a_delays_ms(frame_count: usize) -> Vec<u32> {
        (0..frame_count)
            .map(|i| Self::GIF89A_CADENCE_MS[i % Self::GIF89A_CADENCE_MS.len()])
            .collect()
    }

    pub fn new(cel_count: usize, width: u32, height: u32) -> Self {
        Self {
            cel_count,
            width,
            height,
            ground_anchor_y: 236,
            loop_mode: true,
        }
    }

    pub fn with_loop(mut self, loop_mode: bool) -> Self {
        self.loop_mode = loop_mode;
        self
    }

    pub fn frame_index_at_ms(&self, elapsed_ms: u64) -> usize {
        if self.cel_count == 0 {
            return 0;
        }
        let total_cels_time = (self.cel_count as u64) * (Self::CEL_DURATION_MS as u64);
        if total_cels_time == 0 {
            return 0;
        }

        if !self.loop_mode && elapsed_ms >= total_cels_time {
            return self.cel_count.saturating_sub(1);
        }

        let time_in_loop = elapsed_ms % total_cels_time;
        (time_in_loop / (Self::CEL_DURATION_MS as u64)) as usize
    }
}

impl AnimationSource for Cel24fpsSource {
    fn decode_frame(&self, frame_index: usize) -> FrameData {
        let idx = if self.cel_count == 0 {
            0
        } else {
            frame_index % self.cel_count
        };
        FrameData {
            index: idx,
            duration_ms: Self::CEL_DURATION_MS,
            uv_rect: UvRect::default(),
            ground_anchor_y: self.ground_anchor_y,
            width: self.width,
            height: self.height,
        }
    }

    fn frame_count(&self) -> usize {
        self.cel_count
    }

    fn frame_duration_ms(&self, _frame_index: usize) -> u32 {
        Self::CEL_DURATION_MS
    }

    fn total_duration_ms(&self) -> u64 {
        (self.cel_count as u64) * (Self::CEL_DURATION_MS as u64)
    }

    fn format_type(&self) -> AnimationFormat {
        AnimationFormat::Cel24fps
    }
}

// =========================================================================
// Pillar 4: 6x6 UV Atlases (36-cell grid layout)
// =========================================================================

/// 6x6 UV Atlas source (36 cells per texture map with integer coordinate mapping).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Atlas6x6Source {
    pub active_cell_count: usize,
    pub cell_width: u32,
    pub cell_height: u32,
    pub duration_per_cell_ms: u32,
    pub ground_anchor_y: i32,
}

impl Atlas6x6Source {
    pub const GRID_COLUMNS: usize = 6;
    pub const GRID_ROWS: usize = 6;
    pub const MAX_CELLS: usize = 36;

    pub fn new(
        active_cell_count: usize,
        cell_width: u32,
        cell_height: u32,
        duration_per_cell_ms: u32,
    ) -> Self {
        let count = active_cell_count.min(Self::MAX_CELLS);
        Self {
            active_cell_count: count,
            cell_width,
            cell_height,
            duration_per_cell_ms,
            ground_anchor_y: 236,
        }
    }

    /// Maps integer cell index [0..35] to normalized UV rectangle.
    pub fn uv_for_cell(&self, cell_index: usize) -> UvRect {
        let idx = cell_index % Self::MAX_CELLS;
        let col = (idx % Self::GRID_COLUMNS) as f32;
        let row = (idx / Self::GRID_COLUMNS) as f32;

        let col_step = 1.0 / (Self::GRID_COLUMNS as f32);
        let row_step = 1.0 / (Self::GRID_ROWS as f32);

        UvRect {
            u_min: col * col_step,
            v_min: row * row_step,
            u_max: (col + 1.0) * col_step,
            v_max: (row + 1.0) * row_step,
        }
    }
}

impl AnimationSource for Atlas6x6Source {
    fn decode_frame(&self, frame_index: usize) -> FrameData {
        let idx = if self.active_cell_count == 0 {
            0
        } else {
            frame_index % self.active_cell_count
        };
        FrameData {
            index: idx,
            duration_ms: self.duration_per_cell_ms,
            uv_rect: self.uv_for_cell(idx),
            ground_anchor_y: self.ground_anchor_y,
            width: self.cell_width,
            height: self.cell_height,
        }
    }

    fn frame_count(&self) -> usize {
        self.active_cell_count
    }

    fn frame_duration_ms(&self, _frame_index: usize) -> u32 {
        self.duration_per_cell_ms
    }

    fn total_duration_ms(&self) -> u64 {
        (self.active_cell_count as u64) * (self.duration_per_cell_ms as u64)
    }

    fn format_type(&self) -> AnimationFormat {
        AnimationFormat::Atlas6x6
    }
}

// =========================================================================
// Pillar 5: Procedural Vector Rigs (Skeletal bone transforms & lerp)
// =========================================================================

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum BoneId {
    Root,
    Spine,
    Head,
    LeftArm,
    RightArm,
    LeftLeg,
    RightLeg,
}

#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct BoneTransform {
    pub x: f32,
    pub y: f32,
    pub rotation_rad: f32,
    pub scale_x: f32,
    pub scale_y: f32,
}

impl Default for BoneTransform {
    fn default() -> Self {
        Self {
            x: 0.0,
            y: 0.0,
            rotation_rad: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
        }
    }
}

impl BoneTransform {
    /// Linear and angular interpolation between two bone poses.
    pub fn lerp(&self, other: &Self, t: f32) -> Self {
        let t_clamped = t.clamp(0.0, 1.0);
        Self {
            x: self.x + (other.x - self.x) * t_clamped,
            y: self.y + (other.y - self.y) * t_clamped,
            rotation_rad: self.rotation_rad + (other.rotation_rad - self.rotation_rad) * t_clamped,
            scale_x: self.scale_x + (other.scale_x - self.scale_x) * t_clamped,
            scale_y: self.scale_y + (other.scale_y - self.scale_y) * t_clamped,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct RigKeyframe {
    pub timestamp_ms: u32,
    pub bones: HashMap<BoneId, BoneTransform>,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct VectorRigSource {
    pub keyframes: Vec<RigKeyframe>,
    pub width: u32,
    pub height: u32,
    pub ground_anchor_y: i32,
}

impl VectorRigSource {
    pub fn new(keyframes: Vec<RigKeyframe>, width: u32, height: u32) -> Self {
        Self {
            keyframes,
            width,
            height,
            ground_anchor_y: 236,
        }
    }

    /// Sample interpolated bone transforms at any time `t_ms`.
    pub fn sample_pose(&self, timestamp_ms: u32) -> HashMap<BoneId, BoneTransform> {
        if self.keyframes.is_empty() {
            return HashMap::new();
        }
        if self.keyframes.len() == 1 {
            return self.keyframes[0].bones.clone();
        }

        let total_duration = self.total_duration_ms() as u32;
        let t = if total_duration == 0 {
            0
        } else {
            timestamp_ms % total_duration
        };

        // Find surrounding keyframes
        let mut kf_prev = &self.keyframes[0];
        let mut kf_next = &self.keyframes[self.keyframes.len() - 1];

        for i in 0..self.keyframes.len() - 1 {
            if self.keyframes[i].timestamp_ms <= t && self.keyframes[i + 1].timestamp_ms >= t {
                kf_prev = &self.keyframes[i];
                kf_next = &self.keyframes[i + 1];
                break;
            }
        }

        let dt = (kf_next.timestamp_ms.saturating_sub(kf_prev.timestamp_ms)) as f32;
        let alpha = if dt <= 0.0 {
            0.0
        } else {
            (t.saturating_sub(kf_prev.timestamp_ms)) as f32 / dt
        };

        let mut interpolated = HashMap::with_capacity(kf_prev.bones.len());
        for (bone_id, prev_trans) in &kf_prev.bones {
            if let Some(next_trans) = kf_next.bones.get(bone_id) {
                interpolated.insert(*bone_id, prev_trans.lerp(next_trans, alpha));
            } else {
                interpolated.insert(*bone_id, *prev_trans);
            }
        }
        interpolated
    }
}

impl AnimationSource for VectorRigSource {
    fn decode_frame(&self, frame_index: usize) -> FrameData {
        let idx = if self.keyframes.is_empty() {
            0
        } else {
            frame_index % self.keyframes.len()
        };
        FrameData {
            index: idx,
            duration_ms: 42,
            uv_rect: UvRect::default(),
            ground_anchor_y: self.ground_anchor_y,
            width: self.width,
            height: self.height,
        }
    }

    fn frame_count(&self) -> usize {
        self.keyframes.len().max(1)
    }

    fn frame_duration_ms(&self, _frame_index: usize) -> u32 {
        42
    }

    fn total_duration_ms(&self) -> u64 {
        self.keyframes
            .last()
            .map(|kf| kf.timestamp_ms as u64)
            .unwrap_or(0)
    }

    fn format_type(&self) -> AnimationFormat {
        AnimationFormat::VectorRig
    }
}
