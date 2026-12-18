use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries, SpringDynamics};
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;

/// 1. Float Stability: Subnormals, Denormals, and Recovery
#[test]
fn test_adversarial_kinematics_subnormals_and_denormals() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default(); // 0..1920, 0..1080
    let dt = 1.0 / 120.0;

    // Subnormal / denormal floats near zero
    let subnormal_pos = f32::from_bits(1); // smallest positive subnormal: ~1.4e-45
    let min_pos = f32::MIN_POSITIVE; // smallest positive normal: ~1.175e-38
    let subnormal_neg = -f32::from_bits(1);

    for &test_val in &[subnormal_pos, min_pos, subnormal_neg, min_pos / 2.0] {
        let mut snap = CompanionStateSnapshot::new(1, 500.0, 500.0, 1920, 1080);
        snap.set_locomotion_state(LocomotionState::Fall);
        snap.vx = test_val;
        snap.vy = test_val;

        integrator.step_fixed(&mut snap, dt, &bounds);

        assert!(
            snap.vx.is_finite(),
            "vx must remain finite with subnormal input: {}",
            test_val
        );
        assert!(
            snap.vy.is_finite(),
            "vy must remain finite with subnormal input: {}",
            test_val
        );
        assert!(
            snap.x.is_finite(),
            "x must remain finite with subnormal input: {}",
            test_val
        );
        assert!(
            snap.y.is_finite(),
            "y must remain finite with subnormal input: {}",
            test_val
        );
    }
}

/// 2. Float Stability: NaN and Infinity Injection Across All 16 Locomotion States
#[test]
fn test_adversarial_kinematics_nan_inf_all_16_states() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default();
    let dt = 1.0 / 120.0;

    for state in LocomotionState::ALL {
        // Test with NaN position and velocity
        let mut snap_nan = CompanionStateSnapshot::new(42, f32::NAN, f32::NAN, 1920, 1080);
        snap_nan.set_locomotion_state(state);
        snap_nan.vx = f32::NAN;
        snap_nan.vy = f32::NAN;

        integrator.step_fixed(&mut snap_nan, dt, &bounds);

        assert!(
            snap_nan.x.is_finite(),
            "State {:?} failed to sanitize NaN x",
            state
        );
        assert!(
            snap_nan.y.is_finite(),
            "State {:?} failed to sanitize NaN y",
            state
        );
        assert!(
            snap_nan.vx.is_finite(),
            "State {:?} failed to sanitize NaN vx",
            state
        );
        assert!(
            snap_nan.vy.is_finite(),
            "State {:?} failed to sanitize NaN vy",
            state
        );

        // Test with +/- Infinity position and velocity
        let mut snap_inf =
            CompanionStateSnapshot::new(43, f32::INFINITY, f32::NEG_INFINITY, 1920, 1080);
        snap_inf.set_locomotion_state(state);
        snap_inf.vx = f32::INFINITY;
        snap_inf.vy = f32::NEG_INFINITY;

        integrator.step_fixed(&mut snap_inf, dt, &bounds);

        assert!(
            snap_inf.x.is_finite(),
            "State {:?} failed to sanitize Inf x",
            state
        );
        assert!(
            snap_inf.y.is_finite(),
            "State {:?} failed to sanitize Inf y",
            state
        );
        assert!(
            snap_inf.vx.is_finite(),
            "State {:?} failed to sanitize Inf vx",
            state
        );
        assert!(
            snap_inf.vy.is_finite(),
            "State {:?} failed to sanitize Inf vy",
            state
        );
    }
}

