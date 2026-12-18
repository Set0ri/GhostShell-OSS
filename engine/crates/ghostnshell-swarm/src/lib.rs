pub mod collision;
pub mod custom_rules;
pub mod duels;
pub mod foraging;
pub mod foveated;
pub mod macro_engine;
pub mod names;
pub mod romance;
pub mod subsets;

pub use collision::{
    BumpCollisionEngine, BumpCollisionResult, BUMP_COLLISION_RADIUS, DEFAULT_RECOIL_DAMPING,
};
pub use custom_rules::{
    BehaviorAction, BehaviorTrigger, CustomBehaviorEngine, CustomBehaviorRule, RuleTarget,
};
pub use duels::{DuelPair, DuelResult, HarryDracoDuelEngine, RivalDuelEngine, WandDuelEngine};
pub use foraging::{CompetitiveForagingEngine, ScuffleOutcome, SwarmForagingCompanion};
pub use foveated::{FoveatedPerceptionSystem, SwarmFoveatedTier, SwarmNeighbor};
pub use macro_engine::{RegexCompileError, SafeLinearMacroEngine, SafeLinearRegex};
pub use names::{NameScopeKey, PersistentAiNamesService};
pub use romance::{
    CoupleProgressionEngine, CoupleProgressionState, CoupleStage, HarryDracoRomanceEngine,
    RivalryRomanceEngine,
};
pub use subsets::{
    CharacterSubsetEngine, FormationLayout, FormationSlot, GenericGroupBehavior,
    GenericGroupBehaviorResult, GenericGroupPlayEngine, OrbiGroupEngine,
    OrbiGroupInteractionResult, OrbiGroupStage, SquadAssemblyEngine, ORBI_TWINS, STRAW_HAT_CREW,
    VANGUARD_SQUAD,
};

#[cfg(test)]
mod tests {
    use super::*;
    use ghostnshell_spatial::grid::{SpatialEntity, SpatialHashGrid};
    use std::collections::HashMap;

    #[test]
    fn test_foveated_tiers_classification() {
        assert_eq!(
            SwarmFoveatedTier::classify_distance(15.0),
            Some(SwarmFoveatedTier::Contact)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(48.0),
            Some(SwarmFoveatedTier::Contact)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(48.1),
            Some(SwarmFoveatedTier::Near)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(160.0),
            Some(SwarmFoveatedTier::Near)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(240.0),
            Some(SwarmFoveatedTier::Social)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(320.0),
            Some(SwarmFoveatedTier::Social)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(400.0),
            Some(SwarmFoveatedTier::Peripheral)
        );
        assert_eq!(
            SwarmFoveatedTier::classify_distance(640.0),
            Some(SwarmFoveatedTier::Peripheral)
        );
        assert_eq!(SwarmFoveatedTier::classify_distance(641.0), None);

        for d in [
            0.0, 32.0, 40.0, 48.0, 48.01, 120.0, 140.0, 160.0, 160.01, 240.0, 280.0, 320.0, 320.01,
            640.0, 640.01,
        ] {
            let spatial = ghostnshell_spatial::grid::FoveatedTier::classify_distance(d)
                .map(SwarmFoveatedTier::from_spatial_tier);
            assert_eq!(
                SwarmFoveatedTier::classify_distance(d),
                spatial,
                "Mismatch at d={}",
                d
            );
        }
    }

    #[test]
    fn test_foveated_perception_system_with_spatial_grid() {
        let mut grid = SpatialHashGrid::new(160.0);
        // Harry at (100, 500), Draco at (125, 500) -> Contact range (25px <= 48px)
        grid.insert(SpatialEntity {
            id: 1,
            x: 100.0,
            y: 500.0,
            radius: 16.0,
            is_companion: true,
        });
        grid.insert(SpatialEntity {
            id: 2,
            x: 125.0,
            y: 500.0,
            radius: 16.0,
            is_companion: true,
        });
        grid.insert(SpatialEntity {
            id: 3,
            x: 350.0,
            y: 500.0,
            radius: 16.0,
            is_companion: true,
        }); // 250px -> Social

        let mut perception = FoveatedPerceptionSystem::new();
        let neighbors = perception.scan_neighbors(&grid, 1, 100.0, 500.0);

        assert_eq!(neighbors.len(), 2);
        assert_eq!(
            neighbors[0].companion_id, 2,
            "Nearest neighbor must be sorted first"
        );
        assert_eq!(neighbors[0].tier, SwarmFoveatedTier::Contact);
        assert!((neighbors[0].distance - 25.0).abs() < 0.01);

        assert_eq!(neighbors[1].companion_id, 3);
        assert_eq!(neighbors[1].tier, SwarmFoveatedTier::Social);
    }

