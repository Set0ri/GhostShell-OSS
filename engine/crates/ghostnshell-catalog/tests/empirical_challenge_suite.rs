use ghostnshell_catalog::*;
use std::collections::HashSet;
use std::time::Instant;

#[test]
fn test_challenge_1_catalog_integrity() {
    let registry = ShellRegistry::new();

    // 1. All 48 canonical shells
    assert_eq!(
        registry.len(),
        48,
        "Expected 48 canonical shells in catalog, got {}",
        registry.len()
    );

    let all_shells = registry.get_all();
    assert_eq!(all_shells.len(), 48);

    let mut seen_ids = HashSet::new();
    let mut seen_names = HashSet::new();

    for shell in all_shells {
        // Unique ID and non-empty
        assert!(!shell.id.trim().is_empty(), "Shell ID cannot be empty");
        assert!(
            seen_ids.insert(shell.id.clone()),
            "Duplicate shell ID detected: {}",
            shell.id
        );

        // Non-empty name
        assert!(
            !shell.name.trim().is_empty(),
            "Shell '{}' has empty name",
            shell.id
        );
        assert!(
            seen_names.insert(shell.name.clone()),
            "Duplicate shell name detected: {}",
            shell.name
        );

        // Valid release date (YYYY-MM-DD format & valid ranges)
        assert_eq!(
            shell.date.len(),
            10,
            "Shell '{}' date '{}' must be YYYY-MM-DD",
            shell.id,
            shell.date
        );
        let date_parts: Vec<&str> = shell.date.split('-').collect();
        assert_eq!(
            date_parts.len(),
            3,
            "Shell '{}' date '{}' invalid format",
            shell.id,
            shell.date
        );
        let year: u32 = date_parts[0].parse().expect("Invalid year");
        let month: u32 = date_parts[1].parse().expect("Invalid month");
        let day: u32 = date_parts[2].parse().expect("Invalid day");
        assert!(
            (2024..=2027).contains(&year),
            "Shell '{}' year {} out of realistic bounds",
            shell.id,
            year
        );
        assert!(
            (1..=12).contains(&month),
            "Shell '{}' month {} out of bounds",
            shell.id,
            month
        );
        assert!(
            (1..=31).contains(&day),
            "Shell '{}' day {} out of bounds",
            shell.id,
            day
        );

        // New starters begin with zero downloads. Preserve the existing range for older rows.
        assert!(
            if matches!(shell.id.as_str(), "mother" | "kaajal") {
                shell.download_count == 0
            } else {
                (5100..=500000).contains(&shell.download_count)
            },
            "Shell '{}' download count {} does not match the launch catalog",
            shell.id,
            shell.download_count
        );

        // Valid 6-char hex theme colors (#RRGGBB)
        assert!(
            !shell.theme.name.trim().is_empty(),
            "Shell '{}' theme name is empty",
            shell.id
        );
        for (label, color) in [
            ("bg_color", &shell.theme.bg_color),
            ("accent_color", &shell.theme.accent_color),
            ("text_color", &shell.theme.text_color),
        ] {
            assert_eq!(
                color.len(),
                7,
                "Shell '{}' theme {} '{}' must be 7 chars including '#'",
                shell.id,
                label,
                color
            );
            assert!(
                color.starts_with('#'),
                "Shell '{}' theme {} '{}' must start with '#'",
                shell.id,
                label,
                color
            );
            assert!(
                color[1..].chars().all(|c| c.is_ascii_hexdigit()),
                "Shell '{}' theme {} '{}' contains invalid hex characters",
                shell.id,
                label,
                color
            );
        }

        // Canonical quote
        assert!(
            !shell.quote.trim().is_empty(),
            "Shell '{}' has empty canonical quote",
            shell.id
        );

        // Personality prompt / system prompt
        assert!(
            !shell.personality_prompt.trim().is_empty(),
            "Shell '{}' has empty personality prompt",
            shell.id
        );
        assert!(
            !shell.bio.trim().is_empty(),
            "Shell '{}' has empty bio",
            shell.id
        );

        // Actions verification
        assert!(
            shell.actions.len() >= 4,
            "Shell '{}' must have at least 4 baseline actions",
            shell.id
        );
        assert!(
            shell.actions.contains_key("walk"),
            "Shell '{}' missing walk action",
            shell.id
        );
        assert!(
            shell.actions.contains_key("idle"),
            "Shell '{}' missing idle action",
            shell.id
        );
        assert!(
            shell.actions.contains_key("drag"),
            "Shell '{}' missing drag action",
            shell.id
        );
        assert!(
            shell.actions.contains_key("fall"),
            "Shell '{}' missing fall action",
            shell.id
        );
    }
}

