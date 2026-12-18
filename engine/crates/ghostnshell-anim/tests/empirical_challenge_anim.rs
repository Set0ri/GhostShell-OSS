use ghostnshell_anim::*;
use std::collections::HashMap;
use std::time::Instant;

// =========================================================================
// Challenge 1: Stress test GIF, 1xN, cel, atlas, vector rig sources
// with out-of-range timestamps, negative dt, zero frame count, infinite loops
// =========================================================================

#[test]
fn test_challenge_1_sources_stress_extremes() {
    // 1A. GIF Source Stress
    // ------------------------------------
    // Zero frame count
    let empty_gif = GifAnimationSource::new(vec![], None, 64, 64);
    assert_eq!(empty_gif.frame_count(), 0);
    assert_eq!(empty_gif.frame_at_elapsed(0), (0, true));
    assert_eq!(empty_gif.frame_at_elapsed(10_000), (0, true));
    assert_eq!(empty_gif.frame_at_elapsed(u64::MAX), (0, true));
    let frame = empty_gif.decode_frame(999);
    assert_eq!(frame.index, 0);
    assert_eq!(frame.duration_ms, 100);
    assert_eq!(empty_gif.frame_duration_ms(0), 100);
    assert_eq!(empty_gif.total_duration_ms(), 0);

    // Infinite loop GIF (loop_count: None)
    let delays = vec![40, 60, 80]; // total 180ms
    let inf_gif = GifAnimationSource::new(delays.clone(), None, 128, 128);
    for elapsed in [0, 40, 100, 180, 181, 10_000, 1_000_000, u64::MAX / 2] {
        let (f_idx, done) = inf_gif.frame_at_elapsed(elapsed);
        assert!(
            !done,
            "Infinite loop GIF must never mark done at elapsed={}",
            elapsed
        );
        assert!(f_idx < 3, "Frame index must be in bounds");
    }

    // Finite loops with loop_count: Some(0) vs Some(3)
    let zero_loop_gif = GifAnimationSource::new(delays.clone(), Some(0), 128, 128);
    let (idx, done) = zero_loop_gif.frame_at_elapsed(0);
    assert!(done, "0-loop GIF must be done immediately");
    assert_eq!(idx, 2);

    let three_loop_gif = GifAnimationSource::new(delays.clone(), Some(3), 128, 128); // 3 * 180 = 540ms
    let (_, done_during) = three_loop_gif.frame_at_elapsed(539);
    assert!(!done_during);
    let (_, done_after) = three_loop_gif.frame_at_elapsed(540);
    assert!(done_after);
    let (final_idx, done_overflow) = three_loop_gif.frame_at_elapsed(u64::MAX);
    assert!(done_overflow);
    assert_eq!(final_idx, 2);

    // Zero-delay GIF
    let zero_delay_gif = GifAnimationSource::new(vec![0, 0, 0], None, 64, 64);
    assert_eq!(zero_delay_gif.frame_at_elapsed(500), (0, true));

    // 1B. 1xN Horizontal Strip Source Stress
    // ------------------------------------
    // Zero frame count
    let empty_strip = Strip1xNSource::new(0, 64, 64, 50);
    assert_eq!(empty_strip.frame_count(), 0);
    let uv_empty = empty_strip.uv_for_frame(10);
    assert_eq!(uv_empty, UvRect::default());
    let frame_empty = empty_strip.decode_frame(100);
    assert_eq!(frame_empty.index, 0);

    // Out-of-range frame indices
    let strip = Strip1xNSource::new(10, 100, 100, 42);
    for idx in [0, 9, 10, 999, usize::MAX] {
        let uv = strip.uv_for_frame(idx);
        assert!(uv.u_min >= 0.0 && uv.u_min <= 1.0);
        assert!(uv.u_max >= 0.0 && uv.u_max <= 1.0);
        assert!(uv.u_max > uv.u_min);
        let dec = strip.decode_frame(idx);
        assert!(dec.index < 10);
    }

    // 1C. 24fps Cel Source Stress
    // ------------------------------------
    // Zero cel count
    let empty_cel = Cel24fpsSource::new(0, 64, 64);
    assert_eq!(empty_cel.frame_count(), 0);
    assert_eq!(empty_cel.frame_index_at_ms(1000), 0);
    assert_eq!(empty_cel.decode_frame(50).index, 0);

    // Looping vs Non-looping at astronomical timestamps
    let cel_loop = Cel24fpsSource::new(24, 128, 128).with_loop(true);
    let cel_clamp = Cel24fpsSource::new(24, 128, 128).with_loop(false);

    assert_eq!(cel_clamp.frame_index_at_ms(100_000), 23);
    assert_eq!(cel_clamp.frame_index_at_ms(u64::MAX), 23);

    let loop_idx_astronomical = cel_loop.frame_index_at_ms(u64::MAX);
    assert!(loop_idx_astronomical < 24);

    // 1D. 6x6 Atlas Source Stress
    // ------------------------------------
    // Zero cell count
    let empty_atlas = Atlas6x6Source::new(0, 64, 64, 42);
    assert_eq!(empty_atlas.frame_count(), 0);
    let uv_empty_atlas = empty_atlas.uv_for_cell(0);
    assert!(uv_empty_atlas.u_min >= 0.0 && uv_empty_atlas.u_max <= 1.0);
    let dec_empty_atlas = empty_atlas.decode_frame(10);
    assert_eq!(dec_empty_atlas.index, 0);

    // Over-max cell count (clamp to 36)
    let over_atlas = Atlas6x6Source::new(100, 64, 64, 42);
    assert_eq!(over_atlas.frame_count(), 36);

    for idx in [0, 35, 36, 100, 10_000, usize::MAX] {
        let uv = over_atlas.uv_for_cell(idx);
        assert!(uv.u_min >= 0.0 && uv.u_min <= 1.0);
        assert!(uv.u_max >= 0.0 && uv.u_max <= 1.0);
        assert!(uv.v_min >= 0.0 && uv.v_min <= 1.0);
        assert!(uv.v_max >= 0.0 && uv.v_max <= 1.0);
    }

    // 1E. Vector Rig Source Stress
    // ------------------------------------
    // Zero keyframes
    let empty_rig = VectorRigSource::new(vec![], 128, 128);
    assert_eq!(empty_rig.frame_count(), 1); // safe min 1
    assert!(empty_rig.sample_pose(500).is_empty());
    assert_eq!(empty_rig.decode_frame(10).index, 0);

    // Single keyframe
    let mut single_bones = HashMap::new();
    single_bones.insert(
        BoneId::Root,
        BoneTransform {
            x: 10.0,
            y: 20.0,
            rotation_rad: 0.5,
            scale_x: 1.0,
            scale_y: 1.0,
        },
    );
    let single_rig = VectorRigSource::new(
        vec![RigKeyframe {
            timestamp_ms: 0,
            bones: single_bones,
        }],
        128,
        128,
    );
    let pose = single_rig.sample_pose(50_000);
    assert_eq!(pose.get(&BoneId::Root).unwrap().x, 10.0);

    // Degenerate timestamps: identical timestamps (dt = 0)
    let mut kf1 = HashMap::new();
    kf1.insert(
        BoneId::Root,
        BoneTransform {
            x: 0.0,
            y: 0.0,
            rotation_rad: 0.0,
            scale_x: 1.0,
            scale_y: 1.0,
        },
    );
    let mut kf2 = HashMap::new();
    kf2.insert(
        BoneId::Root,
        BoneTransform {
            x: 100.0,
            y: 100.0,
            rotation_rad: 1.0,
            scale_x: 2.0,
            scale_y: 2.0,
        },
    );

    let degen_rig = VectorRigSource::new(
        vec![
            RigKeyframe {
                timestamp_ms: 100,
                bones: kf1,
            },
            RigKeyframe {
                timestamp_ms: 100,
                bones: kf2,
            }, // dt = 0
        ],
        128,
        128,
    );
    let sample_degen = degen_rig.sample_pose(100);
    assert!(!sample_degen.get(&BoneId::Root).unwrap().x.is_nan());
    assert!(!sample_degen.get(&BoneId::Root).unwrap().x.is_infinite());

    // Non-monotonic keyframe timestamps & astronomical timestamp
    let multi_rig = VectorRigSource::new(
        vec![
            RigKeyframe {
                timestamp_ms: 0,
                bones: HashMap::new(),
            },
            RigKeyframe {
                timestamp_ms: 500,
                bones: HashMap::new(),
            },
            RigKeyframe {
                timestamp_ms: 1000,
                bones: HashMap::new(),
            },
        ],
        128,
        128,
    );
    let _ = multi_rig.sample_pose(u32::MAX);
}

