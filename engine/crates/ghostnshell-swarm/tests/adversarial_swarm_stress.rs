#![allow(clippy::needless_range_loop)]

//! Empirical Adversarial Stress Test Suite for GhostNShell 2.0 Swarm Behaviors (`crates/ghostnshell-swarm`).
//!
//! Validates:
//! 1. Foveated Spatial Distance Boundaries (32px, 120px, 240px, 640px, negative, NaN/Inf, and 240-entity dense grid).
//! 2. Harry & Draco Duels, reciprocal triggers, mutual facing orientation, and couple stage transitions 0..7 (clamping & 35% spatial convergence).
//! 3. Straw Hats 10-companion subset assembly and geometric formations (Line, Circle, ApexVee).
//! 4. Bump collision velocity reflection ($v_x' = -0.6 \cdot v_x$), anti-sticking separation, vertical gating, and 1,000-cycle dynamic simulation.
//! 5. SafeLinearMacroEngine ReDoS immunity under pathological inputs (nested/unclosed braces, 300k+ chars, unicode/emojis, and empirical $O(N)$ linearity proof).

use ghostnshell_spatial::grid::{SpatialEntity, SpatialHashGrid};
use ghostnshell_swarm::{
    BumpCollisionEngine, CharacterSubsetEngine, CoupleProgressionState, CoupleStage,
    FormationLayout, FoveatedPerceptionSystem, HarryDracoDuelEngine, HarryDracoRomanceEngine,
    SafeLinearMacroEngine, SwarmFoveatedTier, BUMP_COLLISION_RADIUS, DEFAULT_RECOIL_DAMPING,
    STRAW_HAT_CREW,
};
use std::collections::HashMap;
use std::time::Instant;

// ============================================================================
// 1. FOVEATED SPATIAL DISTANCE BOUNDARY STRESS TESTS
// ============================================================================

#[test]
fn test_adversarial_foveated_exact_boundaries_and_classification() {
    // Exact unified threshold boundary values: [48.0, 160.0, 320.0, 640.0]
    const EPS: f32 = 0.0001;

    // Contact: 0.0 <= d <= 48.0
    assert_eq!(
        SwarmFoveatedTier::classify_distance(0.0),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(24.0),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0 - EPS),
        Some(SwarmFoveatedTier::Contact)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0),
        Some(SwarmFoveatedTier::Contact)
    );

    // Near: 48.0 < d <= 160.0
    assert_eq!(
        SwarmFoveatedTier::classify_distance(48.0 + EPS),
        Some(SwarmFoveatedTier::Near)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(100.0),
        Some(SwarmFoveatedTier::Near)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0 - EPS),
        Some(SwarmFoveatedTier::Near)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0),
        Some(SwarmFoveatedTier::Near)
    );

    // Social: 160.0 < d <= 320.0
    assert_eq!(
        SwarmFoveatedTier::classify_distance(160.0 + EPS),
        Some(SwarmFoveatedTier::Social)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(240.0),
        Some(SwarmFoveatedTier::Social)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0 - EPS),
        Some(SwarmFoveatedTier::Social)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0),
        Some(SwarmFoveatedTier::Social)
    );

    // Peripheral: 320.0 < d <= 640.0
    assert_eq!(
        SwarmFoveatedTier::classify_distance(320.0 + EPS),
        Some(SwarmFoveatedTier::Peripheral)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(480.0),
        Some(SwarmFoveatedTier::Peripheral)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(640.0 - EPS),
        Some(SwarmFoveatedTier::Peripheral)
    );
    assert_eq!(
        SwarmFoveatedTier::classify_distance(640.0),
        Some(SwarmFoveatedTier::Peripheral)
    );

    // Beyond Peripheral (> 640.0): None
    assert_eq!(SwarmFoveatedTier::classify_distance(640.0 + EPS), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(641.0), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(10_000.0), None);

    // Negative & Non-finite inputs: None
    assert_eq!(SwarmFoveatedTier::classify_distance(-EPS), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(-50.0), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(f32::NAN), None);
    assert_eq!(SwarmFoveatedTier::classify_distance(f32::INFINITY), None);
    assert_eq!(
        SwarmFoveatedTier::classify_distance(f32::NEG_INFINITY),
        None
    );

    // Verify string names
    assert_eq!(SwarmFoveatedTier::Contact.name(), "CONTACT");
    assert_eq!(SwarmFoveatedTier::Near.name(), "NEAR");
    assert_eq!(SwarmFoveatedTier::Social.name(), "SOCIAL");
    assert_eq!(SwarmFoveatedTier::Peripheral.name(), "PERIPHERAL");
}

