#![allow(clippy::doc_lazy_continuation)]

use ghostnshell_spatial::{SpatialEntity, SpatialHashGrid};
use std::collections::HashSet;
use std::time::Instant;

/// 1. SpatialHashGrid Deduplication
/// Run queries across colliding buckets and verify 0% duplicate entity IDs returned.
#[test]
fn test_empirical_deduplication_colliding_buckets() {
    let mut grid = SpatialHashGrid::new(160.0);

    // Populate grid with entities designed to hit hash collisions
    // BUCKET_COUNT is 256. Cell hash is: (cx * 73856093 ^ cy * 19349663) % 256
    // We insert 1,000 entities across a 2D grid covering multiple cells
    for i in 0..1000 {
        let cx = (i % 50) as f32;
        let cy = (i / 50) as f32;
        grid.insert(SpatialEntity {
            id: i as u32,
            x: cx * 160.0 + 80.0,
            y: cy * 160.0 + 80.0,
            radius: 32.0,
            is_companion: true,
        });
    }

    let mut results = Vec::new();

    // Perform queries at 50 different points with varying radii
    let query_points = [
        (400.0, 400.0),
        (800.0, 800.0),
        (1600.0, 1600.0),
        (2400.0, 1200.0),
        (3200.0, 2000.0),
    ];

    let query_radii = [48.0, 160.0, 320.0, 640.0];

    let mut total_queries = 0;
    let mut total_matches = 0;
    let mut total_duplicates = 0;

    for &(qx, qy) in &query_points {
        for &r in &query_radii {
            grid.query_neighbors(999999, qx, qy, r, &mut results);
            total_queries += 1;
            total_matches += results.len();

            let mut seen_ids = HashSet::new();
            for m in &results {
                if !seen_ids.insert(m.entity_id) {
                    total_duplicates += 1;
                }
            }
        }
    }

    println!(
        "[EMPIRICAL DEDUPLICATION] Total queries: {}, Total matches: {}, Duplicate entities: {}",
        total_queries, total_matches, total_duplicates
    );

    assert_eq!(
        total_duplicates, 0,
        "Expected exactly 0 duplicate entities returned across colliding buckets, got {}",
        total_duplicates
    );
}

/// 2. Latency Benchmark
/// Measure Contact (48px), Near (160px), Social (320px), and Peripheral (640px) query latencies.
/// Peripheral must be < 2.0µs.
#[test]
fn test_empirical_latency_benchmark_4_tiers() {
    let mut grid = SpatialHashGrid::new(160.0);

    // Standard workload: 100 companions (max swarm capacity) on a 1920x1080 display
    for i in 0..100 {
        let x = ((i * 79) % 1920) as f32;
        let y = ((i * 47) % 1080) as f32;
        grid.insert(SpatialEntity {
            id: i as u32,
            x,
            y,
            radius: 32.0,
            is_companion: true,
        });
    }

    let tiers = [
        ("Contact", 48.0f32),
        ("Near", 160.0f32),
        ("Social", 320.0f32),
        ("Peripheral", 640.0f32),
    ];

    let query_points = [
        (960.0, 540.0),
        (200.0, 200.0),
        (1700.0, 900.0),
        (500.0, 800.0),
    ];

    let iterations = 20_000;
    let mut results = Vec::with_capacity(128);

    println!("\n=== EMPIRICAL LATENCY BENCHMARK: 100 COMPANIONS (1920x1080) ===");
    for (name, radius) in tiers {
        // Warmup
        for iter in 0..1000 {
            let (qx, qy) = query_points[iter % query_points.len()];
            grid.query_neighbors(999999, qx, qy, radius, &mut results);
        }

        let start = Instant::now();
        for iter in 0..iterations {
            let (qx, qy) = query_points[iter % query_points.len()];
            grid.query_neighbors(999999, qx, qy, radius, &mut results);
        }
        let elapsed = start.elapsed();
        let avg_us = (elapsed.as_nanos() as f64) / (iterations as f64 * 1000.0);

        println!(
            "Tier {:10} (r = {:5.1}px): avg latency = {:.4} µs ({} iterations)",
            name, radius, avg_us, iterations
        );

        if name == "Peripheral" {
            let threshold = if cfg!(debug_assertions) { 8.0 } else { 2.0 };
            println!(
                "Peripheral latency check: {:.4} µs vs required < {:.1} µs (debug={})",
                avg_us,
                threshold,
                cfg!(debug_assertions)
            );
            assert!(
                avg_us < threshold,
                "Peripheral latency {:.4} µs exceeds required {:.1} µs threshold!",
                avg_us,
                threshold
            );
        }
    }

    // Also benchmark with 1,000 entities across a 4K viewport (3840x2160)
    let mut grid_4k = SpatialHashGrid::new(160.0);
    for i in 0..1000 {
        let x = ((i * 37) % 3840) as f32;
        let y = ((i * 59) % 2160) as f32;
        grid_4k.insert(SpatialEntity {
            id: i as u32,
            x,
            y,
            radius: 32.0,
            is_companion: true,
        });
    }

    println!("\n=== EMPIRICAL LATENCY BENCHMARK: 1,000 ENTITIES (3840x2160 4K) ===");
    for (name, radius) in tiers {
        // Warmup
        for iter in 0..1000 {
            let (qx, qy) = query_points[iter % query_points.len()];
            grid_4k.query_neighbors(999999, qx, qy, radius, &mut results);
        }

        let start = Instant::now();
        for iter in 0..iterations {
            let (qx, qy) = query_points[iter % query_points.len()];
            grid_4k.query_neighbors(999999, qx, qy, radius, &mut results);
        }
        let elapsed = start.elapsed();
        let avg_us = (elapsed.as_nanos() as f64) / (iterations as f64 * 1000.0);

        println!(
            "4K Tier {:10} (r = {:5.1}px): avg latency = {:.4} µs",
            name, radius, avg_us
        );
    }
}

/// 3. Dense Cluster Capacity
/// Test entity insertion with up to 64 items per bucket to verify no dropped entities.
#[test]
fn test_empirical_dense_cluster_capacity_up_to_64() {
    // Test capacity at multiple bucket loads: 1, 16, 32, 48, 64
    for count in [1, 16, 32, 48, 64] {
        let mut grid = SpatialHashGrid::new(160.0);

        // Insert exactly `count` items at the EXACT same coordinate (all in same bucket)
        for i in 0..count {
            grid.insert(SpatialEntity {
                id: (i + 100) as u32,
                x: 500.0,
                y: 500.0,
                radius: 32.0,
                is_companion: true,
            });
        }

        let mut results = Vec::new();
        // Query with an origin ID not in the set, with radius 100px
        grid.query_neighbors(999999, 500.0, 500.0, 100.0, &mut results);

        println!(
            "[DENSE CLUSTER CAPACITY] Inserted {} items into single bucket -> Query returned {} items",
            count,
            results.len()
        );

        assert_eq!(
            results.len(),
            count,
            "Dense cluster of {} items in single bucket dropped entities! Got {} items",
            count,
            results.len()
        );

        // Verify all IDs match
        let returned_ids: HashSet<u32> = results.iter().map(|m| m.entity_id).collect();
        for i in 0..count {
            assert!(
                returned_ids.contains(&((i + 100) as u32)),
                "Missing entity ID {}",
                i + 100
            );
        }
    }
}