// =========================================================================
// Challenge 2: Stress test HarmonicSpring with extreme impulse velocities
// and verify volume-preserving scale clamping (scale > 0, no NaN/Inf)
// =========================================================================

#[test]
fn test_challenge_2_harmonic_spring_extreme_impulses_and_volume_clamping() {
    let extreme_impulses = [
        -1e-5,
        1e-5,
        -100.0,
        100.0,
        -10_000.0,
        10_000.0,
        -1_000_000.0,
        1_000_000.0,
        -1e10,
        1e10,
        -1e20,
        1e20,
    ];

    for &impulse in &extreme_impulses {
        let mut spring = HarmonicSpring::new(180.0, 14.0, 1.0);
        spring.apply_impulse(impulse);

        // Immediate deformation scales right after extreme impulse
        let (sx0, sy0) = spring.get_deformation_scales();
        assert!(!sx0.is_nan(), "Scale X is NaN for impulse {}", impulse);
        assert!(!sy0.is_nan(), "Scale Y is NaN for impulse {}", impulse);
        assert!(!sx0.is_infinite(), "Scale X is Inf for impulse {}", impulse);
        assert!(!sy0.is_infinite(), "Scale Y is Inf for impulse {}", impulse);
        assert!(sx0 > 0.0 && sy0 > 0.0, "Scales must be strictly positive");
        assert!((0.4..=2.5).contains(&sy0), "Scale Y clamped to [0.4, 2.5]");
        assert!(
            (sx0 * sy0 - 1.0).abs() < 1e-4,
            "Must preserve 2D area (sx*sy == 1.0)"
        );

        // Step simulation forward through extreme damping forces
        for step in 0..10_000 {
            spring.update(0.016);

            let (sx, sy) = spring.get_deformation_scales();
            assert!(
                !sx.is_nan(),
                "Scale X NaN at step {} for impulse {}",
                step,
                impulse
            );
            assert!(
                !sy.is_nan(),
                "Scale Y NaN at step {} for impulse {}",
                step,
                impulse
            );
            assert!(
                !sx.is_infinite(),
                "Scale X Inf at step {} for impulse {}",
                step,
                impulse
            );
            assert!(
                !sy.is_infinite(),
                "Scale Y Inf at step {} for impulse {}",
                step,
                impulse
            );
            assert!(sx > 0.0 && sy > 0.0, "Scale must be strictly positive");
            assert!((0.4..=2.5).contains(&sy), "Scale Y clamped to [0.4, 2.5]");
            assert!((sx * sy - 1.0).abs() < 1e-4, "Area conservation invariant");
        }
    }

    // Stress test negative and anomalous dt
    let mut spring = HarmonicSpring::default();
    spring.apply_impulse(-50.0);
    // Negative dt must be clamped to 0.0001s
    spring.update(-1.0);
    assert!(!spring.position.is_nan());
    assert!(!spring.velocity.is_nan());

    // Massive dt must be clamped to 0.1s
    spring.update(100.0);
    assert!(!spring.position.is_nan());
    assert!(!spring.velocity.is_nan());

    // Zero dt
    spring.update(0.0);
    assert!(!spring.position.is_nan());

    let (sx, sy) = spring.get_deformation_scales();
    assert!(sx > 0.0 && sy > 0.0);
    assert!(!sx.is_nan() && !sy.is_nan());
}

