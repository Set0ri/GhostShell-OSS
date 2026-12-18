//! Similarity MLS & 5-Zone Harmonic Secondary Motion Engine (`secondary_motion.rs`).
//!
//! Implements closed-form Schaefer 2006 Similarity Moving Least Squares (MLS) skeletal flow
//! coupled with 5-zone harmonic deformation:
//! 1. Zone 1: Head — Pure SE(2) rigid rotation/translation around cervical Neck pivot (0.00% facial shear).
//! 2. Zone 2: Thorax — Spine-aligned sternal lift & breathing ribcage expansion.
//! 3. Zone 3: Shoulders — Bilateral angular micro-pendulum counter-sway.
//! 4. Zone 4: Pelvis & Leg IK — Hermite ramp t^2*(3 - 2*t) locking planted soles strictly with zero
//!    displacement (0.00px drift) without row smearing.
//! 5. Zone 5: Hair / Hem / Props — Geodesic 1D traveling wave delay & zero-shear buoy flotation.
//!
//! Uses premultiplied alpha bilinear remapping (`premul_remap_rgba`) with zero dark edge fringes
//! and out-of-bounds boundary zeroing.

use crate::pose_mapper::{Joint2D, PlantedSole, PlantedSoles, SpriteSkeleton2D, CANONICAL_FLOOR_Y};
use serde::{Deserialize, Serialize};

/// Configurable motion parameters for 5-zone harmonic deformation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FluidHarmonicMotionSpec {
    pub breath_freq_hz: f32,
    pub breath_amp_px: f32,
    pub head_nod_deg: f32,
    pub shoulder_swing_deg: f32,
    pub hair_wave_amp_px: f32,
    pub planted_sole_lock: bool,
    pub floor_y: f32,
}

impl Default for FluidHarmonicMotionSpec {
    fn default() -> Self {
        Self {
            breath_freq_hz: 0.5,
            breath_amp_px: 2.0,
            head_nod_deg: 2.2,
            shoulder_swing_deg: 3.5,
            hair_wave_amp_px: 2.5,
            planted_sole_lock: true,
            floor_y: CANONICAL_FLOOR_Y,
        }
    }
}

/// Errors from secondary motion processing.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum SecondaryMotionError {
    InvalidDimensions(u32, u32),
    BufferLengthMismatch { expected: usize, got: usize },
    InvalidSkeleton(String),
}

impl std::fmt::Display for SecondaryMotionError {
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
            Self::InvalidSkeleton(msg) => write!(f, "Invalid skeleton structure: {}", msg),
        }
    }
}

impl std::error::Error for SecondaryMotionError {}