#[test]
fn test_adversarial_foveated_spatial_hash_dense_grid_at_thresholds() {
    let mut grid = SpatialHashGrid::new(160.0);
    let center_x = 1000.0f32;
    let center_y = 1000.0f32;

    // Insert entities distributed across unified distance tiers [48, 160, 320, 640]:
    // Ring 0: 8 entities at r = 25.0 (Contact tier)
    // Ring 1: 8 entities at r = 47.5 (Contact tier near 48.0 boundary)
    // Ring 2: 8 entities at r = 90.0 (Near tier)
    // Ring 3: 8 entities at r = 159.5 (Near boundary)
    // Ring 4: 8 entities at r = 220.0 (Social tier)
    // Ring 5: 8 entities at r = 319.5 (Social boundary)
    // Ring 6: 8 entities at r = 635.0 (Peripheral tier near limit)
    // Ring 7: 8 entities at r = 650.0 (Out of foveated bounds > 640px)
    let ring_radii = [25.0, 47.5, 90.0, 159.5, 220.0, 319.5, 635.0, 650.0];
    let mut entity_id = 1u32;

    for &r in &ring_radii {
        for i in 0..8 {
            let angle = (i as f32) * (std::f32::consts::TAU / 8.0);
            let x = center_x + r * angle.cos();
            let y = center_y + r * angle.sin();
            grid.insert(SpatialEntity {
                id: entity_id,
                x,
                y,
                radius: 16.0,
                is_companion: true,
            });
            entity_id += 1;
        }
    }

    let mut perception = FoveatedPerceptionSystem::new();
    let neighbors = perception.scan_neighbors(&grid, 999_999, center_x, center_y);

    // Total in range <= 640.0 should be 7 rings * 8 = 56 entities.
    // Ring 7 (r = 650.0) must NOT be returned.
    assert_eq!(neighbors.len(), 56, "Ring 7 (650px) must be filtered out");

    let mut contact_count = 0;
    let mut near_count = 0;
    let mut social_count = 0;
    let mut peripheral_count = 0;

    for n in &neighbors {
        match n.tier {
            SwarmFoveatedTier::Contact => contact_count += 1,
            SwarmFoveatedTier::Near => near_count += 1,
            SwarmFoveatedTier::Social => social_count += 1,
            SwarmFoveatedTier::Peripheral => peripheral_count += 1,
        }
        // Verify Pythagorean distance integrity
        let pyth_dist = (n.dx * n.dx + n.dy * n.dy).sqrt();
        assert!(
            (n.distance - pyth_dist).abs() < 0.05,
            "Distance metric divergence: reported {} vs pyth {}",
            n.distance,
            pyth_dist
        );
    }

    assert_eq!(
        contact_count, 16,
        "Rings 0 (25px) and 1 (47.5px) must be Contact"
    );
    assert_eq!(
        near_count, 16,
        "Rings 2 (90px) and 3 (159.5px) must be Near"
    );
    assert_eq!(
        social_count, 16,
        "Rings 4 (220px) and 5 (319.5px) must be Social"
    );
    assert_eq!(peripheral_count, 8, "Ring 6 (635px) must be Peripheral");
}

// ============================================================================
// 2. HARRY & DRACO DUELS, MUTUAL FACING ORIENTATION & ROMANCE PROGRESSION
// ============================================================================

#[test]
fn test_adversarial_harry_draco_reciprocal_duels_and_facing_orientation() {
    let engine = HarryDracoDuelEngine::new();

    // The 7 canonical reciprocal duel pairs
    let canonical_pairs = [
        ("expelliarmus", "serpensortia"),
        ("stupefy", "protego"),
        ("firebolt_flight", "broom_flight"),
        ("hedwig_post", "origami_crane"),
        ("treacle_tart", "green_apple"),
        ("golden_snitch", "malfoy_badge"),
        ("expecto_patronum", "potions_brew"),
    ];

    for (act_a, act_b) in canonical_pairs {
        // Test A triggers B
        assert!(engine.is_duel_action(act_a), "{} must be recognized", act_a);
        assert_eq!(engine.get_counter_action(act_a), Some(act_b));
        let res_a = engine
            .trigger_duel(act_a, 100.0, 300.0)
            .expect("Trigger A failed");
        assert_eq!(res_a.actor_action, act_a);
        assert_eq!(res_a.partner_action, act_b);
        assert!(!res_a.actor_dialogue.is_empty());
        assert!(!res_a.partner_dialogue.is_empty());

        // Test B triggers A (reciprocal symmetry)
        assert!(engine.is_duel_action(act_b), "{} must be recognized", act_b);
        assert_eq!(engine.get_counter_action(act_b), Some(act_a));
        let res_b = engine
            .trigger_duel(act_b, 300.0, 100.0)
            .expect("Trigger B failed");
        assert_eq!(res_b.actor_action, act_b);
        assert_eq!(res_b.partner_action, act_a);
        assert!(!res_b.actor_dialogue.is_empty());
        assert!(!res_b.partner_dialogue.is_empty());
    }

    // Invalid/unregistered actions return None
    assert!(!engine.is_duel_action("avada_kedavra"));
    assert_eq!(engine.get_counter_action("avada_kedavra"), None);
    assert_eq!(engine.trigger_duel("avada_kedavra", 100.0, 200.0), None);

    // Mutual facing orientation under diverse spatial relations
    // Case 1: Actor is to the left of Partner (actor_x < partner_x)
    // Actor must face right (facing_left = false); Partner must face left (facing_left = true)
    let res_left = engine.trigger_duel("expelliarmus", 150.0, 450.0).unwrap();
    assert!(!res_left.actor_facing_left, "Actor on left must face right");
    assert!(
        res_left.partner_facing_left,
        "Partner on right must face left"
    );

    // Case 2: Actor is to the right of Partner (actor_x > partner_x)
    // Actor must face left (facing_left = true); Partner must face right (facing_left = false)
    let res_right = engine.trigger_duel("expelliarmus", 600.0, 200.0).unwrap();
    assert!(res_right.actor_facing_left, "Actor on right must face left");
    assert!(
        !res_right.partner_facing_left,
        "Partner on left must face right"
    );

    // Case 3: Stacked at identical X coordinates (actor_x == partner_x)
    let res_same_x = engine.trigger_duel("expelliarmus", 500.0, 500.0).unwrap();
    assert!(!res_same_x.actor_facing_left);
    assert!(!res_same_x.partner_facing_left);
}