// =========================================================================
// Challenge 3: Test Living Light contact shadow under negative floor offsets
// and verify clamped opacity [0.0, 1.0]
// =========================================================================

#[test]
fn test_challenge_3_contact_shadow_negative_floor_offsets_and_clamped_opacity() {
    let floor_y = 1080.0;
    let base_opacities = [0.0, 0.25, 0.45, 0.80, 1.0];

    for &base_op in &base_opacities {
        // Test 1: Companion deeply below the floor (negative floor offset / companion_y > floor_y)
        for sub_floor_y in [1081.0, 1200.0, 5000.0, 100_000.0] {
            let shadow = ContactShadow::compute(sub_floor_y, floor_y, 1.0, base_op);
            assert!(
                shadow.opacity >= 0.0 && shadow.opacity <= 1.0,
                "Opacity must be clamped within [0.0, 1.0] (got {})",
                shadow.opacity
            );
            assert_eq!(
                shadow.opacity, base_op,
                "Negative floor offset altitude is clamped to 0, producing base opacity"
            );
            assert!(shadow.scale_x > 0.0);
            assert!(shadow.scale_y > 0.0);
            assert!(!shadow.scale_x.is_nan());
            assert!(!shadow.scale_y.is_nan());
        }

        // Test 2: Floor itself is negative coordinate
        let neg_floor = -500.0;
        for comp_y in [-1500.0, -1000.0, -500.0, -400.0, 0.0, 1000.0] {
            let shadow = ContactShadow::compute(comp_y, neg_floor, 1.0, base_op);
            assert!(
                shadow.opacity >= 0.0 && shadow.opacity <= 1.0,
                "Negative floor opacity must be in [0.0, 1.0] (got {})",
                shadow.opacity
            );
            assert!(!shadow.opacity.is_nan());
            assert!(!shadow.scale_x.is_nan());
            assert!(!shadow.scale_y.is_nan());
        }

        // Test 3: Stratosphere companion (altitude >> 600px max_height)
        let shadow_sky = ContactShadow::compute(-50_000.0, floor_y, 1.0, base_op);
        assert_eq!(
            shadow_sky.opacity, 0.0,
            "Altitude exceeding max_height must yield 0 opacity"
        );
        assert!(shadow_sky.opacity >= 0.0 && shadow_sky.opacity <= 1.0);
    }
}

