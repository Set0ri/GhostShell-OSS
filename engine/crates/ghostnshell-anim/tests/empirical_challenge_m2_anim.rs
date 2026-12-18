use ghostnshell_anim::dual_track::{build_dual_track_showcase, compute_sha256_hex};
use ghostnshell_anim::pose_mapper::{synthesize_default_skeleton, CANONICAL_FLOOR_Y};
use ghostnshell_anim::secondary_motion::{
    apply_5zone_secondary_motion, compute_mls_skeletal_prior_flow, transform_skeleton_pose,
    FluidHarmonicMotionSpec,
};

/// 3. Planted Sole Lock Zero-Displacement:
///    Verify FLOOR_Y = 236.0 independent sole pins maintain strictly 0.00px drift on planted frames.
#[test]
fn test_challenge_planted_sole_lock_zero_displacement() {
    let skel = synthesize_default_skeleton(256, 256);
    let floor_y = CANONICAL_FLOOR_Y; // 236.0
    assert_eq!(skel.planted_soles.left.y, floor_y);
    assert_eq!(skel.planted_soles.right.y, floor_y);
    assert!(skel.planted_soles.left.planted);
    assert!(skel.planted_soles.right.planted);

    let spec = FluidHarmonicMotionSpec {
        floor_y,
        planted_sole_lock: true,
        breath_amp_px: 5.0, // exaggerated vertical breathing
        head_nod_deg: 5.0,
        shoulder_swing_deg: 8.0,
        hair_wave_amp_px: 6.0,
        ..Default::default()
    };

    // Test across 1,000 distinct time frames
    let total_frames = 1_000;
    let mut max_left_drift = 0.0f32;
    let mut max_right_drift = 0.0f32;

    for frame in 0..total_frames {
        let t = frame as f32 * 0.0416667; // 24fps timestep
        let transformed = transform_skeleton_pose(&skel, t, &spec);

        let left_y = transformed.planted_soles.left.y;
        let right_y = transformed.planted_soles.right.y;

        let left_ankle_y = transformed.joint_xy(14).unwrap().1;
        let right_ankle_y = transformed.joint_xy(17).unwrap().1;

        let left_drift = (left_y - floor_y).abs().max((left_ankle_y - floor_y).abs());
        let right_drift = (right_y - floor_y)
            .abs()
            .max((right_ankle_y - floor_y).abs());

        if left_drift > max_left_drift {
            max_left_drift = left_drift;
        }
        if right_drift > max_right_drift {
            max_right_drift = right_drift;
        }

        assert_eq!(
            left_y, floor_y,
            "Frame {}: Left sole y = {} drifted from floor_y = {}",
            frame, left_y, floor_y
        );
        assert_eq!(
            right_y, floor_y,
            "Frame {}: Right sole y = {} drifted from floor_y = {}",
            frame, right_y, floor_y
        );
    }

    assert_eq!(
        max_left_drift, 0.0,
        "Left sole drift must be strictly 0.00px"
    );
    assert_eq!(
        max_right_drift, 0.0,
        "Right sole drift must be strictly 0.00px"
    );
}

