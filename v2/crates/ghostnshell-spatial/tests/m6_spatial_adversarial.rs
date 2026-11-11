use ghostnshell_spatial::{FoveatedTier, SpatialEntity, SpatialHashGrid};
use std::collections::HashSet;

/// 1. Boundary Precision Stress: Exact 160px Grid Cell Edges
#[test]
fn test_adversarial_spatial_cell_boundary_micro_offsets() {
    let mut grid = SpatialHashGrid::new(160.0);

    // Place entities right on and around cell boundaries (x = 160.0, y = 160.0)
    let boundary_coords = [
        (159.9999, 159.9999, 1),   // Cell (0, 0)
        (160.0000, 160.0000, 2),   // Cell (1, 1)
        (160.0001, 159.9999, 3),   // Cell (1, 0)
        (159.9999, 160.0001, 4),   // Cell (0, 1)
        (0.0000, 0.0000, 5),       // Origin (0, 0)
        (-0.0001, -0.0001, 6),     // Cell (-1, -1)
        (-160.0000, -160.0000, 7), // Cell (-1, -1)
        (-160.0001, -160.0001, 8), // Cell (-2, -2)
    ];

    for &(x, y, id) in &boundary_coords {
        grid.insert(SpatialEntity {
            id,
            x,
            y,
            radius: 32.0,
            is_companion: true,
        });
    }

    let mut results = Vec::new();

    // Query centered at (160.0, 160.0) with radius 10px (Contact tier)
    // Should find entities 1, 2, 3, 4
    grid.query_neighbors(999, 160.0, 160.0, 10.0, &mut results);
    assert_eq!(
        results.len(),
        4,
        "Query at (160, 160) should detect all 4 boundary-adjacent entities"
    );
    let found_ids: HashSet<u32> = results.iter().map(|m| m.entity_id).collect();
    assert!(found_ids.contains(&1));
    assert!(found_ids.contains(&2));
    assert!(found_ids.contains(&3));
    assert!(found_ids.contains(&4));

    // Query centered at (0.0, 0.0) with radius 5px
    // Should find entities 5 and 6
    grid.query_neighbors(999, 0.0, 0.0, 5.0, &mut results);
    assert_eq!(
        results.len(),
        2,
        "Query at origin should detect boundary entities 5 and 6"
    );

    // Query at negative boundary (-160.0, -160.0) with radius 5px
    // Should find entities 7 and 8
    grid.query_neighbors(999, -160.0, -160.0, 5.0, &mut results);
    assert_eq!(
        results.len(),
        2,
        "Query at negative boundary should detect entities 7 and 8"
    );
}

/// 2. Massive Companion Clustering: >1,000 Entities Clustered Across Adjacent Cells
#[test]
fn test_adversarial_spatial_massive_clustering_boundary_crossings() {
    let mut grid = SpatialHashGrid::new(160.0);

    // Place 1,200 companions in 4 tightly adjacent clusters around junction (320.0, 320.0):
    // 300 in (319.0, 319.0), 300 in (321.0, 319.0), 300 in (319.0, 321.0), 300 in (321.0, 321.0)
    for i in 0..1200 {
        let (cx, cy) = match i % 4 {
            0 => (319.0, 319.0),
            1 => (321.0, 319.0),
            2 => (319.0, 321.0),
            _ => (321.0, 321.0),
        };
        grid.insert(SpatialEntity {
            id: (i + 1) as u32,
            x: cx,
            y: cy,
            radius: 32.0,
            is_companion: true,
        });
    }

    let mut results = Vec::new();
    // Query with origin ID 999999 at junction (320.0, 320.0) with radius 10.0 (Contact tier)
    grid.query_neighbors(999999, 320.0, 320.0, 10.0, &mut results);

    // Each of the 4 buckets holds up to MAX_PER_BUCKET = 64 entities
    // 4 buckets * 64 = 256 entities returned
    println!(
        "Massive clustering query returned {} entities (expected 256)",
        results.len()
    );
    assert_eq!(
        results.len(),
        256,
        "Should return exactly 64 entities from each of the 4 intersecting buckets"
    );

    // All entities must be within 10px and classified as Contact tier
    for m in &results {
        assert!(m.distance <= 10.0);
        assert_eq!(m.tier, FoveatedTier::Contact);
    }

    // Verify deduplication: 0 duplicate IDs
    let mut seen = HashSet::new();
    for m in &results {
        assert!(
            seen.insert(m.entity_id),
            "Duplicate entity ID {} found!",
            m.entity_id
        );
    }
}

/// 3. Clear and Reuse Stability Over 1,000 Consecutive Frames
#[test]
fn test_adversarial_spatial_grid_lifecycle_1000_frames() {
    let mut grid = SpatialHashGrid::new(160.0);
    let mut results = Vec::with_capacity(64);

    for frame in 0..1000 {
        grid.clear();

        // Insert 50 moving companions
        for i in 0..50 {
            let x = ((frame * 3 + i * 47) % 1920) as f32;
            let y = ((frame * 2 + i * 31) % 1080) as f32;
            grid.insert(SpatialEntity {
                id: i as u32,
                x,
                y,
                radius: 32.0,
                is_companion: true,
            });
        }

        // Query center
        grid.query_neighbors(0, 960.0, 540.0, 320.0, &mut results);
        for m in &results {
            assert!(m.distance <= 320.0);
        }
    }
}