/// 3. Kinematics: Extreme Delta Times (Zero, Negative, Microscopic, Massive)
#[test]
fn test_adversarial_kinematics_extreme_delta_times() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default();

    let extreme_dts = [0.0, -0.016, 1e-12, 1e-7, 1e-4, 10.0, 1_000.0, 1_000_000.0];

    for &dt in &extreme_dts {
        let mut snap = CompanionStateSnapshot::new(10, 500.0, 500.0, 1920, 1080);
        snap.set_locomotion_state(LocomotionState::Fall);
        snap.vx = 50.0;
        snap.vy = 100.0;

        integrator.step_fixed(&mut snap, dt, &bounds);

        assert!(
            snap.x.is_finite(),
            "dt {} resulted in non-finite x: {}",
            dt,
            snap.x
        );
        assert!(
            snap.y.is_finite(),
            "dt {} resulted in non-finite y: {}",
            dt,
            snap.y
        );
        assert!(
            snap.vx.is_finite(),
            "dt {} resulted in non-finite vx: {}",
            dt,
            snap.vx
        );
        assert!(
            snap.vy.is_finite(),
            "dt {} resulted in non-finite vy: {}",
            dt,
            snap.vy
        );
    }
}

/// 4. Kinematics: Long-Running Numerical Stability (100,000 Steps Biological Phase)
#[test]
fn test_adversarial_kinematics_biological_phase_100k_steps() {
    let mut integrator = KinematicIntegrator::new();
    let bounds = ScreenBoundaries::default();
    let mut snap = CompanionStateSnapshot::new(1, 100.0, 1080.0, 1920, 1080);
    snap.set_locomotion_state(LocomotionState::Walk);

    for step in 0..100_000 {
        integrator.step_fixed(&mut snap, 0.016, &bounds);
        let jitter = integrator.biological_speed_jitter();

        assert!(
            (-0.080001..=0.080001).contains(&jitter),
            "Step {}: jitter {} outside +/- 8% bounds",
            step,
            jitter
        );
        assert!(
            integrator.biological_phase >= 0.0 && integrator.biological_phase <= 6_284.0,
            "Step {}: biological phase {} drifted outside wrap window",
            step,
            integrator.biological_phase
        );
    }
}

/// 5. Spring Dynamics: NaN Impulse and Boundary Clamping
#[test]
fn test_adversarial_spring_dynamics_extreme_impulses() {
    let mut spring = SpringDynamics::default();

    // Normal step
    spring.step(0.016);
    assert!((spring.scale_x - 1.0).abs() < 0.1);

    // Apply massive squash
    spring.apply_squash(100.0);
    assert!(spring.scale_x >= 0.5 && spring.scale_x <= 100.0); // before step clamp
    spring.step(0.016);
    assert!(
        spring.scale_x <= 1.8,
        "Spring scale_x exceeded 1.8 clamp: {}",
        spring.scale_x
    );
    assert!(
        spring.scale_y >= 0.5,
        "Spring scale_y dropped below 0.5 clamp: {}",
        spring.scale_y
    );

    // Apply negative intensity squash
    spring.apply_squash(-50.0);
    spring.step(0.016);
    assert!(spring.scale_x >= 0.5 && spring.scale_x <= 1.8);
    assert!(spring.scale_y >= 0.5 && spring.scale_y <= 1.8);
}