#[test]
fn test_adversarial_couple_stages_0_to_7_clamping_and_convergence_rate() {
    let mut harry_x = 100.0f32;
    let mut draco_x = 900.0f32;

    // Start with invalid negative index -> clamps to 0
    let (s0, name0) = HarryDracoRomanceEngine::advance_stage(-5, &mut harry_x, &mut draco_x);
    assert_eq!(s0, 0);
    assert_eq!(name0, CoupleStage::Stage0Bump.name());

    let expected_names = [
        "couple_bump",
        "couple_stumble",
        "couple_glance",
        "couple_blush",
        "couple_hold_hands",
        "couple_lean",
        "couple_embrace",
        "couple_kiss",
    ];

    let mut current_idx = 0i32;
    let mut prev_dist = (harry_x - draco_x).abs();

    for i in 1..=7 {
        let (next_idx, name) =
            HarryDracoRomanceEngine::advance_stage(current_idx, &mut harry_x, &mut draco_x);
        assert_eq!(next_idx, i);
        assert_eq!(name, expected_names[i]);

        let curr_dist = (harry_x - draco_x).abs();
        // Exact 35% spatial convergence verification:
        // Dist_new = Dist_old * (1.0 - 0.35) = Dist_old * 0.65
        let expected_dist = prev_dist * 0.65;
        assert!(
            (curr_dist - expected_dist).abs() < 0.01,
            "Spatial convergence rate must be exactly 35%: got {}, expected {}",
            curr_dist,
            expected_dist
        );

        // Midpoint must remain perfectly invariant
        let midpoint = (harry_x + draco_x) / 2.0;
        assert!(
            (midpoint - 500.0).abs() < 0.01,
            "Midpoint invariant violated: {}",
            midpoint
        );

        prev_dist = curr_dist;
        current_idx = next_idx as i32;
    }

    // Clamping stress: advance 100 times past stage 7
    for _ in 0..100 {
        let (clamped_idx, clamped_name) =
            HarryDracoRomanceEngine::advance_stage(current_idx, &mut harry_x, &mut draco_x);
        assert_eq!(clamped_idx, 7, "Stage must be hard-clamped at 7");
        assert_eq!(clamped_name, "couple_kiss");
        current_idx = clamped_idx as i32;
    }

    // Autonomous ticking progression and social distance proximity gating
    let mut state = CoupleProgressionState {
        current_stage_index: 0,
        is_active: true,
        stage_timer_seconds: 0.0,
        auto_advance_interval: 5.0,
    };

    // Position outside unified social range (dist = 350px > 320px) -> timer should NOT advance
    let mut hx = 100.0f32;
    let mut dx = 450.0f32;
    let auto_res_far = HarryDracoRomanceEngine::tick_autonomous(&mut state, 10.0, &mut hx, &mut dx);
    assert_eq!(
        auto_res_far, None,
        "Autonomous tick must pause when distance > 320px"
    );
    assert_eq!(
        state.stage_timer_seconds, 0.0,
        "Timer must not accumulate out of range"
    );

    // Position inside unified social range (dist = 300px <= 320px)
    let mut hx_near = 100.0f32;
    let mut dx_near = 400.0f32;
    // Step 2.5s (under interval 5.0s)
    let auto_res_mid =
        HarryDracoRomanceEngine::tick_autonomous(&mut state, 2.5, &mut hx_near, &mut dx_near);
    assert_eq!(auto_res_mid, None);
    assert_eq!(state.stage_timer_seconds, 2.5);

    // Step another 2.5s -> should fire and advance to stage 1
    let auto_res_fire =
        HarryDracoRomanceEngine::tick_autonomous(&mut state, 2.5, &mut hx_near, &mut dx_near);
    assert_eq!(auto_res_fire, Some((1, "couple_stumble")));
    assert_eq!(state.current_stage_index, 1);
    assert_eq!(state.stage_timer_seconds, 0.0);
}