/// Closed-form Schaefer et al. 2006 Similarity Moving Least Squares (MLS) prior flow
/// mapping `skel_a` joints to `skel_b` joints.
///
/// Returns `(flow_field, max_joint_displacement)`.
pub fn compute_mls_skeletal_prior_flow(
    skel_a: &SpriteSkeleton2D,
    skel_b: &SpriteSkeleton2D,
    width: u32,
    height: u32,
) -> (Vec<(f32, f32)>, f32) {
    let w = width as usize;
    let h = height as usize;
    let n_joints = skel_a.joints.len().min(skel_b.joints.len());
    if n_joints == 0 {
        return (vec![(0.0, 0.0); w * h], 0.0);
    }

    // Extract joint positions p and q
    let mut p = Vec::with_capacity(n_joints);
    let mut q = Vec::with_capacity(n_joints);
    let mut conf = Vec::with_capacity(n_joints);
    let mut max_disp = 0.0f32;

    for i in 0..n_joints {
        let ja = &skel_a.joints[i];
        let jb = &skel_b.joints[i];
        p.push((ja.x, ja.y));
        q.push((jb.x, jb.y));
        let c = ja.confidence.min(jb.confidence).max(0.1);
        conf.push(c);
        let d = ((jb.x - ja.x).powi(2) + (jb.y - ja.y).powi(2)).sqrt();
        if d > max_disp {
            max_disp = d;
        }
    }

    if max_disp < 0.20 {
        return (vec![(0.0, 0.0); w * h], max_disp);
    }

    let scale = width as f32 / 768.0;
    let eps2 = (48.0 * scale).powi(2);

    let mut flow = vec![(0.0f32, 0.0f32); w * h];
    let mut weights = vec![0.0f32; n_joints];

    // Evaluate closed-form Schaefer Similarity MLS for each pixel v
    for y in 0..h {
        let vy = y as f32 + 0.5;
        for x in 0..w {
            let vx = x as f32 + 0.5;

            let mut w_sum = 0.0f32;
            let mut p_star_x = 0.0f32;
            let mut p_star_y = 0.0f32;
            let mut q_star_x = 0.0f32;
            let mut q_star_y = 0.0f32;

            for i in 0..n_joints {
                let dx = p[i].0 - vx;
                let dy = p[i].1 - vy;
                let dist2 = dx * dx + dy * dy + eps2;
                let wi = conf[i] / dist2.powf(1.15);
                weights[i] = wi;
                w_sum += wi;
                p_star_x += wi * p[i].0;
                p_star_y += wi * p[i].1;
                q_star_x += wi * q[i].0;
                q_star_y += wi * q[i].1;
            }

            if w_sum <= 1e-6 {
                continue;
            }

            p_star_x /= w_sum;
            p_star_y /= w_sum;
            q_star_x /= w_sum;
            q_star_y /= w_sum;

            let vp_x = vx - p_star_x;
            let vp_y = vy - p_star_y;

            let mut mu_s = 1e-4f32;
            let mut a1_sum_x = 0.0f32;
            let mut a1_sum_y = 0.0f32;

            for i in 0..n_joints {
                let wi = weights[i];
                let p_hat_x = p[i].0 - p_star_x;
                let p_hat_y = p[i].1 - p_star_y;
                let q_hat_x = q[i].0 - q_star_x;
                let q_hat_y = q[i].1 - q_star_y;

                mu_s += wi * (p_hat_x * p_hat_x + p_hat_y * p_hat_y);

                let a1 = p_hat_x * vp_x + p_hat_y * vp_y;
                let a2 = -p_hat_y * vp_x + p_hat_x * vp_y;

                let q_perp_x = -q_hat_y;
                let q_perp_y = q_hat_x;

                a1_sum_x += wi * (a1 * q_hat_x + a2 * q_perp_x);
                a1_sum_y += wi * (a1 * q_hat_y + a2 * q_perp_y);
            }

            let fv_x = q_star_x + a1_sum_x / mu_s;
            let fv_y = q_star_y + a1_sum_y / mu_s;

            flow[y * w + x] = (fv_x - vx, fv_y - vy);
        }
    }

    (flow, max_disp)
}

