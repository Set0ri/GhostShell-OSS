pub mod format;
pub mod living_light;
pub mod pipeline_sdk;

#[cfg(feature = "studio-pipeline")]
pub mod prompt_builder;
#[cfg(feature = "studio-pipeline")]
pub mod pose_mapper;
#[cfg(feature = "studio-pipeline")]
pub mod secondary_motion;
#[cfg(feature = "studio-pipeline")]
pub mod dual_track;

pub use format::{
    AnimationFormat, AnimationSource, Atlas6x6Source, BoneId, BoneTransform, Cel24fpsSource,
    FrameData, GifAnimationSource, RigKeyframe, Strip1xNSource, UvRect, VectorRigSource,
};

pub use living_light::{
    ActionVisualHook, ActionVisualHookRegistry, AuraState, ContactShadow, HarmonicSpring,
    HookDispatcher, HookEvent, HookEventType, MoteEmitter, ParticleMote,
};

pub use pipeline_sdk::{ContentBoundingBox, DecodedSpriteBuffer, PipelineSdk};

#[cfg(feature = "studio-pipeline")]
pub use prompt_builder::{
    build_studio_prompt, build_studio_prompt_detailed, compose_frame_over_4x4_green_grid,
    render_4x4_green_screen_canvas, LoopbackEndpointGuard, LoopbackGuardError, CANONICAL_FLOOR_Y,
    COLOR_BG_GREEN, COLOR_CENTER_GREEN, COLOR_FLOOR_GREEN, COLOR_QUARTER_GREEN, GRID_SPEC_STRING,
};

#[cfg(feature = "studio-pipeline")]
pub use pose_mapper::{
    estimate_sprite_skeleton, synthesize_default_skeleton, Joint2D, PlantedSole, PlantedSoles,
    PoseMapperError, SpriteSkeleton2D, JOINT_COUNT, JOINT_NAMES,
};

#[cfg(feature = "studio-pipeline")]
pub use secondary_motion::{
    apply_5zone_secondary_motion, compute_mls_skeletal_prior_flow, transform_skeleton_pose,
    FluidHarmonicMotionSpec, SecondaryMotionError,
};