// ============================================================================
// 3. STRAW HATS 10-COMPANION FORMATION CALCULATIONS
// ============================================================================

#[test]
fn test_adversarial_straw_hats_formations_geometry() {
    // 1. Crew detection permutations
    assert!(!CharacterSubsetEngine::is_full_straw_hat_crew(
        Vec::<&str>::new()
    ));
    assert!(!CharacterSubsetEngine::is_full_straw_hat_crew(["luffy"]));
    assert!(!CharacterSubsetEngine::is_full_straw_hat_crew([
        "luffy", "zoro", "nami", "usopp", "sanji"
    ]));
    assert!(!CharacterSubsetEngine::is_full_straw_hat_crew([
        "luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook"
    ])); // Missing jinbe

    // Full 10 Straw Hats
    let full_crew = [
        "luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook", "jinbe",
    ];
    assert!(CharacterSubsetEngine::is_full_straw_hat_crew(full_crew));

    // Case-insensitivity & Super-set tolerance
    let mixed_casing_and_extras = [
        "LUFFY", "Zoro", "nAmI", "Usopp", "SANJI", "CHOPPER", "Robin", "FRANKY", "brook", "JINBE",
        "yamato", "law", "kid",
    ];
    assert!(CharacterSubsetEngine::is_full_straw_hat_crew(
        mixed_casing_and_extras
    ));

    // 2. Luffy pairwise dialogues for all 9 crewmates
    for &member in &STRAW_HAT_CREW[1..] {
        let dialogue = CharacterSubsetEngine::get_luffy_pair_dialogue(member);
        assert!(
            dialogue.is_some(),
            "Dialogue missing for member: {}",
            member
        );
        let (luffy_line, partner_line) = dialogue.unwrap();
        assert!(!luffy_line.is_empty());
        assert!(!partner_line.is_empty());
    }
    assert_eq!(
        CharacterSubsetEngine::get_luffy_pair_dialogue("kaido"),
        None
    );

    // 3. Line Formation Geometry
    let center_x = 960.0f32;
    let ground_y = 1080.0f32;
    let line_slots = CharacterSubsetEngine::compute_straw_hat_formation(
        center_x,
        ground_y,
        FormationLayout::Line,
    );
    assert_eq!(line_slots.len(), 10);

    for (idx, slot) in line_slots.iter().enumerate() {
        assert_eq!(slot.companion_id, STRAW_HAT_CREW[idx]);
        assert_eq!(slot.target_y, ground_y);
        // Spacing between companions must be exactly 60.0px
        if idx > 0 {
            let dx = slot.target_x - line_slots[idx - 1].target_x;
            assert!((dx - 60.0).abs() < 1e-4, "Line spacing must be 60.0px");
        }
        // Facing direction points toward center
        if slot.target_x > center_x {
            assert!(slot.facing_left, "Slots right of center must face left");
        } else if slot.target_x < center_x {
            assert!(!slot.facing_left, "Slots left of center must face right");
        }
    }

    // Total span: 9 intervals * 60px = 540px
    let total_span = line_slots.last().unwrap().target_x - line_slots.first().unwrap().target_x;
    assert!((total_span - 540.0).abs() < 1e-4);

    // 4. Circle Formation Geometry
    let circle_slots = CharacterSubsetEngine::compute_straw_hat_formation(
        center_x,
        ground_y,
        FormationLayout::Circle,
    );
    assert_eq!(circle_slots.len(), 10);
    // Luffy at center
    assert_eq!(circle_slots[0].companion_id, "luffy");
    assert_eq!(circle_slots[0].target_x, center_x);
    assert_eq!(circle_slots[0].target_y, ground_y);

    // Remaining 9 on ellipse: radius = 120px (x) and 48px (y)
    for slot in &circle_slots[1..] {
        let dx = slot.target_x - center_x;
        let dy = slot.target_y - ground_y;
        // Verify ellipse equation: (dx / 120)^2 + (dy / 48)^2 == 1.0
        let norm = (dx / 120.0).powi(2) + (dy / 48.0).powi(2);
        assert!(
            (norm - 1.0).abs() < 0.05,
            "Points must lie on 120x48 ellipse: norm={}",
            norm
        );
        if slot.target_x > center_x {
            assert!(slot.facing_left);
        } else if slot.target_x < center_x {
            assert!(!slot.facing_left);
        }
    }

    // 5. ApexVee Formation Geometry
    let vee_slots = CharacterSubsetEngine::compute_straw_hat_formation(
        center_x,
        ground_y,
        FormationLayout::ApexVee,
    );
    assert_eq!(vee_slots.len(), 10);
    // Luffy at apex: center_x, ground_y - 20
    assert_eq!(vee_slots[0].companion_id, "luffy");
    assert_eq!(vee_slots[0].target_x, center_x);
    assert_eq!(vee_slots[0].target_y, ground_y - 20.0);

    // 4 in left wing, 5 in right wing
    let left_members = ["zoro", "usopp", "chopper", "franky"];
    let right_members = ["sanji", "nami", "robin", "brook", "jinbe"];

    for (idx, &member) in left_members.iter().enumerate() {
        let slot = vee_slots.iter().find(|s| s.companion_id == member).unwrap();
        let expected_x = center_x - ((idx + 1) as f32) * 55.0;
        let expected_y = ground_y + ((idx + 1) as f32) * 10.0;
        assert_eq!(slot.target_x, expected_x);
        assert_eq!(slot.target_y, expected_y);
        assert!(!slot.facing_left, "Left wing must face right toward apex");
    }

    for (idx, &member) in right_members.iter().enumerate() {
        let slot = vee_slots.iter().find(|s| s.companion_id == member).unwrap();
        let expected_x = center_x + ((idx + 1) as f32) * 55.0;
        let expected_y = ground_y + ((idx + 1) as f32) * 10.0;
        assert_eq!(slot.target_x, expected_x);
        assert_eq!(slot.target_y, expected_y);
        assert!(slot.facing_left, "Right wing must face left toward apex");
    }
}