    #[test]
    fn test_harry_and_draco_paired_duels_and_mutual_orientation() {
        let engine = HarryDracoDuelEngine::new();
        assert!(engine.is_duel_action("expelliarmus"));
        assert_eq!(
            engine.get_counter_action("expelliarmus"),
            Some("serpensortia")
        );
        assert_eq!(engine.get_counter_action("stupefy"), Some("protego"));

        // Harry at x=100, Draco at x=300
        let res = engine.trigger_duel("expelliarmus", 100.0, 300.0).unwrap();
        assert_eq!(res.actor_action, "expelliarmus");
        assert_eq!(res.partner_action, "serpensortia");
        assert!(!res.actor_facing_left); // Harry faces right toward Draco
        assert!(res.partner_facing_left); // Draco faces left toward Harry
        assert!(res.actor_dialogue.contains("Expelliarmus"));
        assert!(res.partner_dialogue.contains("Serpensortia"));
    }

    #[test]
    fn test_harry_and_draco_8_couple_stages_progression() {
        let mut harry_x: f32 = 100.0;
        let mut draco_x: f32 = 400.0;

        let mut stage_idx = -1;
        for i in 0..8 {
            let prev_dist = (harry_x - draco_x).abs();
            let (next_idx, name) =
                HarryDracoRomanceEngine::advance_stage(stage_idx, &mut harry_x, &mut draco_x);
            assert_eq!(next_idx, i);
            assert_eq!(name, CoupleStage::from_index(i).name());
            let curr_dist = (harry_x - draco_x).abs();
            assert!(curr_dist < prev_dist, "Must spatially converge");
            stage_idx = next_idx as i32;
        }

        // Clamped at 7
        let (clamped_idx, clamped_name) =
            HarryDracoRomanceEngine::advance_stage(stage_idx, &mut harry_x, &mut draco_x);
        assert_eq!(clamped_idx, 7);
        assert_eq!(clamped_name, "couple_kiss");
    }

    #[test]
    fn test_straw_hats_assembly_and_formations() {
        let full_crew = vec![
            "luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook",
            "jinbe",
        ];
        assert!(CharacterSubsetEngine::is_full_straw_hat_crew(&full_crew));

        let partial = vec!["luffy", "zoro", "nami"];
        assert!(!CharacterSubsetEngine::is_full_straw_hat_crew(&partial));

        let dialogue = CharacterSubsetEngine::get_luffy_pair_dialogue("zoro").unwrap();
        assert!(dialogue.0.contains("meat"));
        assert!(dialogue.1.contains("Captain"));

        let slots = CharacterSubsetEngine::compute_straw_hat_formation(
            960.0,
            1080.0,
            FormationLayout::ApexVee,
        );
        assert_eq!(slots.len(), 10);
        assert_eq!(slots[0].companion_id, "luffy");
    }

    #[test]
    fn test_orbi_twins_group_stages_and_pair_assembly() {
        assert!(OrbiGroupEngine::is_orbi_shell("orbi_pink_shimeji"));
        assert!(OrbiGroupEngine::is_orbi_shell("orbi_navy"));
        assert!(!OrbiGroupEngine::is_orbi_shell("ghostshell"));
        assert!(OrbiGroupEngine::is_orbi_pair_assembled([
            "orbi_pink_shimeji",
            "orbi_navy_shimeji"
        ]));
        assert!(!OrbiGroupEngine::is_orbi_pair_assembled(["orbi_pink"]));

        let mut idx = 0;
        let expected = [
            ("orbi_snow_day_play", "snow_day_custom", "snow_day_custom"),
            ("orbi_binary_orbit", "balloon", "balloon"),
            ("orbi_confetti_cheer", "cheer", "cheer"),
            ("orbi_raincloud_comfort", "cry", "hello"),
            ("orbi_sync_dash", "dash", "dash"),
            ("orbi_cozy_nap", "sleep", "sleep"),
        ];
        for (exp_id, exp_p, exp_n) in expected {
            let (next_idx, res) = OrbiGroupEngine::advance_stage(idx, false);
            assert_eq!(res.action_id, exp_id);
            assert_eq!(res.pink_action, exp_p);
            assert_eq!(res.navy_action, exp_n);
            idx = next_idx;
        }
        assert_eq!(idx, 0);
        let flipped = OrbiGroupEngine::stage_spec(OrbiGroupStage::RaincloudComfort, true);
        assert_eq!(flipped.pink_action, "hello");
        assert_eq!(flipped.navy_action, "cry");
    }

    #[test]
    fn test_mid_walk_bump_collision_spring_recoil() {
        let mut x_a = 100.0;
        let mut vx_a = 2.0;
        let mut x_b = 105.0;
        let mut vx_b = -2.0;

        let res = BumpCollisionEngine::check_and_resolve_bump(
            1,
            &mut x_a,
            500.0,
            &mut vx_a,
            2,
            &mut x_b,
            500.0,
            &mut vx_b,
            16.0,
            DEFAULT_RECOIL_DAMPING,
        );

        assert!(res.is_some());
        assert!((vx_a - (-1.2)).abs() < 0.01);
        assert!((vx_b - 1.2).abs() < 0.01);
        assert!(x_a < 100.0);
        assert!(x_b > 105.0);
    }

