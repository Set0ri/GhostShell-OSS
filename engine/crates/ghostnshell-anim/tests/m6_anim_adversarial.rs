use ghostnshell_anim::format::{
    AnimationFormat, AnimationSource, Atlas6x6Source, BoneId, BoneTransform, Cel24fpsSource,
    GifAnimationSource, RigKeyframe, Strip1xNSource, VectorRigSource,
};
use ghostnshell_anim::living_light::{ContactShadow, HarmonicSpring};
use std::collections::HashMap;

/// 1. VectorRig Interpolation Under Wrap-Around and Edge Timestamps
#[test]
fn test_adversarial_vector_rig_interpolation_bounds() {
    let mut kf0_bones = HashMap::new();
    kf0_bones.insert(
        BoneId::Root,
        BoneTransform {
            x: 0.0,
            y: 0.0,
            rotation_rad: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
        },
    );
    kf0_bones.insert(
        BoneId::Head,
        BoneTransform {
            x: 0.0,
            y: -20.0,
            rotation_rad: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
        },
    );

    let mut kf1_bones = HashMap::new();
    kf1_bones.insert(
        BoneId::Root,
        BoneTransform {
            x: 50.0,
            y: 10.0,
            rotation_rad: 1.57,
            scale_x: 1.2,
            scale_y: 0.8,
        },
    );
    kf1_bones.insert(
        BoneId::Head,
        BoneTransform {
            x: 50.0,
            y: -10.0,
            rotation_rad: 0.50,
            scale_x: 1.1,
            scale_y: 0.9,
        },
    );

    let keyframes = vec![
        RigKeyframe {
            timestamp_ms: 0,
            bones: kf0_bones,
        },
        RigKeyframe {
            timestamp_ms: 1000,
            bones: kf1_bones,
        },
    ];

    let rig = VectorRigSource::new(keyframes, 128, 128);

    // Exact mid-point at 500ms
    let pose_500 = rig.sample_pose(500);
    let root_500 = pose_500.get(&BoneId::Root).unwrap();
    assert!((root_500.x - 25.0).abs() < 1e-4);
    assert!((root_500.y - 5.0).abs() < 1e-4);
    assert!((root_500.rotation_rad - 0.785).abs() < 1e-3);

    // Wrap-around u32::MAX
    let pose_max = rig.sample_pose(u32::MAX);
    assert!(pose_max.contains_key(&BoneId::Root));
    let root_max = pose_max.get(&BoneId::Root).unwrap();
    assert!(root_max.x.is_finite());
    assert!(root_max.y.is_finite());

    // Timestamp 0
    let pose_zero = rig.sample_pose(0);
    assert_eq!(pose_zero.get(&BoneId::Root).unwrap().x, 0.0);

    // Empty keyframes rig safety
    let empty_rig = VectorRigSource::new(vec![], 128, 128);
    let pose_empty = empty_rig.sample_pose(500);
    assert!(pose_empty.is_empty());
}

/// 2. GIF Animation Source Under Wrap-Around and 0ms Delays
#[test]
fn test_adversarial_gif_variable_delays_and_overflow() {
    let gif = GifAnimationSource::new(vec![50, 100, 150], Some(3), 64, 64);
    assert_eq!(gif.total_duration_ms(), 300);

    // Check looping at elapsed = 0, 50, 150, 300
    let (f0, done0) = gif.frame_at_elapsed(0);
    assert_eq!(f0, 0);
    assert!(!done0);

    let (f1, done1) = gif.frame_at_elapsed(50);
    assert_eq!(f1, 1);
    assert!(!done1);

    let (f2, done2) = gif.frame_at_elapsed(150);
    assert_eq!(f2, 2);
    assert!(!done2);

    // Loop iteration 3 (900ms) reaches max_loops (3) -> done = true
    let (f_done, done) = gif.frame_at_elapsed(900);
    assert_eq!(f_done, 2); // clamped at last frame
    assert!(done);

    // Extreme wrap-around u64::MAX
    let (f_max, done_max) = gif.frame_at_elapsed(u64::MAX);
    assert_eq!(f_max, 2);
    assert!(done_max);
}