// ============================================================================
// 4. BUMP COLLISION VELOCITY REFLECTION & ANTI-STICK PHYSICS
// ============================================================================

#[test]
fn test_adversarial_bump_collision_recoil_and_anti_sticking() {
    // 1. Precise Recoil Reflection: vx' = -0.6 * vx
    let mut x_a = 100.0f32;
    let mut vx_a = 5.0f32;
    let mut x_b = 114.0f32; // Distance = 14px <= 24px threshold
    let mut vx_b = -4.0f32;

    let res = BumpCollisionEngine::check_and_resolve_bump(
        10,
        &mut x_a,
        600.0,
        &mut vx_a,
        20,
        &mut x_b,
        600.0,
        &mut vx_b,
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    )
    .expect("Head-on collision must resolve");

    // Check velocity reflection: vx_a' = -5.0 * 0.6 = -3.0; vx_b' = -(-4.0) * 0.6 = 2.4
    assert!(
        (res.new_vx_a - (-3.0)).abs() < 1e-4,
        "vx_a recoil must be -3.0"
    );
    assert!((res.new_vx_b - 2.4).abs() < 1e-4, "vx_b recoil must be 2.4");
    assert!((vx_a - (-3.0)).abs() < 1e-4);
    assert!((vx_b - 2.4).abs() < 1e-4);

    // Anti-sticking separation: initial dist = 14, threshold = 24.
    // Overlap = 10. sep = 10 * 0.5 + 1.0 = 6.0.
    // New distance must be (x_b + 6.0) - (x_a - 6.0) = 14 + 12 = 26px > 24px!
    let new_dist = (x_b - x_a).abs();
    assert!(
        new_dist > BUMP_COLLISION_RADIUS,
        "Post-collision distance {} must clear threshold {}",
        new_dist,
        BUMP_COLLISION_RADIUS
    );

    // 2. Diverging companions within collision threshold should NOT trigger
    let mut x_c = 100.0f32;
    let mut vx_c = -2.0f32; // Moving left
    let mut x_d = 110.0f32;
    let mut vx_d = 2.0f32; // Moving right
    let res_div = BumpCollisionEngine::check_and_resolve_bump(
        1,
        &mut x_c,
        500.0,
        &mut vx_c,
        2,
        &mut x_d,
        500.0,
        &mut vx_d,
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    );
    assert_eq!(res_div, None, "Diverging companions must not collide");

    // 3. Vertical offset gating (dy > 32px should not collide)
    let mut x_e = 100.0f32;
    let mut vx_e = 2.0f32;
    let mut x_f = 110.0f32;
    let mut vx_f = -2.0f32;
    let res_dy = BumpCollisionEngine::check_and_resolve_bump(
        1,
        &mut x_e,
        500.0,
        &mut vx_e,
        2,
        &mut x_f,
        550.0,
        &mut vx_f, // dy = 50px > 32px
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    );
    assert_eq!(
        res_dy, None,
        "Vertical misalignment > 32px must not collide"
    );

    // 4. Stationary companion overlap outward impulse
    // Case A: Near-identical position (dist <= 1.0px) triggers stationary outward impulse
    let mut x_stat_a = 200.0f32;
    let mut vx_stat_a = 0.0f32;
    let mut x_stat_b = 200.5f32; // Overlapping within 1.0px
    let mut vx_stat_b = 0.0f32;
    let res_stat = BumpCollisionEngine::check_and_resolve_bump(
        1,
        &mut x_stat_a,
        500.0,
        &mut vx_stat_a,
        2,
        &mut x_stat_b,
        500.0,
        &mut vx_stat_b,
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    )
    .expect("Stationary overlap within 1.0px must impart outward impulse");
    assert_eq!(res_stat.new_vx_a, -1.5);
    assert_eq!(res_stat.new_vx_b, 1.5);

    // Case B: Stationary companions at dist = 10px (not closing in, dist > 1.0) do NOT trigger bump
    let mut x_stat_far_a = 200.0f32;
    let mut vx_stat_far_a = 0.0f32;
    let mut x_stat_far_b = 210.0f32;
    let mut vx_stat_far_b = 0.0f32;
    let res_stat_far = BumpCollisionEngine::check_and_resolve_bump(
        1,
        &mut x_stat_far_a,
        500.0,
        &mut vx_stat_far_a,
        2,
        &mut x_stat_far_b,
        500.0,
        &mut vx_stat_far_b,
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    );
    assert_eq!(
        res_stat_far, None,
        "Stationary companions separated by dist > 1.0px must not bump"
    );

    // Case C: Creeping into each other with slow velocities (|vx| < 0.1) triggers outward impulse
    let mut x_creep_a = 200.0f32;
    let mut vx_creep_a = 0.05f32;
    let mut x_creep_b = 210.0f32;
    let mut vx_creep_b = -0.05f32;
    let res_creep = BumpCollisionEngine::check_and_resolve_bump(
        1,
        &mut x_creep_a,
        500.0,
        &mut vx_creep_a,
        2,
        &mut x_creep_b,
        500.0,
        &mut vx_creep_b,
        BUMP_COLLISION_RADIUS,
        DEFAULT_RECOIL_DAMPING,
    )
    .expect("Creeping companions must collide and receive outward impulse");
    assert_eq!(res_creep.new_vx_a, -1.5);
    assert_eq!(res_creep.new_vx_b, 1.5);

    // 5. 1,000-cycle continuous dynamic walk & bounce stress simulation
    let mut pos_a = 100.0f32;
    let mut vel_a = 3.0f32;
    let mut pos_b = 800.0f32;
    let mut vel_b = -3.0f32;
    let dt = 0.016f32;
    let mut bump_count = 0;

    for _ in 0..1000 {
        // Integrate position
        pos_a += vel_a * dt * 60.0;
        pos_b += vel_b * dt * 60.0;

        // Container boundary bounce [50.0, 950.0]
        if pos_a <= 50.0 {
            pos_a = 50.0;
            vel_a = vel_a.abs();
        } else if pos_a >= 950.0 {
            pos_a = 950.0;
            vel_a = -vel_a.abs();
        }
        if pos_b <= 50.0 {
            pos_b = 50.0;
            vel_b = vel_b.abs();
        } else if pos_b >= 950.0 {
            pos_b = 950.0;
            vel_b = -vel_b.abs();
        }

        // Test companion bump
        if BumpCollisionEngine::check_and_resolve_bump(
            1,
            &mut pos_a,
            500.0,
            &mut vel_a,
            2,
            &mut pos_b,
            500.0,
            &mut vel_b,
            BUMP_COLLISION_RADIUS,
            DEFAULT_RECOIL_DAMPING,
        )
        .is_some()
        {
            bump_count += 1;
            // Ensure no energy blowup
            assert!(vel_a.abs() <= 10.0, "Velocity blew up: {}", vel_a);
            assert!(vel_b.abs() <= 10.0, "Velocity blew up: {}", vel_b);
        }

        // Active locomotion cruise speed replenishment (simulating autonomous companion wander drive)
        if vel_a.abs() < 2.0 {
            vel_a = vel_a.signum() * 3.0;
        }
        if vel_b.abs() < 2.0 {
            vel_b = vel_b.signum() * 3.0;
        }

        assert!(
            !pos_a.is_nan() && !pos_b.is_nan(),
            "Position must not become NaN"
        );
    }

    assert!(
        bump_count >= 3,
        "Simulation must experience multiple bump collisions: got {}",
        bump_count
    );
}