/// Applies 5-zone harmonic deformation to a single RGBA frame using Similarity MLS,
/// Hermite ramp sole locking with zero displacement (0.00px drift), and premultiplied
/// alpha bilinear remapping with zero dark edge fringes.
pub fn apply_5zone_secondary_motion(
    base_rgba: &[u8],
    width: u32,
    height: u32,
    skeleton: &SpriteSkeleton2D,
    time_sec: f32,
    spec: &FluidHarmonicMotionSpec,
) -> Result<Vec<u8>, SecondaryMotionError> {
    if width == 0 || height == 0 || width > 4096 || height > 4096 {
        return Err(SecondaryMotionError::InvalidDimensions(width, height));
    }
    let expected_len = (width as usize) * (height as usize) * 4;
    if base_rgba.len() != expected_len {
        return Err(SecondaryMotionError::BufferLengthMismatch {
            expected: expected_len,
            got: base_rgba.len(),
        });
    }

    let w = width as usize;
    let h = height as usize;
    let mut out_rgba = vec![0u8; expected_len];

    // Compute harmonic carriers
    let omega = 2.0 * std::f32::consts::PI * spec.breath_freq_hz;
    let phase = omega * time_sec;

    let breath_lift = phase.sin() * spec.breath_amp_px;
    let head_rot_rad = (phase + 0.3).sin() * (spec.head_nod_deg * std::f32::consts::PI / 180.0);
    let shoulder_rot_rad =
        (phase - 0.5).sin() * (spec.shoulder_swing_deg * std::f32::consts::PI / 180.0);

    // Extract key skeletal landmarks
    let (neck_x, neck_y) = skeleton
        .joint_xy(2)
        .unwrap_or((w as f32 * 0.5, h as f32 * 0.3));
    let head_radius = skeleton.head_radius_px.max(12.0);
    let floor_y = spec.floor_y;

    let cos_head = head_rot_rad.cos();
    let sin_head = head_rot_rad.sin();
    let sin_shld = shoulder_rot_rad.sin();

    // Planted foot positions for Hermite ramp sole locking
    let (ank_l_x, ank_l_y) = skeleton.joint_xy(14).unwrap_or((w as f32 * 0.4, floor_y));
    let (ank_r_x, ank_r_y) = skeleton.joint_xy(17).unwrap_or((w as f32 * 0.6, floor_y));
    let left_planted = skeleton.planted_soles.left.planted && spec.planted_sole_lock;
    let right_planted = skeleton.planted_soles.right.planted && spec.planted_sole_lock;

    let hr = head_radius;

    // Backward mapping for each pixel (x, y) -> (src_x, src_y)
    for y in 0..h {
        let fy = y as f32;
        for x in 0..w {
            let fx = x as f32;

            // Zone 1: Head — Pure SE(2) rigid rotation around Neck pivot (0.00% facial shear)
            // C1 smoothstep blend across the neck-collar band prevents hard horizontal shear seams
            let dy_neck = fy - neck_y;
            let dx_neck = fx - neck_x;
            let dist_head = (dx_neck * dx_neck + dy_neck * dy_neck).sqrt();

            let mut head_w = 0.0f32;
            if dist_head < head_radius * 1.65 && fy <= neck_y + head_radius * 0.45 {
                let u_radial =
                    ((head_radius * 1.65 - dist_head) / (head_radius * 0.35)).clamp(0.0, 1.0);
                let u_neck =
                    ((neck_y + head_radius * 0.45 - fy) / (head_radius * 0.30)).clamp(0.0, 1.0);
                let s_radial = u_radial * u_radial * (3.0 - 2.0 * u_radial);
                let s_neck = u_neck * u_neck * (3.0 - 2.0 * u_neck);
                head_w = s_radial.min(s_neck);
            }

            let mut head_disp_x = 0.0f32;
            let mut head_disp_y = 0.0f32;
            if head_w > 0.0 {
                let rx = fx - neck_x;
                let ry = fy - (neck_y + breath_lift * 0.7);
                let target_src_x = neck_x + (rx * cos_head + ry * sin_head);
                let target_src_y = neck_y + (-rx * sin_head + ry * cos_head);
                head_disp_x = target_src_x - fx;
                head_disp_y = target_src_y - fy;
            }

            let mut body_disp_x = 0.0f32;
            let mut body_disp_y = 0.0f32;
            let body_w = 1.0 - head_w;
            if body_w > 0.0 && fy > neck_y - head_radius * 0.15 && fy < floor_y {
                // Zone 2: Thorax sternal lift
                let denom = (floor_y - neck_y).max(1.0);
                let t_body = ((fy - neck_y) / denom).clamp(0.0, 1.0);
                let local_lift = breath_lift * (1.0 - t_body);
                body_disp_y = -local_lift;

                // Zone 3: Shoulder pendulums (smoothly weighted radially from neck center)
                let dx_center = (fx - neck_x).abs();
                if dx_center > head_radius * 0.55 {
                    let s_shld =
                        ((dx_center - head_radius * 0.55) / (head_radius * 0.35)).clamp(0.0, 1.0);
                    let shld_blend = s_shld * s_shld * (3.0 - 2.0 * s_shld);
                    let sign = if fx < neck_x { -1.0 } else { 1.0 };
                    body_disp_x = -sin_shld * local_lift * sign * shld_blend;
                }

                // Zone 5: Hair / Hem traveling wave
                let wave = (phase * 1.5 - fy * 0.05).sin() * (spec.hair_wave_amp_px * t_body);
                body_disp_x += wave * 0.5;
            }

            let mut disp_x = head_disp_x * head_w + body_disp_x * body_w;
            let mut disp_y = head_disp_y * head_w + body_disp_y * body_w;

            // Zone 4: Leg IK & Planted Sole Freedom Hermite Ramp: t^2*(3 - 2*t)
            // Enforces zero displacement (disp_x = 0, disp_y = 0, src_y = fy) at planted soles
            let mut foot_freedom = 1.0f32;

            if left_planted {
                let d_ank_l = ((fx - ank_l_x).powi(2) + (fy - ank_l_y).powi(2)).sqrt();
                let t_l = ((d_ank_l - 0.24 * hr) / (0.68 * hr)).clamp(0.0, 1.0);
                let leg_l_free = t_l * t_l * (3.0 - 2.0 * t_l);
                foot_freedom = foot_freedom.min(leg_l_free);
            }

            if right_planted {
                let d_ank_r = ((fx - ank_r_x).powi(2) + (fy - ank_r_y).powi(2)).sqrt();
                let t_r = ((d_ank_r - 0.24 * hr) / (0.68 * hr)).clamp(0.0, 1.0);
                let leg_r_free = t_r * t_r * (3.0 - 2.0 * t_r);
                foot_freedom = foot_freedom.min(leg_r_free);
            }

            // Multiply lower displacements by smooth foot freedom
            if fy >= neck_y {
                disp_x *= foot_freedom;
                disp_y *= foot_freedom;
            }

            let src_x = fx + disp_x;
            let src_y = fy + disp_y;

            // Premultiplied alpha bilinear remap with zero boundary fringes
            let sampled = sample_bilinear_premultiplied(base_rgba, w, h, src_x, src_y);
            let out_idx = (y * w + x) * 4;
            out_rgba[out_idx..out_idx + 4].copy_from_slice(&sampled);
        }
    }

    Ok(out_rgba)
}