#[test]
fn test_challenge_2_search_and_sort_stress_10000_queries() {
    let registry = ShellRegistry::new();

    // 10,000 query stress test
    let query_pool = [
        "cyber",
        "starlight",
        "adventures",
        "rubber",
        "mentor",
        "witch",
        "zaun",
        "piltover",
        "android",
        "cosmic",
        "boba",
        "popcorn",
        "24fps",
        "violet",
        "2025",
        "2026",
        "gold",
        "navy",
        "pink",
        "zero",
        "kaori",
        "orchestra",
        "ocean",
        "cyborg",
        "robot",
        "non_existent_companion_query_xyz",
        "",
        "   ",
        "a",
        "e",
        "i",
        "o",
        "u",
    ];

    let query_count = 10_000;
    let start = Instant::now();

    for i in 0..query_count {
        let q = query_pool[i % query_pool.len()];
        let results = registry.search(q);
        if q == "cyber" {
            assert!(results.iter().any(|s| s.id == "cyber_ta"));
        } else if q == "non_existent_companion_query_xyz" {
            assert!(results.is_empty());
        } else if q.trim().is_empty() {
            assert_eq!(results.len(), 48);
        }
    }

    let elapsed = start.elapsed();
    let avg_latency_micros = elapsed.as_micros() as f64 / query_count as f64;
    let avg_latency_ms = avg_latency_micros / 1000.0;

    println!(
        "Executed {} search queries in {:?}. Avg latency: {:.4} ms ({:.2} µs)",
        query_count, elapsed, avg_latency_ms, avg_latency_micros
    );

    let threshold_ms = if cfg!(debug_assertions) { 2.5 } else { 0.5 };
    assert!(
        avg_latency_ms < threshold_ms,
        "Average search latency {:.4} ms exceeds budget of {:.1} ms",
        avg_latency_ms,
        threshold_ms
    );

    // Test Multi-Field Sorting Stability & Ordering
    // 1. Sort by Date Ascending & Descending
    let by_date_asc = registry.sort_by(SortField::Date, SortOrder::Ascending);
    assert_eq!(by_date_asc.len(), 48);
    for i in 0..by_date_asc.len() - 1 {
        assert!(
            by_date_asc[i].date <= by_date_asc[i + 1].date,
            "Date Ascending violation: {} > {}",
            by_date_asc[i].date,
            by_date_asc[i + 1].date
        );
    }

    let by_date_desc = registry.sort_by(SortField::Date, SortOrder::Descending);
    assert_eq!(by_date_desc.len(), 48);
    for i in 0..by_date_desc.len() - 1 {
        assert!(
            by_date_desc[i].date >= by_date_desc[i + 1].date,
            "Date Descending violation: {} < {}",
            by_date_desc[i].date,
            by_date_desc[i + 1].date
        );
    }
    assert_eq!(
        by_date_asc.first().unwrap().id,
        by_date_desc.last().unwrap().id
    );

    // 2. Sort by DownloadCount Ascending & Descending
    let by_dl_asc = registry.sort_by(SortField::DownloadCount, SortOrder::Ascending);
    assert_eq!(by_dl_asc.len(), 48);
    for i in 0..by_dl_asc.len() - 1 {
        assert!(
            by_dl_asc[i].download_count <= by_dl_asc[i + 1].download_count,
            "Downloads Ascending violation: {} > {}",
            by_dl_asc[i].download_count,
            by_dl_asc[i + 1].download_count
        );
    }
    assert_eq!(by_dl_asc.first().unwrap().download_count, 0);
    assert_eq!(by_dl_asc[2].download_count, 39200); // viper
    assert_eq!(by_dl_asc.last().unwrap().download_count, 500000); // ghostshell

    let by_dl_desc = registry.sort_by(SortField::DownloadCount, SortOrder::Descending);
    assert_eq!(by_dl_desc.len(), 48);
    for i in 0..by_dl_desc.len() - 1 {
        assert!(
            by_dl_desc[i].download_count >= by_dl_desc[i + 1].download_count,
            "Downloads Descending violation: {} < {}",
            by_dl_desc[i].download_count,
            by_dl_desc[i + 1].download_count
        );
    }
    assert_eq!(by_dl_desc.first().unwrap().download_count, 500000);
    assert_eq!(by_dl_desc.last().unwrap().download_count, 0);

    // 3. Sort by Theme Ascending & Descending
    let by_theme_asc = registry.sort_by(SortField::Theme, SortOrder::Ascending);
    assert_eq!(by_theme_asc.len(), 48);
    for i in 0..by_theme_asc.len() - 1 {
        assert!(
            by_theme_asc[i].theme.name.to_lowercase()
                <= by_theme_asc[i + 1].theme.name.to_lowercase(),
            "Theme Ascending violation: {} > {}",
            by_theme_asc[i].theme.name,
            by_theme_asc[i + 1].theme.name
        );
    }

    let by_theme_desc = registry.sort_by(SortField::Theme, SortOrder::Descending);
    assert_eq!(by_theme_desc.len(), 48);
    for i in 0..by_theme_desc.len() - 1 {
        assert!(
            by_theme_desc[i].theme.name.to_lowercase()
                >= by_theme_desc[i + 1].theme.name.to_lowercase(),
            "Theme Descending violation: {} < {}",
            by_theme_desc[i].theme.name,
            by_theme_desc[i + 1].theme.name
        );
    }

    // 4. Sort by Name Ascending & Descending
    let by_name_asc = registry.sort_by(SortField::Name, SortOrder::Ascending);
    assert_eq!(by_name_asc.len(), 48);
    for i in 0..by_name_asc.len() - 1 {
        assert!(
            by_name_asc[i].name.to_lowercase() <= by_name_asc[i + 1].name.to_lowercase(),
            "Name Ascending violation: {} > {}",
            by_name_asc[i].name,
            by_name_asc[i + 1].name
        );
    }

    let by_name_desc = registry.sort_by(SortField::Name, SortOrder::Descending);
    assert_eq!(by_name_desc.len(), 48);
    for i in 0..by_name_desc.len() - 1 {
        assert!(
            by_name_desc[i].name.to_lowercase() >= by_name_desc[i + 1].name.to_lowercase(),
            "Name Descending violation: {} < {}",
            by_name_desc[i].name,
            by_name_desc[i + 1].name
        );
    }
}

