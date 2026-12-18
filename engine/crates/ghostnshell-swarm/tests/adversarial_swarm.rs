use ghostnshell_spatial::grid::{SpatialEntity, SpatialHashGrid};
use ghostnshell_swarm::{
    CompetitiveForagingEngine, CoupleStage, HarryDracoRomanceEngine, PersistentAiNamesService,
    SafeLinearMacroEngine, SwarmForagingCompanion, SwarmFoveatedTier,
};
use std::collections::HashMap;
use std::sync::Arc;
use std::thread;
use std::time::Instant;

#[test]
fn test_adversarial_macro_engine_100k_chars_redos_immunity() {
    let mut ctx = HashMap::new();
    ctx.insert("user_name", "Alex");
    ctx.insert("ai_name", "Kaori");
    ctx.insert("stage", "couple_kiss");

    // Pathological string: lots of nested and unmatched brackets
    let mut pathological = String::with_capacity(120_000);
    for _ in 0..10_000 {
        pathological.push_str("{{{unmatched {user_name} {{nested {ai_name}} ");
    }

    let t0 = Instant::now();
    let result = SafeLinearMacroEngine::substitute_refs(&pathological, &ctx);
    let elapsed = t0.elapsed();

    let budget_ms = if cfg!(debug_assertions) { 400 } else { 80 };
    assert!(
        elapsed.as_millis() < budget_ms,
        "100k chars macro substitution took {:?}, must be < {}ms",
        elapsed,
        budget_ms
    );
    assert!(result.contains("Alex"));
    assert!(result.contains("Kaori"));
}

#[test]
fn test_adversarial_foveated_grid_dense_cluster() {
    let mut grid = SpatialHashGrid::new(160.0);
    // Cluster 64 entities closely at (500, 500)
    for i in 0..64 {
        grid.insert(SpatialEntity {
            id: i,
            x: 500.0 + (i as f32) * 0.5,
            y: 500.0,
            radius: 16.0,
            is_companion: true,
        });
    }

    let mut matches = Vec::new();
    let t0 = Instant::now();
    for _ in 0..1000 {
        grid.query_neighbors(
            0,
            500.0,
            500.0,
            SwarmFoveatedTier::PERIPHERAL_MAX,
            &mut matches,
        );
    }
    let elapsed = t0.elapsed();
    let avg_us = elapsed.as_nanos() as f64 / 1000.0 / 1000.0;

    assert!(
        avg_us < 10.0,
        "Average query latency {:.3}µs must be < 10µs",
        avg_us
    );
    assert!(!matches.is_empty());
}

#[test]
fn test_adversarial_persistent_names_concurrent_rw() {
    let service = Arc::new(PersistentAiNamesService::new());
    let mut handles = Vec::new();

    for t in 0..8 {
        let s = Arc::clone(&service);
        handles.push(thread::spawn(move || {
            for i in 0..500 {
                let ai_id = format!("ai_{}", (t + i) % 10);
                let user_id = format!("user_{}", t);
                let nickname = format!("Nick_{}_{}", t, i);
                s.set_name(&ai_id, &user_id, &nickname);
                let fetched = s.get_name(&ai_id, &user_id, "Default");
                assert!(!fetched.is_empty());
            }
        }));
    }

    for h in handles {
        h.join().unwrap();
    }

    let json = service.export_json().unwrap();
    assert!(!json.is_empty());
}

#[test]
fn test_adversarial_romance_progression_boundary_clamp() {
    let mut harry_x = 100.0f32;
    let mut draco_x = 400.0f32;

    // Start with negative index
    let (s0, name0) = HarryDracoRomanceEngine::advance_stage(-10, &mut harry_x, &mut draco_x);
    assert_eq!(s0, 0);
    assert_eq!(name0, CoupleStage::Stage0Bump.name());

    // Advance 50 times -> must clamp cleanly at 7 (couple_kiss)
    let mut current_idx = 0i32;
    for _ in 0..50 {
        let (next_idx, name) =
            HarryDracoRomanceEngine::advance_stage(current_idx, &mut harry_x, &mut draco_x);
        current_idx = next_idx as i32;
        if current_idx == 7 {
            assert_eq!(name, "couple_kiss");
        }
    }
    assert_eq!(current_idx, 7);
}

#[test]
fn test_adversarial_10_way_scuffle_stats_accuracy() {
    let mut engine = CompetitiveForagingEngine::new();
    engine.spawn_item(42, 0, 500.0, 1080.0); // Coin

    let mut contenders: Vec<SwarmForagingCompanion> = (0..10)
        .map(|i| SwarmForagingCompanion::new(format!("companion_{}", i), 500.0, 1080.0))
        .collect();

    let outcome = engine.resolve_contest(42, &mut contenders, 777).unwrap();
    assert_eq!(outcome.loser_ids.len(), 9);

    let total_won: u32 = contenders.iter().map(|c| c.fights_won).sum();
    let total_lost: u32 = contenders.iter().map(|c| c.fights_lost).sum();
    let total_coins: u32 = contenders.iter().map(|c| c.items_collected["coin"]).sum();

    assert_eq!(total_won, 1);
    assert_eq!(total_lost, 9);
    assert_eq!(total_coins, 1);
}