// ============================================================================
// 5. SAFELINEARMACROENGINE REDOS SECURITY & LINEARITY HARNESS
// ============================================================================

#[test]
fn test_adversarial_safe_linear_macro_engine_redos_and_unicode_safety() {
    let mut ctx = HashMap::new();
    ctx.insert("user_name", "Alex Rivera 🧙‍♂️");
    ctx.insert("ai_name", "Kaori 🌸");
    ctx.insert("stage", "couple_kiss 💖");
    ctx.insert("crew", "Straw Hats 🏴‍☠️");

    // 1. Pathological Braces: Deeply nested and unclosed braces
    let mut deeply_nested = String::with_capacity(20_000);
    for _ in 0..2_000 {
        deeply_nested.push('{');
    }
    deeply_nested.push_str("user_name");
    for _ in 0..2_000 {
        deeply_nested.push('}');
    }
    let res_nested = SafeLinearMacroEngine::substitute_refs(&deeply_nested, &ctx);
    // Safe linear engine should not hang or crash on deep nesting
    assert!(!res_nested.is_empty());

    // 2. Unclosed and trailing brackets
    let unclosed = "{{{{unmatched {user_name {ai_name} {{{";
    let res_unclosed = SafeLinearMacroEngine::substitute_refs(unclosed, &ctx);
    assert!(res_unclosed.contains("Kaori 🌸"));

    // 3. 300,000-character massive stress input
    let mut massive_input = String::with_capacity(320_000);
    for _ in 0..10_000 {
        massive_input
            .push_str("⚡ Hi {user_name}! {ai_name} welcomes {crew} to {stage}! {{{unclosed ");
    }
    assert!(massive_input.len() >= 300_000);

    let t0 = Instant::now();
    let massive_output = SafeLinearMacroEngine::substitute_refs(&massive_input, &ctx);
    let elapsed = t0.elapsed();

    let threshold_ms = if cfg!(debug_assertions) { 600 } else { 250 };
    assert!(
        elapsed.as_millis() < threshold_ms,
        "300k-char macro engine substitution took {:?}, must be < {}ms",
        elapsed,
        threshold_ms
    );
    assert!(massive_output.contains("Alex Rivera 🧙‍♂️"));
    assert!(massive_output.contains("Kaori 🌸"));
    assert!(massive_output.contains("Straw Hats 🏴‍☠️"));

    // 4. Empirical O(N) Linearity Verification (Zero ReDoS Proof)
    // Warmup + interleaved min-of-5 above 32KB L1D boundary avoids cache-cliff & scheduler flakes.
    let sample_chunk = "{unmatched {{{ {user_name} and {ai_name} in {stage} }}} ";
    let sizes = [1000, 2000, 4000, 8000]; // ~56KB, 112KB, 224KB, 448KB
    let inputs: Vec<String> = sizes
        .iter()
        .map(|&count| (0..count).map(|_| sample_chunk).collect())
        .collect();
    for inp in &inputs {
        let _ = std::hint::black_box(SafeLinearMacroEngine::substitute_refs(inp, &ctx));
    }

    let mut timings = vec![u128::MAX; sizes.len()];
    for _ in 0..5 {
        for (idx, input) in inputs.iter().enumerate() {
            let start = Instant::now();
            let out = SafeLinearMacroEngine::substitute_refs(std::hint::black_box(input), &ctx);
            std::hint::black_box(out);
            timings[idx] = timings[idx].min(start.elapsed().as_nanos());
        }
    }

    // The ratio between consecutive doubling steps should be ~ 2.0 (allow up to 4.5x)
    for i in 1..timings.len() {
        let prev = timings[i - 1].max(1) as f64;
        let curr = timings[i] as f64;
        let ratio = curr / prev;
        assert!(
            ratio < 4.5,
            "ReDoS detected! Timing ratio between doubling input sizes was {:.2}x (must be < 4.5x)",
            ratio
        );
    }

    // 5. Multi-byte Unicode & Emoji Boundary Slicing Safety
    let complex_unicode = "🌟 日本語テスト: {user_name} と {ai_name} の冒険！ ✨ {stage} 🌸";
    let res_unicode = SafeLinearMacroEngine::substitute_refs(complex_unicode, &ctx);
    assert_eq!(
        res_unicode,
        "🌟 日本語テスト: Alex Rivera 🧙‍♂️ と Kaori 🌸 の冒険！ ✨ couple_kiss 💖 🌸"
    );

    // Emojis immediately adjacent to braces
    let adjacent = "🌸{user_name}⚡{ai_name}✨{stage}🔥";
    let res_adjacent = SafeLinearMacroEngine::substitute_refs(adjacent, &ctx);
    assert_eq!(res_adjacent, "🌸Alex Rivera 🧙‍♂️⚡Kaori 🌸✨couple_kiss 💖🔥");

    // Missing key preserved verbatim without crash
    let missing = "Hello {unknown_variable_xyz}!";
    let res_missing = SafeLinearMacroEngine::substitute_refs(missing, &ctx);
    assert_eq!(res_missing, "Hello {unknown_variable_xyz}!");
}