/// 6. Zero-Copy 64-Byte CompanionStateSnapshot Pod Layout & Alignment Invariants
#[test]
fn test_adversarial_snapshot_pod_invariants_and_offsets() {
    // 1. Size & Alignment
    assert_eq!(std::mem::size_of::<CompanionStateSnapshot>(), 64);
    assert_eq!(std::mem::align_of::<CompanionStateSnapshot>(), 64);

    // 2. Exact Field Offsets Validation
    let snap = CompanionStateSnapshot::default();
    let base_ptr = &snap as *const _ as usize;

    macro_rules! offset_of {
        ($field:ident) => {
            (&snap.$field as *const _ as usize) - base_ptr
        };
    }

    assert_eq!(offset_of!(companion_id), 0);
    assert_eq!(offset_of!(x), 4);
    assert_eq!(offset_of!(y), 8);
    assert_eq!(offset_of!(vx), 12);
    assert_eq!(offset_of!(vy), 16);
    assert_eq!(offset_of!(scale_x), 20);
    assert_eq!(offset_of!(scale_y), 24);
    assert_eq!(offset_of!(rotation), 28);
    assert_eq!(offset_of!(state_flags), 32);
    assert_eq!(offset_of!(locomotion_state), 36);
    assert_eq!(offset_of!(facing_left), 37);
    assert_eq!(offset_of!(is_dragging), 38);
    assert_eq!(offset_of!(is_grounded), 39);
    assert_eq!(offset_of!(is_climbing), 40);
    assert_eq!(offset_of!(current_action_id), 41);
    assert_eq!(offset_of!(current_frame), 42);
    assert_eq!(offset_of!(total_frames), 44);
    assert_eq!(offset_of!(screen_width), 46);
    assert_eq!(offset_of!(screen_height), 48);
    assert_eq!(offset_of!(_pad_u8), 50);
    assert_eq!(offset_of!(aura_intensity), 52);
    assert_eq!(offset_of!(contact_shadow_y), 56);
    assert_eq!(offset_of!(contact_shadow_opacity), 60);

    // 3. Unaligned Buffer Rejection
    // An aligned 128-byte buffer
    #[repr(align(64))]
    struct AlignedBuf([u8; 128]);
    let aligned = AlignedBuf([0u8; 128]);

    // Valid aligned cast
    let slice_ok = CompanionStateSnapshot::slice_from_bytes(&aligned.0);
    assert!(slice_ok.is_ok());
    assert_eq!(slice_ok.unwrap().len(), 2);

    // Unaligned offset slice: slice starting at offset 1
    let unaligned_slice = &aligned.0[1..65];
    let slice_err = CompanionStateSnapshot::slice_from_bytes(unaligned_slice);
    assert!(
        slice_err.is_err(),
        "Unaligned slice must fail bytemuck cast"
    );

    // Partial slop slice: 63 bytes or 65 bytes
    let truncated_slice = &aligned.0[0..63];
    assert!(CompanionStateSnapshot::slice_from_bytes(truncated_slice).is_err());
    let slop_slice = &aligned.0[0..65];
    assert!(CompanionStateSnapshot::slice_from_bytes(slop_slice).is_err());
}

/// 7. Zero-Copy Pod Roundtrip with 10,000 Pseudo-Random Bit Mutations
#[test]
fn test_adversarial_snapshot_pod_mutation_roundtrip() {
    for i in 0..10_000 {
        let snap = CompanionStateSnapshot {
            companion_id: (i * 1013) as u32,
            x: ((i as f32) * 1.37) % 3840.0,
            y: ((i as f32) * 2.71) % 2160.0,
            vx: ((i as f32) * -0.5) % 500.0,
            vy: ((i as f32) * 0.8) % 500.0,
            scale_x: 1.0 + ((i % 10) as f32) * 0.05,
            scale_y: 1.0 - ((i % 10) as f32) * 0.03,
            rotation: ((i as f32) * 0.01) % std::f32::consts::TAU,
            state_flags: (i * 7919) as u32,
            locomotion_state: ((i % 17) as u8),
            facing_left: ((i % 2) as u8),
            is_dragging: (((i / 2) % 2) as u8),
            is_grounded: (((i / 4) % 2) as u8),
            is_climbing: (((i / 8) % 2) as u8),
            current_action_id: ((i % 255) as u8),
            current_frame: ((i % 60) as u16),
            total_frames: 60,
            screen_width: 3840,
            screen_height: 2160,
            _pad_u8: [0, 0],
            aura_intensity: ((i % 100) as f32) / 100.0,
            contact_shadow_y: 2160.0,
            contact_shadow_opacity: 0.45,
        };

        let bytes = snap.as_bytes();
        assert_eq!(bytes.len(), 64);

        let recovered: &CompanionStateSnapshot = bytemuck::from_bytes(bytes);
        assert_eq!(recovered.companion_id, snap.companion_id);
        assert_eq!(recovered.x, snap.x);
        assert_eq!(recovered.y, snap.y);
        assert_eq!(recovered.vx, snap.vx);
        assert_eq!(recovered.vy, snap.vy);
        assert_eq!(recovered.scale_x, snap.scale_x);
        assert_eq!(recovered.scale_y, snap.scale_y);
        assert_eq!(recovered.locomotion_state, snap.locomotion_state);
        assert_eq!(recovered.state_flags, snap.state_flags);
    }
}