/// 3. Cel24fps Frame Index Clamping
#[test]
fn test_adversarial_cel24fps_timing_and_no_loop() {
    let cel = Cel24fpsSource::new(24, 128, 128).with_loop(false);
    assert_eq!(cel.format_type(), AnimationFormat::Cel24fps);

    // 24 frames * 42ms = 1008ms total
    let f_start = cel.frame_index_at_ms(0);
    assert_eq!(f_start, 0);

    let f_mid = cel.frame_index_at_ms(500);
    assert_eq!(f_mid, (500 / 42) as usize);

    // Beyond duration with loop_mode=false -> clamp to last cel (23)
    let f_end = cel.frame_index_at_ms(2000);
    assert_eq!(f_end, 23);

    let f_overflow = cel.frame_index_at_ms(u64::MAX);
    assert_eq!(f_overflow, 23);
}

/// 4. 6x6 Atlas UV Cell Boundaries and Modulo
#[test]
fn test_adversarial_atlas_uv_bounds() {
    let atlas = Atlas6x6Source::new(36, 128, 128, 50);

    for idx in [0, 5, 6, 35, 36, 100, usize::MAX] {
        let uv = atlas.uv_for_cell(idx);
        assert!(uv.u_min >= 0.0 && uv.u_min <= 1.0);
        assert!(uv.u_max >= 0.0 && uv.u_max <= 1.0);
        assert!(uv.v_min >= 0.0 && uv.v_min <= 1.0);
        assert!(uv.v_max >= 0.0 && uv.v_max <= 1.0);
        assert!(uv.u_min < uv.u_max);
        assert!(uv.v_min < uv.v_max);
    }
}

/// 5. 1xN Strip UV Boundaries
#[test]
fn test_adversarial_strip_uv_bounds() {
    let strip = Strip1xNSource::new(10, 64, 64, 40);

    for idx in 0..10 {
        let uv = strip.uv_for_frame(idx);
        let expected_u_min = (idx as f32) / 10.0;
        let expected_u_max = ((idx + 1) as f32) / 10.0;
        assert!((uv.u_min - expected_u_min).abs() < 1e-5);
        assert!((uv.u_max - expected_u_max).abs() < 1e-5);
        assert_eq!(uv.v_min, 0.0);
        assert_eq!(uv.v_max, 1.0);
    }

    // Out of bounds wrap
    let uv_wrap = strip.uv_for_frame(15);
    assert_eq!(uv_wrap, strip.uv_for_frame(5));
}

/// 6. Contact Shadow Altitude Extremes and Sub-Floor
#[test]
fn test_adversarial_contact_shadow_sub_floor() {
    let floor_y = 1000.0;

    // Companion on the floor
    let shadow_floor = ContactShadow::compute(1000.0, floor_y, 1.0, 0.45);
    assert_eq!(shadow_floor.opacity, 0.45);

    // Companion below floor (e.g. falling through or sub-floor bounce)
    let shadow_subfloor = ContactShadow::compute(1200.0, floor_y, 1.0, 0.45);
    // Altitude clamped to 0.0 -> full opacity
    assert_eq!(shadow_subfloor.opacity, 0.45);

    // Companion way high up (altitude > max_height 600)
    let shadow_sky = ContactShadow::compute(-5000.0, floor_y, 1.0, 0.45);
    assert_eq!(shadow_sky.opacity, 0.0);
}

/// 7. Harmonic Spring Extreme Impulse and Volume Conservation
#[test]
fn test_adversarial_harmonic_spring_volume_conservation() {
    let mut spring = HarmonicSpring::default();

    // Extreme positive impulse
    spring.apply_impulse(5000.0);
    for _ in 0..100 {
        spring.update(0.016);
        let (scale_x, scale_y) = spring.get_deformation_scales();
        // Volume preservation invariant: scale_x * scale_y must strictly equal 1.0
        let volume_product = scale_x * scale_y;
        assert!(
            (volume_product - 1.0).abs() < 1e-5,
            "Volume invariant scale_x * scale_y violated: {}",
            volume_product
        );
        assert!((0.4..=2.5).contains(&scale_y));
    }
}