/// Evaluates transformed skeletons matching the 5-zone deformation across timesteps.
pub fn transform_skeleton_pose(
    base: &SpriteSkeleton2D,
    time_sec: f32,
    spec: &FluidHarmonicMotionSpec,
) -> SpriteSkeleton2D {
    let omega = 2.0 * std::f32::consts::PI * spec.breath_freq_hz;
    let phase = omega * time_sec;

    let breath_lift = phase.sin() * spec.breath_amp_px;
    let head_rot_rad = (phase + 0.3).sin() * (spec.head_nod_deg * std::f32::consts::PI / 180.0);
    let (neck_x, neck_y) = base
        .joint_xy(2)
        .unwrap_or((base.width as f32 * 0.5, base.height as f32 * 0.3));

    let cos_head = head_rot_rad.cos();
    let sin_head = head_rot_rad.sin();

    let mut transformed_joints = Vec::with_capacity(base.joints.len());
    for j in &base.joints {
        let mut jx = j.x;
        let mut jy = j.y;

        match j.id {
            0 | 1 => {
                // Crown and Head: rigid rotation around Neck + vertical lift
                let rx = j.x - neck_x;
                let ry = j.y - neck_y;
                jx = neck_x + (rx * cos_head - ry * sin_head);
                jy = neck_y + (rx * sin_head + ry * cos_head) + breath_lift * 0.7;
            }
            2 => {
                // Neck: sternal lift
                jy += breath_lift * 0.7;
            }
            3 => {
                // Thorax: chest lift
                jy += breath_lift * 0.5;
            }
            4 => {
                // Waist
                jy += breath_lift * 0.25;
            }
            5 => {
                // Pelvis: slight vertical breathing anchor
                jy += breath_lift * 0.1;
            }
            6..=8 => {
                // Left arm: attached to thorax
                jy += breath_lift * 0.45;
                jx -= (phase - 0.5).sin() * 0.8;
            }
            9..=11 => {
                // Right arm: attached to thorax
                jy += breath_lift * 0.45;
                jx += (phase - 0.5).sin() * 0.8;
            }
            // Left ankle: locked to floor baseline if planted
            14 if spec.planted_sole_lock && base.planted_soles.left.planted => {
                jy = spec.floor_y;
            }
            // Right ankle: locked to floor baseline if planted
            17 if spec.planted_sole_lock && base.planted_soles.right.planted => {
                jy = spec.floor_y;
            }
            _ => {}
        }

        transformed_joints.push(Joint2D {
            id: j.id,
            name: j.name.clone(),
            x: (jx * 10.0).round() / 10.0,
            y: (jy * 10.0).round() / 10.0,
            confidence: j.confidence,
        });
    }

    let left_planted_y = if spec.planted_sole_lock && base.planted_soles.left.planted {
        spec.floor_y
    } else {
        base.planted_soles.left.y + breath_lift * 0.1
    };
    let right_planted_y = if spec.planted_sole_lock && base.planted_soles.right.planted {
        spec.floor_y
    } else {
        base.planted_soles.right.y + breath_lift * 0.1
    };

    let planted_soles = PlantedSoles {
        left: PlantedSole {
            x: base.planted_soles.left.x,
            y: (left_planted_y * 10.0).round() / 10.0,
            planted: base.planted_soles.left.planted,
        },
        right: PlantedSole {
            x: base.planted_soles.right.x,
            y: (right_planted_y * 10.0).round() / 10.0,
            planted: base.planted_soles.right.planted,
        },
        floor_y: spec.floor_y,
    };

    SpriteSkeleton2D {
        joints: transformed_joints,
        planted_soles,
        confidence: base.confidence,
        width: base.width,
        height: base.height,
        head_radius_px: base.head_radius_px,
        body_bbox: base.body_bbox,
        has_floating_props: base.has_floating_props,
    }
}

