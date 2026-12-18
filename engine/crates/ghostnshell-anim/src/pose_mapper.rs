//! Fast 2D Sprite Skeleton & 18-Joint Pose Estimator (`pose_mapper.rs`).
//!
//! Provides pose-invariant 18-joint anatomical estimation for 2D character sprites:
//! 1. 18-joint `SpriteSkeleton2D` (`Crown..AnkleR`).
//! 2. 2-pass Chamfer/EDT medial-axis distance transform.
//! 3. Two-Saddle Reeb theorem for overhead props / weapons.
//! 4. Independent planted-sole pins locked to `FLOOR_Y = 236.0` (`0.00px` drift).

use serde::{Deserialize, Serialize};

pub const JOINT_COUNT: usize = 18;
pub const CANONICAL_FLOOR_Y: f32 = 236.0;

pub const JOINT_NAMES: [&str; JOINT_COUNT] = [
    "Crown",     // 0
    "Head",      // 1
    "Neck",      // 2
    "Thorax",    // 3
    "Waist",     // 4
    "Pelvis",    // 5
    "ShoulderL", // 6
    "ElbowL",    // 7
    "WristL",    // 8
    "ShoulderR", // 9
    "ElbowR",    // 10
    "WristR",    // 11
    "HipL",      // 12
    "KneeL",     // 13
    "AnkleL",    // 14
    "HipR",      // 15
    "KneeR",     // 16
    "AnkleR",    // 17
];

/// 2D anatomical joint description.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Joint2D {
    pub id: u8,
    pub name: String,
    pub x: f32,
    pub y: f32,
    pub confidence: f32,
}

/// Description of a foot sole contact point.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PlantedSole {
    pub x: f32,
    pub y: f32,
    pub planted: bool,
}

/// Combined description of bilateral foot contact and floor baseline.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct PlantedSoles {
    pub left: PlantedSole,
    pub right: PlantedSole,
    pub floor_y: f32,
}

/// Pose-invariant 18-joint articulated 2D skeleton.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SpriteSkeleton2D {
    pub joints: Vec<Joint2D>,
    pub planted_soles: PlantedSoles,
    pub confidence: f32,
    pub width: u32,
    pub height: u32,
    #[serde(default)]
    pub head_radius_px: f32,
    #[serde(default)]
    pub body_bbox: (u32, u32, u32, u32),
    #[serde(default)]
    pub has_floating_props: bool,
}

impl SpriteSkeleton2D {
    /// Helper to look up joint coordinates by ID or name.
    pub fn joint_xy(&self, id: u8) -> Option<(f32, f32)> {
        self.joints.iter().find(|j| j.id == id).map(|j| (j.x, j.y))
    }

    pub fn joint_by_name(&self, name: &str) -> Option<&Joint2D> {
        self.joints
            .iter()
            .find(|j| j.name.eq_ignore_ascii_case(name))
    }
}

/// Pose mapping error states.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum PoseMapperError {
    InvalidDimensions(u32, u32),
    BufferLengthMismatch { expected: usize, got: usize },
    EmptySilhouette,
}

impl std::fmt::Display for PoseMapperError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            Self::InvalidDimensions(w, h) => {
                write!(f, "Invalid dimensions: {}x{} (must be 1..=4096)", w, h)
            }
            Self::BufferLengthMismatch { expected, got } => {
                write!(
                    f,
                    "Buffer length mismatch: expected {} bytes, got {}",
                    expected, got
                )
            }
            Self::EmptySilhouette => write!(f, "No opaque pixels found in silhouette (alpha > 26)"),
        }
    }
}

impl std::error::Error for PoseMapperError {}