#[cfg(feature = "studio-pipeline")]
pub use dual_track::{
    build_dual_track_showcase, compute_sha256_hex, try_decode_cel, DualTrackError,
    DualTrackShowcase,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_gif_animation_delay_and_looping() {
        let delays = vec![100, 200, 300]; // total 600ms
        let gif = GifAnimationSource::new(delays, Some(2), 128, 128);

        // At 0ms -> frame 0
        let (f0, done0) = gif.frame_at_elapsed(0);
        assert_eq!(f0, 0);
        assert!(!done0);

        // At 150ms -> frame 1 (since frame 0 is 0-100ms)
        let (f1, _) = gif.frame_at_elapsed(150);
        assert_eq!(f1, 1);

        // At 350ms -> frame 2 (100+200=300ms)
        let (f2, _) = gif.frame_at_elapsed(350);
        assert_eq!(f2, 2);

        // At 750ms -> second loop (600 + 150ms) -> frame 1
        let (f3, done3) = gif.frame_at_elapsed(750);
        assert_eq!(f3, 1);
        assert!(!done3);

        // At 1250ms -> finished 2 loops (1200ms) -> done
        let (_, done_final) = gif.frame_at_elapsed(1250);
        assert!(done_final);
    }

    #[test]
    fn test_1xn_horizontal_strip_uv_and_anchor() {
        let strip = Strip1xNSource::new(8, 128, 128, 100);
        assert_eq!(strip.ground_anchor_y, 236); // Default Y=236 verified

        let uv0 = strip.uv_for_frame(0);
        assert_eq!(uv0.u_min, 0.0);
        assert_eq!(uv0.u_max, 0.125);

        let uv7 = strip.uv_for_frame(7);
        assert_eq!(uv7.u_min, 0.875);
        assert_eq!(uv7.u_max, 1.0);
    }

    #[test]
    fn test_24fps_cel_timing() {
        let cel_source = Cel24fpsSource::new(24, 256, 256);
        assert_eq!(Cel24fpsSource::CEL_DURATION_MS, 42);

        // Exact GIF89a 24.000fps centisecond cadence: 24 frames = 1000ms (24.000 fps)
        let gif24 = Cel24fpsSource::gif89a_delays_ms(24);
        let total_ms: u32 = gif24.iter().sum();
        assert_eq!(total_ms, 1000);

        // First cel
        assert_eq!(cel_source.frame_index_at_ms(0), 0);
        // Half second in -> cel 11 or 12
        let idx = cel_source.frame_index_at_ms(500);
        assert!((11..=12).contains(&idx));
    }

    #[test]
    fn test_6x6_atlas_grid_uv_mapping() {
        let atlas = Atlas6x6Source::new(36, 64, 64, 50);

        // Cell 0: col 0, row 0
        let uv0 = atlas.uv_for_cell(0);
        assert!((uv0.u_min - 0.0).abs() < 1e-5);
        assert!((uv0.v_min - 0.0).abs() < 1e-5);
        assert!((uv0.u_max - (1.0 / 6.0)).abs() < 1e-5);

        // Cell 7: col 1, row 1 (7 % 6 = 1, 7 / 6 = 1)
        let uv7 = atlas.uv_for_cell(7);
        assert!((uv7.u_min - (1.0 / 6.0)).abs() < 1e-5);
        assert!((uv7.v_min - (1.0 / 6.0)).abs() < 1e-5);
    }

    #[test]
    fn test_procedural_vector_rig_lerp() {
        let mut kf0_bones = std::collections::HashMap::new();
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

        let mut kf1_bones = std::collections::HashMap::new();
        kf1_bones.insert(
            BoneId::Root,
            BoneTransform {
                x: 100.0,
                y: 50.0,
                rotation_rad: 1.0,
                scale_x: 2.0,
                scale_y: 2.0,
            },
        );

        let rig = VectorRigSource::new(
            vec![
                RigKeyframe {
                    timestamp_ms: 0,
                    bones: kf0_bones,
                },
                RigKeyframe {
                    timestamp_ms: 1000,
                    bones: kf1_bones,
                },
            ],
            128,
            128,
        );

        let midpoint = rig.sample_pose(500);
        let root = midpoint.get(&BoneId::Root).expect("Root bone missing");
        assert!((root.x - 50.0).abs() < 1e-3);
        assert!((root.y - 25.0).abs() < 1e-3);
        assert!((root.rotation_rad - 0.5).abs() < 1e-3);
        assert!((root.scale_x - 1.5).abs() < 1e-3);
    }

    #[test]
    fn test_living_light_shadow_and_squash_spring() {
        // Contact shadow
        let shadow_grounded = ContactShadow::compute(1080.0, 1080.0, 1.0, 0.45);
        assert_eq!(shadow_grounded.opacity, 0.45);

        let shadow_airborne = ContactShadow::compute(600.0, 1080.0, 1.0, 0.45);
        assert!(shadow_airborne.opacity < shadow_grounded.opacity);
        assert!(shadow_airborne.scale_x > shadow_grounded.scale_x);

        // Harmonic spring
        let mut spring = HarmonicSpring::default();
        spring.apply_impulse(-5.0); // Compress on landing
        spring.update(0.016);
        let (sx, sy) = spring.get_deformation_scales();
        assert!(sy < 1.0); // Squashed
        assert!(sx > 1.0); // Stretched horizontally
    }

    #[test]
    fn test_living_light_aura_motes_and_hooks() {
        let mut emitter = MoteEmitter::new(32);
        emitter.update(0.1, 500.0, 500.0, AuraState::Supercharged);
        assert!(!emitter.motes.is_empty());

        let mut dispatcher = HookDispatcher::new();
        dispatcher.dispatch(HookEvent {
            event_type: HookEventType::CastSpell,
            companion_id: 1,
            timestamp_ms: 1000,
            intensity: 1.0,
            tag: "expelliarmus".to_string(),
        });
        assert!(dispatcher.has_events());
        let events = dispatcher.drain_events();
        assert_eq!(events.len(), 1);
        assert_eq!(events[0].event_type, HookEventType::CastSpell);

        let mut hooks = ActionVisualHookRegistry::with_builtins();
        assert!(hooks.resolve("eat_popcorn").is_some());
        let added = hooks
            .load_json(r#"{"action_id":"custom_star_burst","aura_state":"Supercharged","spring_impulse":2.2,"emit_particles":true}"#)
            .unwrap();
        assert_eq!(added, 1);
        assert!(hooks.resolve("custom_star_burst").is_some());
    }

    #[test]
    fn test_pipeline_sdk_chroma_and_anchoring() {
        // 4x4 RGBA with center 2x2 green (#00FF00FF), outer magenta (#FF00FFFF)
        let mut pixels = vec![
            255, 0, 255, 255, 255, 0, 255, 255, 255, 0, 255, 255, 255, 0, 255, 255, 255, 0, 255,
            255, 0, 255, 0, 255, 0, 255, 0, 255, 255, 0, 255, 255, 255, 0, 255, 255, 0, 255, 0,
            255, 0, 255, 0, 255, 255, 0, 255, 255, 255, 0, 255, 255, 255, 0, 255, 255, 255, 0, 255,
            255, 255, 0, 255, 255,
        ];

        // Key out magenta
        PipelineSdk::extract_chroma_key(&mut pixels, (255, 0, 255), 10);
        let bbox = PipelineSdk::find_content_bounding_box(&pixels, 4, 4, 10)
            .expect("Content bbox expected");
        assert_eq!(bbox.min_x, 1);
        assert_eq!(bbox.max_x, 2);
        assert_eq!(bbox.min_y, 1);
        assert_eq!(bbox.max_y, 2);

        let offset_y = PipelineSdk::compute_anchor_offset_y(&bbox, 236);
        assert_eq!(offset_y, 236 - 2);
    }
}