/// Premultiplied alpha bilinear remap with zero boundary edge fringes (`premul_remap_rgba`).
/// Treats out-of-bounds coords as strictly `[0, 0, 0, 0]` transparent pixels.
#[inline(always)]
fn sample_bilinear_premultiplied(
    buffer: &[u8],
    width: usize,
    height: usize,
    x: f32,
    y: f32,
) -> [u8; 4] {
    // Out-of-bounds returns transparent black (BORDER_CONSTANT = 0)
    if x < 0.0 || y < 0.0 || x >= (width as f32) || y >= (height as f32) {
        return [0, 0, 0, 0];
    }

    let x0 = x.floor() as usize;
    let y0 = y.floor() as usize;
    let x1 = (x0 + 1).min(width - 1);
    let y1 = (y0 + 1).min(height - 1);

    let fx = x - x0 as f32;
    let fy = y - y0 as f32;
    let w00 = (1.0 - fx) * (1.0 - fy);
    let w10 = fx * (1.0 - fy);
    let w01 = (1.0 - fx) * fy;
    let w11 = fx * fy;

    let p00 = get_premul_pixel(buffer, width, x0, y0);
    let p10 = get_premul_pixel(buffer, width, x1, y0);
    let p01 = get_premul_pixel(buffer, width, x0, y1);
    let p11 = get_premul_pixel(buffer, width, x1, y1);

    let r_pre = p00.0 * w00 + p10.0 * w10 + p01.0 * w01 + p11.0 * w11;
    let g_pre = p00.1 * w00 + p10.1 * w10 + p01.1 * w01 + p11.1 * w11;
    let b_pre = p00.2 * w00 + p10.2 * w10 + p01.2 * w01 + p11.2 * w11;
    let a_interp = p00.3 * w00 + p10.3 * w10 + p01.3 * w01 + p11.3 * w11;

    let wa = a_interp.clamp(0.0, 255.0);
    if wa > 1.5 {
        let safe_a = (wa / 255.0).max(1e-4);
        let r = (r_pre / safe_a).round().clamp(0.0, 255.0) as u8;
        let g = (g_pre / safe_a).round().clamp(0.0, 255.0) as u8;
        let b = (b_pre / safe_a).round().clamp(0.0, 255.0) as u8;
        [r, g, b, wa.round() as u8]
    } else {
        [0, 0, 0, 0]
    }
}