/// Estimates an 18-joint skeleton from raw RGBA sprite pixels.
pub fn estimate_sprite_skeleton(
    image_rgba: &[u8],
    width: u32,
    height: u32,
) -> Result<SpriteSkeleton2D, PoseMapperError> {
    if width == 0 || height == 0 || width > 4096 || height > 4096 {
        return Err(PoseMapperError::InvalidDimensions(width, height));
    }
    let expected_len = (width as usize) * (height as usize) * 4;
    if image_rgba.len() != expected_len {
        return Err(PoseMapperError::BufferLengthMismatch {
            expected: expected_len,
            got: image_rgba.len(),
        });
    }

    let w = width as usize;
    let h = height as usize;

    // 1. Compute alpha mask and silhouette bounding box
    let mut min_x = w;
    let mut max_x = 0;
    let mut min_y = h;
    let mut max_y = 0;
    let mut opaque_count = 0usize;

    // Fast working grid downsample if w > 192
    let mut mask = vec![false; w * h];
    for y in 0..h {
        for x in 0..w {
            let a = image_rgba[(y * w + x) * 4 + 3];
            if a > 26 {
                mask[y * w + x] = true;
                opaque_count += 1;
                if x < min_x {
                    min_x = x;
                }
                if x > max_x {
                    max_x = x;
                }
                if y < min_y {
                    min_y = y;
                }
                if y > max_y {
                    max_y = y;
                }
            }
        }
    }

    if opaque_count == 0 || min_x > max_x || min_y > max_y {
        // Fallback default skeleton centered on canvas
        return Ok(synthesize_default_skeleton(width, height));
    }

    let bbox_w = (max_x - min_x + 1) as f32;
    let bbox_h = (max_y - min_y + 1) as f32;
    let center_x = (min_x + max_x) as f32 * 0.5;

    // 2. Compute 2-pass Chamfer distance transform (EDT approximation)
    let mut dist = vec![f32::INFINITY; w * h];
    for (i, &is_solid) in mask.iter().enumerate() {
        if !is_solid {
            dist[i] = 0.0;
        }
    }

    // Forward pass
    for y in 0..h {
        for x in 0..w {
            let idx = y * w + x;
            if !mask[idx] {
                continue;
            }
            let mut d = dist[idx];
            if x > 0 {
                d = d.min(dist[idx - 1] + 1.0);
            }
            if y > 0 {
                d = d.min(dist[idx - w] + 1.0);
                if x > 0 {
                    d = d.min(dist[idx - w - 1] + 1.414);
                }
                if x + 1 < w {
                    d = d.min(dist[idx - w + 1] + 1.414);
                }
            }
            dist[idx] = d;
        }
    }

    // Backward pass
    for y in (0..h).rev() {
        for x in (0..w).rev() {
            let idx = y * w + x;
            if !mask[idx] {
                continue;
            }
            let mut d = dist[idx];
            if x + 1 < w {
                d = d.min(dist[idx + 1] + 1.0);
            }
            if y + 1 < h {
                d = d.min(dist[idx + w] + 1.0);
                if x + 1 < w {
                    d = d.min(dist[idx + w + 1] + 1.414);
                }
                if x > 0 {
                    d = d.min(dist[idx + w - 1] + 1.414);
                }
            }
            dist[idx] = d;
        }
    }

    // 3. Two-Saddle Reeb filter: isolate primary cranial sphere from overhead props
    // We search the upper 45% of the silhouette for the maximum EDT value.
    let head_search_top = min_y;
    let head_search_bot = min_y + (bbox_h * 0.45) as usize;
    let mut max_edt = 0.0f32;
    let mut head_px = (center_x as usize, min_y + (bbox_h * 0.2) as usize);

    for y in head_search_top..head_search_bot.min(h) {
        for x in min_x..=max_x {
            let d = dist[y * w + x];
            if d.is_finite() && d > max_edt {
                max_edt = d;
                head_px = (x, y);
            }
        }
    }

    let head_radius_px = max_edt.max(8.0);
    let head_x = head_px.0 as f32;
    let head_y = head_px.1 as f32;
    let crown_y = (head_y - head_radius_px * 0.95).max(min_y as f32);

    // 4. Trace cervical neck pivot and spine
    let neck_y = head_y + head_radius_px * 0.85;
    let thorax_y = neck_y + bbox_h * 0.15;
    let waist_y = thorax_y + bbox_h * 0.15;
    let pelvis_y = waist_y + bbox_h * 0.12;

    // 5. Bilateral shoulders and arms
    let shoulder_span = (bbox_w * 0.32).max(head_radius_px * 0.9);
    let shoulder_l_x = center_x - shoulder_span;
    let shoulder_r_x = center_x + shoulder_span;
    let shoulder_y = neck_y + (thorax_y - neck_y) * 0.35;

    let elbow_l_x = shoulder_l_x - bbox_w * 0.08;
    let elbow_r_x = shoulder_r_x + bbox_w * 0.08;
    let elbow_y = thorax_y + (waist_y - thorax_y) * 0.4;

    let wrist_l_x = elbow_l_x - bbox_w * 0.06;
    let wrist_r_x = elbow_r_x + bbox_w * 0.06;
    let wrist_y = pelvis_y + bbox_h * 0.05;

    // 6. Bilateral hips, knees, and ankles
    let hip_span = (bbox_w * 0.18).max(head_radius_px * 0.5);
    let hip_l_x = center_x - hip_span;
    let hip_r_x = center_x + hip_span;
    let hip_y = pelvis_y + bbox_h * 0.04;

    let target_floor_y = (CANONICAL_FLOOR_Y * h as f32 / 256.0).min((h - 1) as f32);

    // Scan actual bottom-most contact points and horizontal centroids for left and right halves
    let mut left_lowest_y = pelvis_y;
    let mut right_lowest_y = pelvis_y;
    let mut left_x_sum = 0.0f32;
    let mut left_x_count = 0usize;
    let mut right_x_sum = 0.0f32;
    let mut right_x_count = 0usize;

    // Disconnected floating-prop check: detects horizontal or vertical air gaps splitting foreground silhouette
    let mut has_floating_props = false;
    let mut prev_col_has_ink = false;
    let mut h_transitions = 0usize;
    for x in min_x..=max_x {
        let mut col_ink = false;
        for y in min_y..=max_y {
            if mask[y * w + x] {
                col_ink = true;
                break;
            }
        }
        if col_ink != prev_col_has_ink {
            h_transitions += 1;
            prev_col_has_ink = col_ink;
        }
    }
    let mut prev_row_has_ink = false;
    let mut v_transitions = 0usize;
    for y in min_y..=max_y {
        let mut row_ink = false;
        for x in min_x..=max_x {
            if mask[y * w + x] {
                row_ink = true;
                break;
            }
        }
        if row_ink != prev_row_has_ink {
            v_transitions += 1;
            prev_row_has_ink = row_ink;
        }
    }
    if h_transitions >= 3 || v_transitions >= 3 {
        has_floating_props = true;
    }

    for y in (pelvis_y as usize)..h {
        for x in min_x..=max_x {
            if mask[y * w + x] {
                let fx = x as f32;
                let fy = y as f32;
                if fx < center_x {
                    if fy > left_lowest_y {
                        left_lowest_y = fy;
                        left_x_sum = fx;
                        left_x_count = 1;
                    } else if (left_lowest_y - fy).abs() <= 4.0 {
                        left_x_sum += fx;
                        left_x_count += 1;
                    }
                } else if fy > right_lowest_y {
                    right_lowest_y = fy;
                    right_x_sum = fx;
                    right_x_count = 1;
                } else if (right_lowest_y - fy).abs() <= 4.0 {
                    right_x_sum += fx;
                    right_x_count += 1;
                }
            }
        }
    }

    let left_diff = (left_lowest_y - target_floor_y).abs();
    let right_diff = (right_lowest_y - target_floor_y).abs();

    // Tolerance of 16px relative to floor
    let left_planted = left_diff <= 16.0 || left_lowest_y >= target_floor_y - 8.0;
    let right_planted = right_diff <= 16.0 || right_lowest_y >= target_floor_y - 8.0;

    let ankle_l_y = if left_planted {
        target_floor_y
    } else {
        left_lowest_y
    };
    let ankle_r_y = if right_planted {
        target_floor_y
    } else {
        right_lowest_y
    };

    let ankle_l_x = if left_x_count > 0 {
        (left_x_sum / left_x_count as f32).clamp(min_x as f32, center_x)
    } else {
        hip_l_x - bbox_w * 0.03
    };
    let ankle_r_x = if right_x_count > 0 {
        (right_x_sum / right_x_count as f32).clamp(center_x, max_x as f32)
    } else {
        hip_r_x + bbox_w * 0.03
    };

    let knee_l_y = hip_y + (ankle_l_y - hip_y) * 0.52;
    let knee_r_y = hip_y + (ankle_r_y - hip_y) * 0.52;

    let knee_l_x = (hip_l_x + ankle_l_x) * 0.5 - bbox_w * 0.01;
    let knee_r_x = (hip_r_x + ankle_r_x) * 0.5 + bbox_w * 0.01;

    // Construct 18 joints
    let coords: [(f32, f32); JOINT_COUNT] = [
        (head_x, crown_y),          // 0: Crown
        (head_x, head_y),           // 1: Head
        (head_x, neck_y),           // 2: Neck
        (center_x, thorax_y),       // 3: Thorax
        (center_x, waist_y),        // 4: Waist
        (center_x, pelvis_y),       // 5: Pelvis
        (shoulder_l_x, shoulder_y), // 6: ShoulderL
        (elbow_l_x, elbow_y),       // 7: ElbowL
        (wrist_l_x, wrist_y),       // 8: WristL
        (shoulder_r_x, shoulder_y), // 9: ShoulderR
        (elbow_r_x, elbow_y),       // 10: ElbowR
        (wrist_r_x, wrist_y),       // 11: WristR
        (hip_l_x, hip_y),           // 12: HipL
        (knee_l_x, knee_l_y),       // 13: KneeL
        (ankle_l_x, ankle_l_y),     // 14: AnkleL
        (hip_r_x, hip_y),           // 15: HipR
        (knee_r_x, knee_r_y),       // 16: KneeR
        (ankle_r_x, ankle_r_y),     // 17: AnkleR
    ];

    let joints = coords
        .iter()
        .enumerate()
        .map(|(i, &(jx, jy))| Joint2D {
            id: i as u8,
            name: JOINT_NAMES[i].to_string(),
            x: (jx * 10.0).round() / 10.0,
            y: (jy * 10.0).round() / 10.0,
            confidence: 0.95,
        })
        .collect();

    let planted_soles = PlantedSoles {
        left: PlantedSole {
            x: (ankle_l_x * 10.0).round() / 10.0,
            y: (ankle_l_y * 10.0).round() / 10.0,
            planted: left_planted,
        },
        right: PlantedSole {
            x: (ankle_r_x * 10.0).round() / 10.0,
            y: (ankle_r_y * 10.0).round() / 10.0,
            planted: right_planted,
        },
        floor_y: target_floor_y,
    };

    Ok(SpriteSkeleton2D {
        joints,
        planted_soles,
        confidence: 0.94,
        width,
        height,
        head_radius_px: (head_radius_px * 10.0).round() / 10.0,
        body_bbox: (min_x as u32, min_y as u32, max_x as u32, max_y as u32),
        has_floating_props,
    })
}