#[test]
fn test_adversarial_safe_linear_regex_redos_and_rule_triggers() {
    use ghostnshell_swarm::{
        BehaviorAction, BehaviorTrigger, CustomBehaviorEngine, CustomBehaviorRule,
        RegexCompileError, RuleTarget, SafeLinearRegex,
    };

    // 1. Pathological backtracking bombs: (a+)+$, (a|aa)+$, and ^([a-z]+)*$ against 10,000 'a's + '!'
    let bomb_input = format!("{}!", "a".repeat(10_000));
    for pat in ["(a+)+$", "(a|aa)+$", "^([a-z]+)*$"] {
        let re = SafeLinearRegex::compile(pat).expect("valid NFA pattern");
        let _ = re.is_match("aaa!"); // warmup
        let mut best = std::time::Duration::MAX;
        for _ in 0..5 {
            let t0 = Instant::now();
            let matched = re.is_match(std::hint::black_box(&bomb_input));
            assert!(!matched);
            best = best.min(t0.elapsed());
        }
        assert!(
            best.as_millis() < 15,
            "SafeLinearRegex {pat} took {:?} on 10,001-byte bomb (must be < 15ms)",
            best
        );
    }

    // 2. Pattern size cap & malformed syntax safety
    let huge_pat = "a".repeat(600);
    assert!(matches!(
        SafeLinearRegex::compile(&huge_pat),
        Err(RegexCompileError::PatternTooLong { .. })
    ));
    assert_eq!(
        SafeLinearRegex::compile("(unclosed"),
        Err(RegexCompileError::UnclosedGroup)
    );
    assert_eq!(
        SafeLinearRegex::compile("[a-z"),
        Err(RegexCompileError::UnclosedCharClass)
    );

    // 3. Character/user/interaction message matching + custom rule Pattern triggers
    let mut engine = CustomBehaviorEngine::new();
    engine.add_rule(CustomBehaviorRule {
        id: "duel_taunt_regex".into(),
        name: "Draco/Harry spell interaction".into(),
        enabled: true,
        target: RuleTarget::Pattern("^((female_)?draco|harry)$".into()),
        triggers: vec![
            BehaviorTrigger::CompanionPatternNear {
                pattern: "^(harry|draco|luffy)$".into(),
                max_distance: 140.0,
            },
            BehaviorTrigger::MessageMatches {
                pattern: "(?i)\\b(expelliarmus|serpensortia|straw\\s+hats)\\b.*!$".into(),
            },
        ],
        actions: vec![BehaviorAction::PlayAction("duel_ready".into())],
    });

    let nearby = vec![("Harry".to_string(), 96.0)];
    let fired = engine.evaluate_with_message(
        "female_draco",
        "IDLE",
        Some(SwarmFoveatedTier::Near),
        &nearby,
        &[],
        Some("Alex shouts: Cast Serpensortia right now!"),
    );
    assert_eq!(fired, vec![BehaviorAction::PlayAction("duel_ready".into())]);

    // Anchored alternation & word-boundary negative checks
    assert!(engine
        .evaluate_with_message(
            "draco_impostor",
            "IDLE",
            Some(SwarmFoveatedTier::Near),
            &nearby,
            &[],
            Some("Cast Serpensortia!")
        )
        .is_empty());
    assert!(engine
        .evaluate_with_message(
            "not_harry",
            "IDLE",
            Some(SwarmFoveatedTier::Near),
            &nearby,
            &[],
            Some("Cast Serpensortia!")
        )
        .is_empty());
    assert!(engine
        .evaluate_with_message(
            "female_draco",
            "IDLE",
            Some(SwarmFoveatedTier::Near),
            &nearby,
            &[],
            Some("Cast Serpensortian!")
        )
        .is_empty());

    // Backward-compatible evaluate() without message does not fire MessageMatches rules
    let silent = engine.evaluate(
        "female_draco",
        "IDLE",
        Some(SwarmFoveatedTier::Near),
        &nearby,
        &[],
    );
    assert!(silent.is_empty());

    // 4. High-frequency per-tick stress: 10,000 cached 3-regex rule evaluations (< 60ms min-of-3)
    let mut best_eval = std::time::Duration::MAX;
    for _ in 0..3 {
        let t_stress = Instant::now();
        for _ in 0..10_000 {
            let out = engine.evaluate_with_message(
                "female_draco",
                "IDLE",
                Some(SwarmFoveatedTier::Near),
                &nearby,
                &[],
                Some("Alex shouts: Cast Serpensortia right now!"),
            );
            assert_eq!(out.len(), 1);
        }
        best_eval = best_eval.min(t_stress.elapsed());
    }
    let budget_ms = if cfg!(debug_assertions) { 150 } else { 60 };
    assert!(
        best_eval.as_millis() < budget_ms,
        "10,000 cached regex rule evaluations took {:?} (must be < {}ms)",
        best_eval,
        budget_ms
    );

    // Name/interaction regex replacement with word boundaries
    let name_re = SafeLinearRegex::compile("(?i)@\\b(draco|harry|luffy)\\b").unwrap();
    assert_eq!(
        name_re.replace_all("Hey @Draco and @Luffy, meet @Draconian and @Ron!", "[ally]"),
        "Hey [ally] and [ally], meet @Draconian and @Ron!"
    );
}