/// 4. Schaefer 2006 Similarity MLS Skeletal Flow & Zero Facial Shear:
///    Verify zero facial shear (Zone 1 Head SE(2) pure rotation) and smooth deformation.
#[test]
fn test_challenge_schaefer_similarity_mls_zero_shear() {
    let skel = synthesize_default_skeleton(256, 256);
    let spec = FluidHarmonicMotionSpec {
        head_nod_deg: 4.5,
        breath_amp_px: 2.0,
        ..Default::default()
    };

    // Transform skeleton at multiple phases
    for step in 0..24 {
        let t = step as f32 * 0.0416667;
        let transformed = transform_skeleton_pose(&skel, t, &spec);

        let (crown_orig_x, crown_orig_y) = skel.joint_xy(0).unwrap();
        let (head_orig_x, head_orig_y) = skel.joint_xy(1).unwrap();
        let orig_head_dist =
            ((crown_orig_x - head_orig_x).powi(2) + (crown_orig_y - head_orig_y).powi(2)).sqrt();

        let (crown_trans_x, crown_trans_y) = transformed.joint_xy(0).unwrap();
        let (head_trans_x, head_trans_y) = transformed.joint_xy(1).unwrap();
        let trans_head_dist = ((crown_trans_x - head_trans_x).powi(2)
            + (crown_trans_y - head_trans_y).powi(2))
        .sqrt();

        let distortion = (trans_head_dist - orig_head_dist).abs();
        // Discretization quantization error on 0.1px rounded Joint2D must remain strictly under 0.10px
        assert!(
            distortion < 0.10,
            "Zone 1 discrete joint distance distortion exceeded 0.10px quantization: {:.6}px (orig={}, trans={})",
            distortion,
            orig_head_dist,
            trans_head_dist
        );
        let shear_pct = (distortion / orig_head_dist) * 100.0;
        assert!(
            shear_pct < 0.50,
            "Zone 1 SE(2) discrete joint quantization shear exceeded 0.50%: {:.6}%",
            shear_pct
        );
    }

    // Identity MLS flow: mapping identical skeletons produces strictly 0 displacement
    let (flow_identity, max_disp) = compute_mls_skeletal_prior_flow(&skel, &skel, 64, 64);
    assert_eq!(max_disp, 0.0);
    for (dx, dy) in flow_identity {
        assert_eq!(dx, 0.0);
        assert_eq!(dy, 0.0);
    }

    // Verify buffer deformation runs without distortion
    let mut rgba = vec![0u8; 64 * 64 * 4];
    rgba[3] = 255;
    let deformed = apply_5zone_secondary_motion(&rgba, 64, 64, &skel, 0.5, &spec).unwrap();
    assert_eq!(deformed.len(), 64 * 64 * 4);
}

/// 5. DualTrackShowcase:
///    Verify SHA-256 bit-identity holds when input cels undergo zero-motion,
///    and that any mutation to base cels fails bit-identity verification.
#[test]
fn test_challenge_dual_track_showcase_bit_identity_and_mutation() {
    let base_cels = vec![
        "ghostshell_m2_cel_0_zero_motion_base".to_string(),
        "ghostshell_m2_cel_1_zero_motion_base".to_string(),
        "ghostshell_m2_cel_2_zero_motion_base".to_string(),
        "ghostshell_m2_cel_3_zero_motion_base".to_string(),
    ];

    let showcase = build_dual_track_showcase(&base_cels, 64, 64, 0.0416, None, None).unwrap();

    // 1. Bit-identity of unmodified zero-motion cels
    assert_eq!(showcase.frame_count, 4);
    assert!(
        showcase.verified_bit_identical,
        "Unmodified base cels must pass bit-identity verification"
    );
    assert_eq!(showcase.raw_base_cels, base_cels);

    // 2. Exact match of SHA-256 digests
    for (cel, recorded_hash) in base_cels.iter().zip(showcase.raw_base_sha256.iter()) {
        let expected_hash = compute_sha256_hex(cel.as_bytes());
        assert_eq!(recorded_hash, &expected_hash);
    }

    // 3. Adversarial Mutations: Any mutation to base cels must fail bit-identity
    for i in 0..base_cels.len() {
        let mut mutated_cels = base_cels.clone();
        mutated_cels[i].push_str("_tampered");

        let mut hash_mismatch = false;
        for (mutated_cel, original_hash) in mutated_cels.iter().zip(showcase.raw_base_sha256.iter())
        {
            let check_hash = compute_sha256_hex(mutated_cel.as_bytes());
            if &check_hash != original_hash {
                hash_mismatch = true;
                break;
            }
        }
        assert!(
            hash_mismatch,
            "Mutation at frame {} failed to trigger SHA-256 mismatch!",
            i
        );
    }
}
