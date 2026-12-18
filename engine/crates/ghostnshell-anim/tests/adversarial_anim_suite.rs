use ghostnshell_anim::*;

#[test]
fn test_adversarial_harmonic_spring_stability_100k_ticks() {
    let mut spring = HarmonicSpring::new(250.0, 16.0, 1.0);
    // Apply extreme initial shock
    spring.apply_impulse(-100.0);

    for step in 0..100_000 {
        spring.update(0.008);
        assert!(
            !spring.position.is_nan(),
            "Spring position became NaN at step {}",
            step
        );
        assert!(
            !spring.velocity.is_nan(),
            "Spring velocity became NaN at step {}",
            step
        );
        assert!(
            spring.position.abs() < 500.0,
            "Spring runaway detected at step {}",
            step
        );

        let (sx, sy) = spring.get_deformation_scales();
        assert!(!sx.is_nan());
        assert!(!sy.is_nan());
        assert!(
            sx > 0.0 && sy > 0.0,
            "Deformation scales must be strictly positive"
        );
    }

    // Must settle near 0
    assert!(spring.position.abs() < 0.01);
}

#[test]
fn test_adversarial_gif_elapsed_time_overflow_and_negative() {
    let delays = vec![50, 100, 150];
    let gif = GifAnimationSource::new(delays, Some(10), 64, 64);

    // Astronomical elapsed time
    let (idx, done) = gif.frame_at_elapsed(u64::MAX / 2);
    assert_eq!(idx, 2);
    assert!(done);

    // Frame duration index safety
    assert_eq!(gif.frame_duration_ms(9999), 50); // 9999 % 3 = 0 -> 50
}

#[test]
fn test_adversarial_atlas_out_of_bounds_cells() {
    let atlas = Atlas6x6Source::new(36, 128, 128, 42);

    for idx in 0..1000 {
        let uv = atlas.uv_for_cell(idx);
        assert!(uv.u_min >= 0.0 && uv.u_min <= 1.0);
        assert!(uv.u_max >= 0.0 && uv.u_max <= 1.0);
        assert!(uv.v_min >= 0.0 && uv.v_min <= 1.0);
        assert!(uv.v_max >= 0.0 && uv.v_max <= 1.0);
        assert!(uv.u_max > uv.u_min);
        assert!(uv.v_max > uv.v_min);
    }
}

#[test]
fn test_adversarial_contact_shadow_altitude_extremes() {
    // Companion at extreme negative Y (way below floor)
    let shadow_sub_floor = ContactShadow::compute(5000.0, 1080.0, 1.0, 0.45);
    assert_eq!(shadow_sub_floor.opacity, 0.45);

    // Companion at stratosphere (altitude 100,000)
    let shadow_stratosphere = ContactShadow::compute(-100_000.0, 1080.0, 1.0, 0.45);
    assert_eq!(shadow_stratosphere.opacity, 0.0);
    assert!(!shadow_stratosphere.scale_x.is_nan());
}

#[test]
fn test_adversarial_pipeline_sdk_empty_and_uniform_images() {
    // 0x0 buffer
    let empty_bbox = PipelineSdk::find_content_bounding_box(&[], 0, 0, 10);
    assert!(empty_bbox.is_none());

    // Fully transparent buffer
    let transparent = vec![0u8; 16 * 4];
    let transparent_bbox = PipelineSdk::find_content_bounding_box(&transparent, 4, 4, 0);
    assert!(transparent_bbox.is_none());
}