    #[test]
    fn test_competitive_foraging_and_scuffles() {
        let mut engine = CompetitiveForagingEngine::new();
        engine.spawn_item(10, 1, 500.0, 1000.0); // Meat

        let c1 = SwarmForagingCompanion::new("luffy", 490.0, 1000.0);
        let c2 = SwarmForagingCompanion::new("zoro", 510.0, 1000.0);

        let mut contenders = vec![c1, c2];
        let outcome = engine.resolve_contest(10, &mut contenders, 0).unwrap();

        assert_eq!(outcome.winner_id, "luffy");
        assert_eq!(outcome.loser_ids, vec!["zoro".to_string()]);
        assert_eq!(contenders[0].fights_won, 1);
        assert_eq!(contenders[1].fights_lost, 1);
        assert_eq!(contenders[0].items_collected["meat"], 1);
    }

    #[test]
    fn test_safe_linear_macro_substitution() {
        let template = "Hello {user_name}! I am {character_name}. Welcome to {stage}!";
        let mut ctx = HashMap::new();
        ctx.insert("user_name", "Alex");
        ctx.insert("character_name", "Harry");
        ctx.insert("stage", "couple_kiss");

        let result = SafeLinearMacroEngine::substitute_refs(template, &ctx);
        assert_eq!(result, "Hello Alex! I am Harry. Welcome to couple_kiss!");

        // Malformed test
        let malformed = "{{{{unmatched {user_name";
        let res2 = SafeLinearMacroEngine::substitute_refs(malformed, &ctx);
        assert!(res2.contains("unmatched"));
    }

    #[test]
    fn test_persisted_ai_names_service() {
        let service = PersistentAiNamesService::new();
        service.set_name("draco", "user_1", "Dray");
        service.set_name("draco", "user_2", "Malfoy");

        assert_eq!(service.get_name("draco", "user_1", "Draco"), "Dray");
        assert_eq!(service.get_name("draco", "user_2", "Draco"), "Malfoy");
        assert_eq!(service.get_name("draco", "user_3", "Draco"), "Draco");

        let json = service.export_json().unwrap();
        let service2 = PersistentAiNamesService::new();
        service2.import_json(&json).unwrap();
        assert_eq!(service2.get_name("draco", "user_1", "Draco"), "Dray");
    }

    #[test]
    fn test_custom_behavior_creator() {
        let mut engine = CustomBehaviorEngine::new();
        engine.add_rule(CustomBehaviorRule {
            id: "rule_1".to_string(),
            name: "Contact wave".to_string(),
            enabled: true,
            target: RuleTarget::Single("harry".to_string()),
            triggers: vec![BehaviorTrigger::DistanceTier(SwarmFoveatedTier::Contact)],
            actions: vec![BehaviorAction::Speak {
                text: "Hey there!".to_string(),
            }],
        });

        let actions = engine.evaluate("harry", "WALK", Some(SwarmFoveatedTier::Contact), &[], &[]);
        assert_eq!(actions.len(), 1);
        match &actions[0] {
            BehaviorAction::Speak { text } => assert_eq!(text, "Hey there!"),
            _ => panic!("Expected Speak action"),
        }

        // Draco should not match rule_1
        let actions_draco =
            engine.evaluate("draco", "WALK", Some(SwarmFoveatedTier::Contact), &[], &[]);
        assert!(actions_draco.is_empty());
    }

    #[test]
    fn test_generic_group_play_behaviors_stack_race_leapfrog() {
        assert_eq!(
            GenericGroupPlayEngine::from_id("group_stack"),
            Some(GenericGroupBehavior::StackTower)
        );
        assert_eq!(
            GenericGroupPlayEngine::from_id("sprint_race"),
            Some(GenericGroupBehavior::SprintRace)
        );
        assert_eq!(
            GenericGroupPlayEngine::from_id("leapfrog"),
            Some(GenericGroupBehavior::LeapFrog)
        );
        let (idx1, b0) = GenericGroupPlayEngine::cycle_next(0);
        let (idx2, b1) = GenericGroupPlayEngine::cycle_next(idx1);
        let (idx3, b2) = GenericGroupPlayEngine::cycle_next(idx2);
        assert_eq!(idx3, 0);
        assert_eq!(b0, GenericGroupBehavior::StackTower);
        assert_eq!(b1, GenericGroupBehavior::SprintRace);
        assert_eq!(b2, GenericGroupBehavior::LeapFrog);
        assert_eq!(GenericGroupPlayEngine::action_id(b2), "group_leapfrog");
    }
}
