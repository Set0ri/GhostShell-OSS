use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_ffi::engine::SharedGhostEngine;
use std::time::Instant;

#[test]
fn test_shared_ghost_engine_tick_budget_10_50_100_companions() {
    let mode = PerformanceMode::HighestPerformance; // 120 Hz, <= 0.35ms budget
    #[cfg(debug_assertions)]
    let budget_ms = mode.max_tick_budget_ms() * 8.0; // 8.0x headroom for unoptimized debug builds under parallel CI load (<= 2.800 ms)
    #[cfg(not(debug_assertions))]
    let budget_ms = mode.max_tick_budget_ms();
    let budget_us = budget_ms * 1000.0;
    let dt = mode.fixed_dt(); // 1/120 s
    let num_warmup_frames = 200;
    let num_measurement_frames = 2_000;

    for companion_count in [10, 50, 100] {
        let mut engine = SharedGhostEngine::new(1920, 1080);
        engine.set_performance_mode(mode);

        // Spawn companions across the screen
        for i in 0..companion_count {
            let x = ((i * 18) % 1800 + 50) as f32;
            let y = ((i * 11) % 900 + 100) as f32;
            engine.spawn_companion(i as u32, x, y);
        }

        // Spawn some collectible items
        for item_id in 0..5 {
            engine.spawn_item(
                item_id as u32,
                (item_id % 3) as u8,
                300.0 + (item_id * 150) as f32,
                1080.0,
            );
        }

        // Warmup
        for _ in 0..num_warmup_frames {
            engine.tick(dt);
        }

        // Benchmark
        let mut durations_ns = Vec::with_capacity(num_measurement_frames);
        for _ in 0..num_measurement_frames {
            let start = Instant::now();
            engine.tick(dt);
            let elapsed = start.elapsed();
            durations_ns.push(elapsed.as_nanos());
        }

        durations_ns.sort_unstable();
        let total_ns: u128 = durations_ns.iter().sum();
        let mean_us = (total_ns as f64) / (num_measurement_frames as f64) / 1000.0;
        let min_us = (durations_ns[0] as f64) / 1000.0;
        let max_us = (*durations_ns.last().unwrap() as f64) / 1000.0;
        let p50_us = (durations_ns[num_measurement_frames / 2] as f64) / 1000.0;
        let p95_us = (durations_ns[(num_measurement_frames * 95) / 100] as f64) / 1000.0;
        let p99_us = (durations_ns[(num_measurement_frames * 99) / 100] as f64) / 1000.0;

        let mean_ms = mean_us / 1000.0;
        let max_ms = max_us / 1000.0;
        let budget_headroom_pct = ((budget_ms as f64 - mean_ms) / budget_ms as f64) * 100.0;

        println!("==================================================");
        println!(
            "FULL ENGINE TICK BENCHMARK: {} COMPANIONS + 5 ITEMS",
            companion_count
        );
        println!(
            "Target budget: <= {:.3} ms ({:.1} µs)",
            budget_ms, budget_us
        );
        println!("Mean tick time: {:.4} ms ({:.2} µs)", mean_ms, mean_us);
        println!("Min tick time: {:.2} µs", min_us);
        println!("P50 tick time: {:.2} µs", p50_us);
        println!("P95 tick time: {:.2} µs", p95_us);
        println!("P99 tick time: {:.2} µs", p99_us);
        println!("Max tick time: {:.4} ms ({:.2} µs)", max_ms, max_us);
        println!("Budget headroom: {:.2}%", budget_headroom_pct);
        println!("==================================================");

        assert!(
            mean_ms <= budget_ms as f64,
            "SharedGhostEngine::tick exceeded tick budget for {} companions! Mean {:.4}ms > {:.3}ms",
            companion_count, mean_ms, budget_ms
        );
    }
}