// =========================================================================
// Challenge 4: Benchmark animation tick overhead across 100 simultaneous
// animating shells (must be <0.1ms)
// =========================================================================

struct SimulatedShellAnimation {
    pub gif_source: GifAnimationSource,
    pub strip_source: Strip1xNSource,
    pub cel_source: Cel24fpsSource,
    pub atlas_source: Atlas6x6Source,
    pub rig_source: VectorRigSource,
    pub spring: HarmonicSpring,
    pub shadow_y: f32,
    pub shadow_opacity: f32,
    pub aura: AuraState,
    pub aura_intensity: f32,
    pub emitter: MoteEmitter,
    pub current_format: AnimationFormat,
    pub companion_y: f32,
    pub floor_y: f32,
}

impl SimulatedShellAnimation {
    pub fn new(id: usize) -> Self {
        let format = match id % 5 {
            0 => AnimationFormat::Gif,
            1 => AnimationFormat::Strip1xN,
            2 => AnimationFormat::Cel24fps,
            3 => AnimationFormat::Atlas6x6,
            _ => AnimationFormat::VectorRig,
        };

        let mut bones = HashMap::new();
        bones.insert(
            BoneId::Root,
            BoneTransform {
                x: 0.0,
                y: 0.0,
                rotation_rad: 0.0,
                scale_x: 1.0,
                scale_y: 1.0,
            },
        );
        let mut bones2 = HashMap::new();
        bones2.insert(
            BoneId::Root,
            BoneTransform {
                x: 10.0,
                y: 15.0,
                rotation_rad: 0.2,
                scale_x: 1.1,
                scale_y: 1.1,
            },
        );

        Self {
            gif_source: GifAnimationSource::new(vec![40, 50, 60, 50], None, 128, 128),
            strip_source: Strip1xNSource::new(8, 128, 128, 42),
            cel_source: Cel24fpsSource::new(24, 128, 128),
            atlas_source: Atlas6x6Source::new(36, 64, 64, 42),
            rig_source: VectorRigSource::new(
                vec![
                    RigKeyframe {
                        timestamp_ms: 0,
                        bones,
                    },
                    RigKeyframe {
                        timestamp_ms: 500,
                        bones: bones2,
                    },
                ],
                128,
                128,
            ),
            spring: HarmonicSpring::new(180.0, 14.0, 1.0),
            shadow_y: 0.0,
            shadow_opacity: 0.45,
            aura: match id % 4 {
                0 => AuraState::None,
                1 => AuraState::Glow,
                2 => AuraState::Charged,
                _ => AuraState::Supercharged,
            },
            aura_intensity: 0.0,
            emitter: MoteEmitter::new(32),
            current_format: format,
            companion_y: 900.0 + (id as f32 % 180.0),
            floor_y: 1080.0,
        }
    }

    #[inline(always)]
    pub fn tick(&mut self, dt_seconds: f32, elapsed_seconds: f32) {
        let elapsed_ms = (elapsed_seconds * 1000.0) as u64;

        // 1. Animation frame evaluation
        match self.current_format {
            AnimationFormat::Gif => {
                let _ = self.gif_source.frame_at_elapsed(elapsed_ms);
            }
            AnimationFormat::Strip1xN => {
                let frame_idx = (elapsed_ms / 42) as usize;
                let _ = self.strip_source.uv_for_frame(frame_idx);
            }
            AnimationFormat::Cel24fps => {
                let _ = self.cel_source.frame_index_at_ms(elapsed_ms);
            }
            AnimationFormat::Atlas6x6 => {
                let cell_idx = (elapsed_ms / 42) as usize;
                let _ = self.atlas_source.uv_for_cell(cell_idx);
            }
            AnimationFormat::VectorRig => {
                let _ = self.rig_source.sample_pose((elapsed_ms % 1000) as u32);
            }
        }

        // 2. Living Light Contact Shadow
        let shadow = ContactShadow::compute(self.companion_y, self.floor_y, 1.0, 0.45);
        self.shadow_y = shadow.shadow_y;
        self.shadow_opacity = shadow.opacity;

        // 3. Harmonic Spring update & volume-preserving deformation scale
        self.spring.update(dt_seconds);
        let _ = self.spring.get_deformation_scales();

        // 4. Living Light Aura Pulse evaluation
        self.aura_intensity = self.aura.evaluate_pulse(elapsed_seconds);

        // 5. Particle Motes Emitter update
        self.emitter
            .update(dt_seconds, 500.0, self.companion_y, self.aura);
    }
}

