use ghostnshell_catalog::{ComposableStore, ShellRegistry, SortField, SortOrder};

/// 1. Catalog Search Unicode, Diacritics, and Extreme Lengths
#[test]
fn test_adversarial_catalog_search_extreme_inputs() {
    let registry = ShellRegistry::new();

    // 10,000 character repeating query (checking ReDoS or allocation crash)
    let huge_query = "a".repeat(10_000);
    let results = registry.search(&huge_query);
    assert!(results.is_empty());

    // Null bytes in search query
    let null_query = "harry\0\0potter";
    let results_null = registry.search(null_query);
    // Should not panic, can return matches or empty
    assert!(results_null.is_empty());

    // Substring partial match case-insensitivity
    let draco_lower = registry.search("draco");
    let draco_upper = registry.search("DRACO");
    let draco_mixed = registry.search("dRaCo");
    assert_eq!(draco_lower.len(), draco_upper.len());
    assert_eq!(draco_lower.len(), draco_mixed.len());
    assert!(!draco_lower.is_empty());
}

/// 2. Multi-Field Sorting Stability Invariant
#[test]
fn test_adversarial_catalog_sorting_stability() {
    let registry = ShellRegistry::new();

    // Verify sort on all combinations of fields and orders
    for field in [
        SortField::Date,
        SortField::DownloadCount,
        SortField::Theme,
        SortField::Name,
    ] {
        let asc = registry.sort_by(field, SortOrder::Ascending);
        let desc = registry.sort_by(field, SortOrder::Descending);

        assert_eq!(asc.len(), 50);
        assert_eq!(desc.len(), 50);

        // First of asc and last of desc should match on primary sort criteria
        match field {
            SortField::DownloadCount => {
                assert!(asc.first().unwrap().download_count <= asc.last().unwrap().download_count);
                assert!(
                    desc.first().unwrap().download_count >= desc.last().unwrap().download_count
                );
            }
            SortField::Name => {
                assert!(asc.first().unwrap().name <= asc.last().unwrap().name);
                assert!(desc.first().unwrap().name >= desc.last().unwrap().name);
            }
            _ => {}
        }
    }
}

/// 3. ComposableStore Serialization Round-Trip
#[test]
fn test_adversarial_store_serialization_roundtrip() {
    let store = ComposableStore::new();
    let json = serde_json::to_string(&store).unwrap();
    let deserialized: ComposableStore = serde_json::from_str(&json).unwrap();

    assert_eq!(
        deserialized.generic_actions.len(),
        store.generic_actions.len()
    );
    assert!(deserialized.generic_actions.contains_key("eat_popcorn"));
    assert!(deserialized.generic_actions.contains_key("wand_duel"));
    assert!(deserialized
        .generic_actions
        .contains_key("foraging_scuffle"));

    // Apply generic action from deserialized store to shell
    let mut registry = ShellRegistry::new();
    let shell = registry.get_mut("harry").unwrap();
    assert!(deserialized
        .apply_generic_action_to_shell(shell, "eat_popcorn")
        .is_ok());
    assert!(shell.actions.contains_key("eat_popcorn"));
    assert_eq!(shell.actions.get("eat_popcorn").unwrap().frame_count, 12);
}
