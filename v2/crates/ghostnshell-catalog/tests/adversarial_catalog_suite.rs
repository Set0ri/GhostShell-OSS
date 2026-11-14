use ghostnshell_catalog::*;

#[test]
fn test_adversarial_all_52_hex_tokens_valid() {
    let registry = ShellRegistry::new();
    assert_eq!(registry.len(), 50);

    for shell in registry.get_all() {
        for color in &[
            &shell.theme.bg_color,
            &shell.theme.accent_color,
            &shell.theme.text_color,
        ] {
            assert_eq!(
                color.len(),
                7,
                "Color '{}' in shell '{}' must be 7 chars (#RRGGBB)",
                color,
                shell.id
            );
            assert!(color.starts_with('#'));
            assert!(
                color[1..].chars().all(|c| c.is_ascii_hexdigit()),
                "Color '{}' has non-hex digits",
                color
            );
        }
    }
}

#[test]
fn test_adversarial_search_special_characters_and_whitespace() {
    let registry = ShellRegistry::new();

    // Leading and trailing whitespace should trim and match
    let trimmed = registry.search("   Aria   ");
    assert!(!trimmed.is_empty());
    assert_eq!(trimmed[0].id, "aria");

    // Nonsense string returns empty vector without panic
    let nonsense = registry.search("!@#$%^&*()_+NonExistentCompanionString");
    assert!(nonsense.is_empty());

    // Single character search
    let single = registry.search("a");
    assert!(!single.is_empty());
}

#[test]
fn test_adversarial_sort_preserves_count_and_invariants() {
    let registry = ShellRegistry::new();

    for field in &[
        SortField::Date,
        SortField::DownloadCount,
        SortField::Theme,
        SortField::Name,
    ] {
        for order in &[SortOrder::Ascending, SortOrder::Descending] {
            let sorted = registry.sort_by(*field, *order);
            assert_eq!(sorted.len(), 50, "Sorted count must always be 50");
        }
    }
}

#[test]
fn test_adversarial_store_multiple_custom_actions_no_corruption() {
    let store = ComposableStore::new();
    let mut registry = ShellRegistry::new();
    let shell = registry.get_mut("cyber_ta").expect("Cyber TA must exist");

    // Apply multiple generic actions
    assert!(store
        .apply_generic_action_to_shell(shell, "eat_popcorn")
        .is_ok());
    assert!(store
        .apply_generic_action_to_shell(shell, "wand_duel")
        .is_ok());
    assert!(store
        .apply_generic_action_to_shell(shell, "foraging_scuffle")
        .is_ok());

    // Re-applying same action is idempotent
    assert!(store
        .apply_generic_action_to_shell(shell, "eat_popcorn")
        .is_ok());
    assert_eq!(
        shell
            .installed_recipes
            .iter()
            .filter(|&r| r == "eat_popcorn")
            .count(),
        1
    );

    // Non-existent action returns Err
    assert!(store
        .apply_generic_action_to_shell(shell, "non_existent_recipe_action")
        .is_err());
}