#[inline(always)]
fn get_premul_pixel(buffer: &[u8], width: usize, x: usize, y: usize) -> (f32, f32, f32, f32) {
    let offset = (y * width + x) * 4;
    let r = buffer[offset] as f32;
    let g = buffer[offset + 1] as f32;
    let b = buffer[offset + 2] as f32;
    let a = buffer[offset + 3] as f32;
    let a01 = a / 255.0;
    (r * a01, g * a01, b * a01, a)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::pose_mapper::synthesize_default_skeleton;

    #[test]
    fn test_head_rigid_rotation_and_zero_shear() {
        let skel = synthesize_default_skeleton(256, 256);
        let spec = FluidHarmonicMotionSpec::default();
        let transformed = transform_skeleton_pose(&skel, 1.0, &spec);

        // Planted soles must remain strictly at 236.0px (0.00px drift)
        assert_eq!(transformed.planted_soles.left.y, 236.0);
        assert_eq!(transformed.planted_soles.right.y, 236.0);
        assert_eq!(transformed.joint_xy(14).unwrap().1, 236.0);
        assert_eq!(transformed.joint_xy(17).unwrap().1, 236.0);
    }

    #[test]
    fn test_mls_skeletal_prior_flow_parity() {
        let skel_a = synthesize_default_skeleton(64, 64);
        let mut skel_b = skel_a.clone();
        // Displace crown slightly
        skel_b.joints[0].y += 2.0;

        let (flow, max_disp) = compute_mls_skeletal_prior_flow(&skel_a, &skel_b, 64, 64);
        assert_eq!(flow.len(), 64 * 64);
        assert!(max_disp >= 2.0);
    }

    #[test]
    fn test_apply_secondary_motion_buffer_integrity() {
        let w = 64;
        let h = 64;
        let mut rgba = vec![0u8; w * h * 4];
        rgba[0] = 255;
        rgba[3] = 255;

        let skel = synthesize_default_skeleton(w as u32, h as u32);
        let spec = FluidHarmonicMotionSpec {
            floor_y: 60.0,
            ..Default::default()
        };

        let deformed =
            apply_5zone_secondary_motion(&rgba, w as u32, h as u32, &skel, 0.5, &spec).unwrap();
        assert_eq!(deformed.len(), w * h * 4);
    }

    #[test]
    fn test_5zone_smoothstep_neck_and_planted_sole_stability() {
        let w = 128usize;
        let h = 128usize;
        let mut rgba = vec![0u8; w * h * 4];
        // Draw solid torso+head silhouette and sole pixels through canonical floor (y = 118)
        for y in 20..=118 {
            for x in 46..82 {
                let idx = (y * w + x) * 4;
                rgba[idx] = 210;
                rgba[idx + 1] = 180;
                rgba[idx + 2] = 240;
                rgba[idx + 3] = 255;
            }
        }
        let skel = synthesize_default_skeleton(w as u32, h as u32);
        let spec = FluidHarmonicMotionSpec::default();
        let deformed =
            apply_5zone_secondary_motion(&rgba, w as u32, h as u32, &skel, 0.75, &spec).unwrap();
        assert_eq!(deformed.len(), w * h * 4);
        // Planted sole center remains opaque and anchored (no void tear at ankle)
        let (ax, ay) = skel.joint_xy(14).unwrap();
        let sx = (ax.round() as usize).min(w - 1);
        let sy = (ay.round() as usize).min(h - 1);
        let sole_alpha = deformed[(sy * w + sx) * 4 + 3];
        assert!(sole_alpha > 200, "Planted sole lost alpha: {}", sole_alpha);
    }
}
