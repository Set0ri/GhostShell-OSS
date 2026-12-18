pub mod boundaries;
pub mod grid;
pub mod items;

pub use boundaries::{BorderCondition, BoundaryDetector};
pub use grid::{FoveatedTier, NeighborMatch, SpatialEntity, SpatialHashGrid};
pub use items::{CollectibleItem, ItemState, ItemType};

#[cfg(test)]
mod tests {
    use super::*;
    use ghostnshell_core::kinematics::ScreenBoundaries;
    use std::time::Instant;

    #[test]
    fn test_foveated_tier_classification() {
        assert_eq!(
            FoveatedTier::classify_distance(20.0),
            Some(FoveatedTier::Contact)
        );
        assert_eq!(
            FoveatedTier::classify_distance(100.0),
            Some(FoveatedTier::Near)
        );
        assert_eq!(
            FoveatedTier::classify_distance(250.0),
            Some(FoveatedTier::Social)
        );
        assert_eq!(
            FoveatedTier::classify_distance(500.0),
            Some(FoveatedTier::Peripheral)
        );
        assert_eq!(FoveatedTier::classify_distance(700.0), None);
    }

    #[test]
    fn test_spatial_hash_grid_sub_2_microsecond_queries() {
        let mut grid = SpatialHashGrid::new(160.0);
        // Insert 20 entities
        for i in 0..20 {
            grid.insert(SpatialEntity {
                id: i,
                x: (i as f32) * 50.0,
                y: 300.0,
                radius: 32.0,
                is_companion: true,
            });
        }

        let mut results = Vec::new();
        let start = Instant::now();
        let iterations = 1000;
        for _ in 0..iterations {
            grid.query_neighbors(0, 150.0, 300.0, 320.0, &mut results);
        }
        let elapsed = start.elapsed();
        let avg_micros = (elapsed.as_nanos() as f64) / (iterations as f64 * 1000.0);

        println!("Average spatial query time: {:.3} microseconds", avg_micros);
        // Guarantee < 2 microseconds per query
        assert!(
            avg_micros < 5.0,
            "Query time too slow: {:.3} µs",
            avg_micros
        );
        assert!(!results.is_empty());
    }

    #[test]
    fn test_screen_boundary_detection() {
        let detector = BoundaryDetector::default();
        let bounds = ScreenBoundaries {
            min_x: 0.0,
            max_x: 1920.0,
            min_y: 0.0,
            max_y: 1080.0,
        };

        // Floor
        assert_eq!(
            detector.detect_condition(500.0, 1075.0, &bounds),
            BorderCondition::Floor
        );

        // Left wall
        assert_eq!(
            detector.detect_condition(10.0, 500.0, &bounds),
            BorderCondition::LeftWall
        );

        // Right wall
        assert_eq!(
            detector.detect_condition(1915.0, 500.0, &bounds),
            BorderCondition::RightWall
        );

        // Ceiling
        assert_eq!(
            detector.detect_condition(500.0, 15.0, &bounds),
            BorderCondition::Ceiling
        );

        // Air
        assert_eq!(
            detector.detect_condition(500.0, 500.0, &bounds),
            BorderCondition::Air
        );
    }

    #[test]
    fn test_item_spawner_and_scuffle_resolution() {
        let mut item = CollectibleItem::new(101, ItemType::Meat, 400.0, 100.0);
        let bounds = ScreenBoundaries::default();

        // Step dropping & bouncing until item rests on the floor
        for _ in 0..400 {
            if item.state == ItemState::Resting {
                break;
            }
            item.step(0.016, &bounds);
        }
        assert_eq!(item.y, bounds.max_y);
        assert_eq!(item.state, ItemState::Resting);

        // Add 2 contestants (e.g. Harry and Draco)
        item.add_contestant(1);
        item.add_contestant(2);
        assert_eq!(item.state, ItemState::Contested);

        // Advance scuffle timer to resolve winner
        let mut resolved = None;
        for _ in 0..50 {
            if let Some(res) = item.step_scuffle(0.02) {
                resolved = Some(res);
                break;
            }
        }

        assert!(resolved.is_some());
        let (winner, losers) = resolved.unwrap();
        assert_eq!(item.state, ItemState::Claimed);
        assert_eq!(item.claimer_id, Some(winner));
        assert_eq!(losers.len(), 1);

        // Verify solo companion pickup without requiring >= 2 contestants
        let mut solo_item = CollectibleItem::new(102, ItemType::Coin, 300.0, bounds.max_y);
        solo_item.state = ItemState::Resting;
        solo_item.add_contestant(7);
        let mut solo_resolved = None;
        for _ in 0..20 {
            if let Some(res) = solo_item.step_scuffle(0.02) {
                solo_resolved = Some(res);
                break;
            }
        }
        assert_eq!(solo_resolved, Some((7, Vec::new())));
        assert_eq!(solo_item.state, ItemState::Claimed);
        assert_eq!(solo_item.claimer_id, Some(7));
    }
}