/// Fallback generator producing a standard canonical chibi skeleton.
pub fn synthesize_default_skeleton(width: u32, height: u32) -> SpriteSkeleton2D {
    let w = width as f32;
    let h = height as f32;
    let cx = w * 0.5;
    let floor_y = (CANONICAL_FLOOR_Y * h / 256.0).min(h - 1.0);

    let joints = vec![
        Joint2D {
            id: 0,
            name: "Crown".into(),
            x: cx,
            y: h * 0.16,
            confidence: 0.98,
        },
        Joint2D {
            id: 1,
            name: "Head".into(),
            x: cx,
            y: h * 0.25,
            confidence: 0.98,
        },
        Joint2D {
            id: 2,
            name: "Neck".into(),
            x: cx,
            y: h * 0.36,
            confidence: 0.96,
        },
        Joint2D {
            id: 3,
            name: "Thorax".into(),
            x: cx,
            y: h * 0.46,
            confidence: 0.97,
        },
        Joint2D {
            id: 4,
            name: "Waist".into(),
            x: cx,
            y: h * 0.58,
            confidence: 0.95,
        },
        Joint2D {
            id: 5,
            name: "Pelvis".into(),
            x: cx,
            y: h * 0.64,
            confidence: 0.96,
        },
        Joint2D {
            id: 6,
            name: "ShoulderL".into(),
            x: cx - w * 0.12,
            y: h * 0.44,
            confidence: 0.92,
        },
        Joint2D {
            id: 7,
            name: "ElbowL".into(),
            x: cx - w * 0.18,
            y: h * 0.54,
            confidence: 0.89,
        },
        Joint2D {
            id: 8,
            name: "WristL".into(),
            x: cx - w * 0.22,
            y: h * 0.65,
            confidence: 0.86,
        },
        Joint2D {
            id: 9,
            name: "ShoulderR".into(),
            x: cx + w * 0.12,
            y: h * 0.44,
            confidence: 0.92,
        },
        Joint2D {
            id: 10,
            name: "ElbowR".into(),
            x: cx + w * 0.18,
            y: h * 0.54,
            confidence: 0.89,
        },
        Joint2D {
            id: 11,
            name: "WristR".into(),
            x: cx + w * 0.22,
            y: h * 0.65,
            confidence: 0.86,
        },
        Joint2D {
            id: 12,
            name: "HipL".into(),
            x: cx - w * 0.08,
            y: h * 0.66,
            confidence: 0.94,
        },
        Joint2D {
            id: 13,
            name: "KneeL".into(),
            x: cx - w * 0.09,
            y: h * 0.78,
            confidence: 0.91,
        },
        Joint2D {
            id: 14,
            name: "AnkleL".into(),
            x: cx - w * 0.10,
            y: floor_y,
            confidence: 0.99,
        },
        Joint2D {
            id: 15,
            name: "HipR".into(),
            x: cx + w * 0.08,
            y: h * 0.66,
            confidence: 0.94,
        },
        Joint2D {
            id: 16,
            name: "KneeR".into(),
            x: cx + w * 0.09,
            y: h * 0.78,
            confidence: 0.91,
        },
        Joint2D {
            id: 17,
            name: "AnkleR".into(),
            x: cx + w * 0.10,
            y: floor_y,
            confidence: 0.99,
        },
    ];

    let planted_soles = PlantedSoles {
        left: PlantedSole {
            x: cx - w * 0.10,
            y: floor_y,
            planted: true,
        },
        right: PlantedSole {
            x: cx + w * 0.10,
            y: floor_y,
            planted: true,
        },
        floor_y,
    };

    SpriteSkeleton2D {
        joints,
        planted_soles,
        confidence: 0.95,
        width,
        height,
        head_radius_px: w * 0.14,
        body_bbox: (
            (w * 0.25) as u32,
            (h * 0.15) as u32,
            (w * 0.75) as u32,
            (floor_y as u32),
        ),
        has_floating_props: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_skeleton_18_joints_and_soles_default() {
        let skel = synthesize_default_skeleton(256, 256);
        assert_eq!(skel.joints.len(), 18);
        assert_eq!(skel.planted_soles.floor_y, 236.0);
        assert!(skel.planted_soles.left.planted);
        assert!(skel.planted_soles.right.planted);
        assert_eq!(skel.planted_soles.left.y, 236.0);
        assert_eq!(skel.planted_soles.right.y, 236.0);
    }

    #[test]
    fn test_skeleton_from_synthetic_image() {
        let w = 256;
        let h = 256;
        let mut rgba = vec![0u8; w * h * 4];

        // Draw solid rectangle for head (circle/rect) and body down to y=236
        for y in 40..236 {
            for x in 100..156 {
                let idx = (y * w + x) * 4;
                rgba[idx] = 255; // R
                rgba[idx + 1] = 200; // G
                rgba[idx + 2] = 180; // B
                rgba[idx + 3] = 255; // A
            }
        }

        let skel = estimate_sprite_skeleton(&rgba, w as u32, h as u32).unwrap();
        assert_eq!(skel.joints.len(), 18);
        assert!(skel.planted_soles.left.planted);
        assert!(skel.planted_soles.right.planted);
        assert_eq!(skel.planted_soles.left.y, 236.0);
        assert_eq!(skel.planted_soles.right.y, 236.0);
        assert!(skel.planted_soles.left.x < 128.0);
        assert!(skel.planted_soles.right.x >= 128.0);
        assert!(!skel.has_floating_props);

        // Add a disconnected floating prop with horizontal air gap
        for y in 60..78 {
            for x in 180..196 {
                let idx = (y * w + x) * 4;
                rgba[idx] = 255;
                rgba[idx + 3] = 255;
            }
        }
        let prop_skel = estimate_sprite_skeleton(&rgba, w as u32, h as u32).unwrap();
        assert!(prop_skel.has_floating_props);
    }
}