#[test]
fn test_challenge_4_benchmark_100_animating_shells_tick_overhead() {
    let shell_count = 100;
    let mut shells: Vec<SimulatedShellAnimation> =
        (0..shell_count).map(SimulatedShellAnimation::new).collect();

    let dt = 0.016; // 60 Hz frame tick
    let warmup_frames = 200;
    let measurement_frames = 5_000;
    let mut elapsed = 0.0f32;

    // Apply random impulses to exercise non-idle spring physics
    for (i, shell) in shells.iter_mut().enumerate() {
        if i % 3 == 0 {
            shell.spring.apply_impulse(-25.0);
        }
    }

    // Warmup
    for _ in 0..warmup_frames {
        elapsed += dt;
        for shell in &mut shells {
            shell.tick(dt, elapsed);
        }
    }

    // Benchmark measurement
    let mut durations_ns = Vec::with_capacity(measurement_frames);

    for frame in 0..measurement_frames {
        elapsed += dt;
        // Periodic impulses to keep physics active
        if frame % 250 == 0 {
            shells[frame % shell_count].spring.apply_impulse(-15.0);
        }

        let start = Instant::now();
        for shell in &mut shells {
            shell.tick(dt, elapsed);
        }
        let duration = start.elapsed();
        durations_ns.push(duration.as_nanos());
    }

    durations_ns.sort_unstable();
    let total_ns: u128 = durations_ns.iter().sum();
    let mean_us = (total_ns as f64) / (measurement_frames as f64) / 1000.0;
    let p50_us = (durations_ns[measurement_frames / 2] as f64) / 1000.0;
    let p95_us = (durations_ns[(measurement_frames * 95) / 100] as f64) / 1000.0;
    let p99_us = (durations_ns[(measurement_frames * 99) / 100] as f64) / 1000.0;
    let max_us = (*durations_ns.last().unwrap() as f64) / 1000.0;

    let mean_ms = mean_us / 1000.0;
    let p50_ms = p50_us / 1000.0;
    let p99_ms = p99_us / 1000.0;
    let max_ms = max_us / 1000.0;

    println!("===================================================================");
    println!("EMPIRICAL CHALLENGE 4: 100 SIMULTANEOUS ANIMATING SHELLS BENCHMARK");
    println!("Format distribution: 20 GIF, 20 Strip, 20 Cel, 20 Atlas, 20 Vector Rig");
    println!("Living Light hooks: Contact Shadow + Harmonic Spring + Aura + Motes");
    println!("Target requirement: < 0.100 ms (100.0 µs)");
    println!("Measured Mean:      {:.4} ms ({:.2} µs)", mean_ms, mean_us);
    println!("Measured Median:    {:.4} ms ({:.2} µs)", p50_ms, p50_us);
    println!(
        "Measured P95:       {:.4} ms ({:.2} µs)",
        p95_us / 1000.0,
        p95_us
    );
    println!("Measured P99:       {:.4} ms ({:.2} µs)", p99_ms, p99_us);
    println!("Measured Max:       {:.4} ms ({:.2} µs)", max_ms, max_us);
    #[cfg(debug_assertions)]
    let max_allowed_ms = 0.50; // 5.0x headroom for unoptimized debug builds (<= 0.500 ms)
    #[cfg(not(debug_assertions))]
    let max_allowed_ms = 0.10; // strictly < 0.100 ms in release

    let headroom_target = if cfg!(debug_assertions) {
        max_allowed_ms
    } else {
        0.10
    };
    println!(
        "Headroom:           {:.2}% below budget",
        ((headroom_target - mean_ms) / headroom_target) * 100.0
    );
    println!("===================================================================");

    assert!(
        mean_ms < max_allowed_ms,
        "Animation tick overhead across 100 simultaneous shells must be <{:.3}ms! Measured mean: {:.4}ms",
        max_allowed_ms,
        mean_ms
    );
}
