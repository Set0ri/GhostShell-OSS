use crate::state::LocomotionState;
use bytemuck::{Pod, Zeroable};

/// Cache-line-aligned (64-byte) CompanionStateSnapshot struct.
///
/// Implements zero-copy Pod and Zeroable serialization for fast, zero-heap-allocation
/// frame state transfers across C-ABI, Node-API, and Android JNI DirectByteBuffer boundaries.
#[repr(C, align(64))]
#[derive(Clone, Copy, Debug, PartialEq, Pod, Zeroable)]
pub struct CompanionStateSnapshot {
    pub companion_id: u32,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub scale_x: f32,
    pub scale_y: f32,
    pub rotation: f32,
    pub state_flags: u32,
    pub locomotion_state: u8,
    pub facing_left: u8,
    pub is_dragging: u8,
    pub is_grounded: u8,
    pub is_climbing: u8,
    pub current_action_id: u8,
    pub current_frame: u16,
    pub total_frames: u16,
    pub screen_width: i16,
    pub screen_height: i16,
    pub _pad_u8: [u8; 2],
    pub aura_intensity: f32,
    pub contact_shadow_y: f32,
    pub contact_shadow_opacity: f32,
}

// Compile-time static assertions ensuring exact 64-byte size and alignment
const _: () = {
    assert!(std::mem::size_of::<CompanionStateSnapshot>() == 64);
    assert!(std::mem::align_of::<CompanionStateSnapshot>() == 64);
};

impl Default for CompanionStateSnapshot {
    fn default() -> Self {
        Self {
            companion_id: 0,
            x: 0.0,
            y: 0.0,
            vx: 0.0,
            vy: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
            rotation: 0.0,
            state_flags: 0,
            locomotion_state: LocomotionState::Idle as u8,
            facing_left: 0,
            is_dragging: 0,
            is_grounded: 1,
            is_climbing: 0,
            current_action_id: 0,
            current_frame: 0,
            total_frames: 1,
            screen_width: 1920,
            screen_height: 1080,
            _pad_u8: [0, 0],
            aura_intensity: 0.0,
            contact_shadow_y: 0.0,
            contact_shadow_opacity: 0.4,
        }
    }
}

impl CompanionStateSnapshot {
    pub fn new(companion_id: u32, x: f32, y: f32, screen_width: i16, screen_height: i16) -> Self {
        Self {
            companion_id,
            x,
            y,
            screen_width,
            screen_height,
            contact_shadow_y: y,
            ..Default::default()
        }
    }

    #[inline]
    pub fn locomotion_state_enum(&self) -> LocomotionState {
        LocomotionState::from_u8(self.locomotion_state).unwrap_or(LocomotionState::Idle)
    }

    #[inline]
    pub fn set_locomotion_state(&mut self, state: LocomotionState) {
        self.locomotion_state = state as u8;
    }

    #[inline]
    pub fn is_facing_left(&self) -> bool {
        self.facing_left != 0
    }

    #[inline]
    pub fn set_facing_left(&mut self, facing: bool) {
        self.facing_left = if facing { 1 } else { 0 };
    }

    #[inline]
    pub fn is_dragging(&self) -> bool {
        self.is_dragging != 0
    }

    #[inline]
    pub fn set_dragging(&mut self, dragging: bool) {
        self.is_dragging = if dragging { 1 } else { 0 };
    }

    #[inline]
    pub fn is_grounded(&self) -> bool {
        self.is_grounded != 0
    }

    #[inline]
    pub fn set_grounded(&mut self, grounded: bool) {
        self.is_grounded = if grounded { 1 } else { 0 };
    }

    #[inline]
    pub fn is_climbing(&self) -> bool {
        self.is_climbing != 0
    }

    #[inline]
    pub fn set_climbing(&mut self, climbing: bool) {
        self.is_climbing = if climbing { 1 } else { 0 };
    }

    /// Zero-copy byte representation of a single snapshot.
    #[inline]
    pub fn as_bytes(&self) -> &[u8] {
        bytemuck::bytes_of(self)
    }

    /// Zero-copy byte representation of a slice of snapshots.
    #[inline]
    pub fn slice_as_bytes(slice: &[Self]) -> &[u8] {
        bytemuck::cast_slice(slice)
    }

    /// Cast a slice of raw bytes to a slice of snapshots (must be 64-byte aligned and multiple of 64 bytes).
    #[inline]
    pub fn slice_from_bytes(bytes: &[u8]) -> Result<&[Self], bytemuck::PodCastError> {
        bytemuck::try_cast_slice(bytes)
    }
}