#[test]
fn test_challenge_3_composable_store_and_error_handling() {
    let store = ComposableStore::new();
    let mut registry = ShellRegistry::new();

    // 1. Verify standard recipes exist in store
    assert!(
        store.generic_actions.contains_key("eat_popcorn"),
        "Store missing 'eat_popcorn'"
    );
    assert!(
        store.generic_actions.contains_key("wand_duel"),
        "Store missing 'wand_duel'"
    );
    assert!(
        store.generic_actions.contains_key("foraging_scuffle"),
        "Store missing 'foraging_scuffle'"
    );

    // Inspect recipe metadata specifications
    let popcorn = &store.generic_actions["eat_popcorn"];
    assert_eq!(popcorn.action_id, "eat_popcorn");
    assert_eq!(popcorn.ground_anchor_y, 236);
    assert_eq!(popcorn.frame_count, 12);
    assert_eq!(popcorn.duration_ms, 1000);

    let wand_duel = &store.generic_actions["wand_duel"];
    assert_eq!(wand_duel.action_id, "wand_duel");
    assert_eq!(wand_duel.ground_anchor_y, 236);
    assert_eq!(wand_duel.frame_count, 16);
    assert_eq!(wand_duel.duration_ms, 1200);

    let scuffle = &store.generic_actions["foraging_scuffle"];
    assert_eq!(scuffle.action_id, "foraging_scuffle");
    assert_eq!(scuffle.ground_anchor_y, 236);
    assert_eq!(scuffle.frame_count, 18);
    assert_eq!(scuffle.duration_ms, 1500);

    // 2. Application against non-existent shells in registry
    assert!(registry.get_mut("completely_fictional_shell_xyz").is_none());
    assert!(registry.get("completely_fictional_shell_xyz").is_none());

    // 3. Application of non-existent recipes against valid shell
    let kaori = registry.get_mut("kaori").expect("Kaori must exist");
    let err_result = store.apply_generic_action_to_shell(kaori, "invalid_non_existent_recipe");
    assert!(
        err_result.is_err(),
        "Expected error when applying non-existent action recipe"
    );
    let err_msg = err_result.unwrap_err();
    assert!(
        err_msg.contains("not found in store"),
        "Error message should be descriptive, got: {}",
        err_msg
    );

    // 4. Successful application of all three generic actions to a shell
    let v2_target = registry.get_mut("vesper").expect("Vesper must exist");
    assert!(!v2_target.actions.contains_key("eat_popcorn"));
    assert!(!v2_target.actions.contains_key("wand_duel"));
    assert!(!v2_target.actions.contains_key("foraging_scuffle"));

    assert!(store
        .apply_generic_action_to_shell(v2_target, "eat_popcorn")
        .is_ok());
    assert!(store
        .apply_generic_action_to_shell(v2_target, "wand_duel")
        .is_ok());
    assert!(store
        .apply_generic_action_to_shell(v2_target, "foraging_scuffle")
        .is_ok());

    assert!(v2_target.actions.contains_key("eat_popcorn"));
    assert!(v2_target.actions.contains_key("wand_duel"));
    assert!(v2_target.actions.contains_key("foraging_scuffle"));

    assert_eq!(v2_target.installed_recipes.len(), 3);
    assert!(v2_target
        .installed_recipes
        .contains(&"eat_popcorn".to_string()));
    assert!(v2_target
        .installed_recipes
        .contains(&"wand_duel".to_string()));
    assert!(v2_target
        .installed_recipes
        .contains(&"foraging_scuffle".to_string()));

    // 5. Duplicate recipe installs (idempotency stress)
    for _ in 0..10 {
        let res = store.apply_generic_action_to_shell(v2_target, "eat_popcorn");
        assert!(res.is_ok(), "Duplicate install should succeed idempotently");
    }

    // Ensure installed_recipes list does not accumulate duplicate entries
    let popcorn_count = v2_target
        .installed_recipes
        .iter()
        .filter(|&r| r == "eat_popcorn")
        .count();
    assert_eq!(
        popcorn_count, 1,
        "Duplicate install should not add multiple entries to installed_recipes"
    );
    assert_eq!(v2_target.installed_recipes.len(), 3);

    // 6. Cross-shell isolation test: other shells should not have the actions installed
    let cyber = registry.get("cyber_ta").expect("Cyber TA must exist");
    assert!(!cyber.actions.contains_key("eat_popcorn"));
    assert!(!cyber.installed_recipes.contains(&"eat_popcorn".to_string()));
}
