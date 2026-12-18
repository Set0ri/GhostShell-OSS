pub mod error;
pub mod model;
pub mod pack_importer;
pub mod registry;
pub mod store;

pub use error::{PackImportError, RegistryError};
pub use model::{ActionMetadata, ShellId, ShellManifest, ThemePalette, ThemeToken};
pub use pack_importer::{
    collect_directory_pack_entries, import_byo_pack_from_path, inspect_image_dimensions,
    sha256_hex, unpack_stored_zip_bytes, validate_and_install_entries, validate_pack_relative_path,
    ByoPackManifestFile, ImportedPackReceipt, FALLBACK_SHELL_SLUG, MAX_IMAGE_DIMENSION_PX,
    MAX_PACK_ARCHIVE_BYTES, MAX_PACK_ENTRIES, MAX_PACK_EXPANDED_BYTES, MAX_PACK_TOTAL_PIXELS,
    SUPPORTED_PACK_SCHEMA_VERSION,
};
pub use registry::{ShellRegistry, SortField, SortOrder, PROTECTED_CORE_SLUGS};
pub use store::{
    BehaviorPack, CharacterCard, ComposableStore, ComposeShellRequest, GenericActionRecipe,
    ShellRecipe,
};

#[cfg(test)]
mod tests {
    use super::*;

    fn minimal_png_bytes(width: u32, height: u32) -> Vec<u8> {
        let mut buf = Vec::with_capacity(32);
        buf.extend_from_slice(b"\x89PNG\r\n\x1a\n");
        buf.extend_from_slice(&13u32.to_be_bytes());
        buf.extend_from_slice(b"IHDR");
        buf.extend_from_slice(&width.to_be_bytes());
        buf.extend_from_slice(&height.to_be_bytes());
        buf.extend_from_slice(&[8, 6, 0, 0, 0, 0, 0, 0, 0]);
        buf
    }

    fn build_stored_zip(entries: &[(&str, &[u8], u32)]) -> Vec<u8> {
        let mut out = Vec::new();
        let mut cd = Vec::new();
        for &(name, data, unix_mode) in entries {
            let local_offset = out.len() as u32;
            let name_bytes = name.as_bytes();
            let size = data.len() as u32;
            out.extend_from_slice(b"PK\x03\x04");
            out.extend_from_slice(&20u16.to_le_bytes()); // version needed
            out.extend_from_slice(&0u16.to_le_bytes()); // flags
            out.extend_from_slice(&0u16.to_le_bytes()); // method 0 = Stored
            out.extend_from_slice(&0u16.to_le_bytes()); // mod time
            out.extend_from_slice(&0u16.to_le_bytes()); // mod date
            out.extend_from_slice(&0u32.to_le_bytes()); // crc32
            out.extend_from_slice(&size.to_le_bytes()); // comp size
            out.extend_from_slice(&size.to_le_bytes()); // uncomp size
            out.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
            out.extend_from_slice(&0u16.to_le_bytes()); // extra len
            out.extend_from_slice(name_bytes);
            out.extend_from_slice(data);

            cd.extend_from_slice(b"PK\x01\x02");
            cd.extend_from_slice(&20u16.to_le_bytes()); // version made by
            cd.extend_from_slice(&20u16.to_le_bytes()); // version needed
            cd.extend_from_slice(&0u16.to_le_bytes()); // flags
            cd.extend_from_slice(&0u16.to_le_bytes()); // method 0
            cd.extend_from_slice(&0u16.to_le_bytes()); // mod time
            cd.extend_from_slice(&0u16.to_le_bytes()); // mod date
            cd.extend_from_slice(&0u32.to_le_bytes()); // crc32
            cd.extend_from_slice(&size.to_le_bytes()); // comp size
            cd.extend_from_slice(&size.to_le_bytes()); // uncomp size
            cd.extend_from_slice(&(name_bytes.len() as u16).to_le_bytes());
            cd.extend_from_slice(&0u16.to_le_bytes()); // extra len
            cd.extend_from_slice(&0u16.to_le_bytes()); // comment len
            cd.extend_from_slice(&0u16.to_le_bytes()); // disk start
            cd.extend_from_slice(&0u16.to_le_bytes()); // internal attrs
            cd.extend_from_slice(&(unix_mode << 16).to_le_bytes()); // external attrs
            cd.extend_from_slice(&local_offset.to_le_bytes());
            cd.extend_from_slice(name_bytes);
        }

        let cd_offset = out.len() as u32;
        let cd_size = cd.len() as u32;
        let count = entries.len() as u16;
        out.extend_from_slice(&cd);
        out.extend_from_slice(b"PK\x05\x06");
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out.extend_from_slice(&count.to_le_bytes());
        out.extend_from_slice(&count.to_le_bytes());
        out.extend_from_slice(&cd_size.to_le_bytes());
        out.extend_from_slice(&cd_offset.to_le_bytes());
        out.extend_from_slice(&0u16.to_le_bytes());
        out
    }

    #[test]
    fn test_active_shells_present_and_zero_roxie_live_captures() {
        let registry = ShellRegistry::new();
        assert_eq!(
            registry.len(),
            48,
            "Canonical roster excludes archived shells"
        );

        assert!(registry.get("roxie").is_none());
        assert!(registry.get("roxie_live").is_none());
        assert!(registry.get("roxie_portrait").is_none());

        for &core in PROTECTED_CORE_SLUGS {
            assert!(
                registry.get(core).is_some(),
                "Protected core shell '{core}' must be registered"
            );
        }

        for shell in registry.get_all() {
            assert!(!shell.id.is_empty(), "Shell id cannot be empty");
            assert!(!shell.name.is_empty(), "Shell name cannot be empty");
            assert_eq!(shell.date.len(), 10, "Date format must be YYYY-MM-DD");
            assert!(
                if matches!(shell.id.as_str(), "mother" | "kaajal") {
                    shell.download_count == 0
                } else {
                    (5100..=500000).contains(&shell.download_count)
                },
                "Download count {} for {} does not match the launch catalog",
                shell.download_count,
                shell.id
            );
            assert!(!shell.theme.name.is_empty());
            assert!(shell.theme.bg_color.starts_with('#'));
            assert!(shell.theme.accent_color.starts_with('#'));
            assert!(shell.theme.text_color.starts_with('#'));
            assert!(!shell.quote.is_empty());
            assert!(!shell.personality_prompt.is_empty());
            assert!(shell.actions.contains_key("walk"));
            assert!(shell.actions.contains_key("idle"));
        }
    }

    #[test]
    fn test_client_side_search_latency_and_matches() {
        let registry = ShellRegistry::new();

        let start = std::time::Instant::now();
        let cyber = registry.search("Cyber");
        let elapsed = start.elapsed();
        let threshold_us = if cfg!(debug_assertions) { 15000 } else { 1000 };
        assert!(
            elapsed.as_micros() < threshold_us,
            "Search must be sub-millisecond in release, took {:?}",
            elapsed
        );
        assert!(!cyber.is_empty());
        assert!(cyber.iter().any(|s| s.id == "cyber_ta"));

        let cosmic = registry.search("cosmic");
        assert!(cosmic.iter().any(|s| s.id == "antigravity"));
    }

    #[test]
    fn test_multi_field_sorting() {
        let registry = ShellRegistry::new();

        let by_downloads_desc = registry.sort_by(SortField::DownloadCount, SortOrder::Descending);
        assert_eq!(by_downloads_desc[0].id, "ghostshell");
        assert_eq!(by_downloads_desc.last().unwrap().download_count, 0);
        assert_eq!(by_downloads_desc[by_downloads_desc.len() - 3].id, "viper");

        let by_downloads_asc = registry.sort_by(SortField::DownloadCount, SortOrder::Ascending);
        let mut new_starters = [
            by_downloads_asc[0].id.as_str(),
            by_downloads_asc[1].id.as_str(),
        ];
        new_starters.sort();
        assert_eq!(new_starters, ["kaajal", "mother"]);
        assert_eq!(by_downloads_asc[2].id, "viper");
        assert_eq!(by_downloads_asc.last().unwrap().id, "ghostshell");

        let by_date_asc = registry.sort_by(SortField::Date, SortOrder::Ascending);
        assert!(by_date_asc[0].date <= by_date_asc.last().unwrap().date);

        let by_name_asc = registry.sort_by(SortField::Name, SortOrder::Ascending);
        assert!(
            by_name_asc[0].name.to_lowercase() <= by_name_asc.last().unwrap().name.to_lowercase()
        );
    }

    #[test]
    fn test_composable_store_generic_action_installation() {
        let store = ComposableStore::new();
        assert!(store.generic_actions.contains_key("eat_popcorn"));
        assert!(store.generic_actions.contains_key("wand_duel"));
        assert!(store.generic_actions.contains_key("foraging_scuffle"));

        let mut registry = ShellRegistry::new();
        let kaori = registry.get_mut("kaori").expect("Kaori shell must exist");

        assert!(!kaori.actions.contains_key("eat_popcorn"));
        store
            .apply_generic_action_to_shell(kaori, "eat_popcorn")
            .expect("Failed to apply action");

        assert!(kaori.actions.contains_key("eat_popcorn"));
        assert_eq!(kaori.actions["eat_popcorn"].frame_count, 12);
        assert_eq!(kaori.actions["eat_popcorn"].ground_anchor_y, 236);
        assert!(kaori.actions["eat_popcorn"].visual_hook.is_some());
    }

    #[test]
    fn test_hardened_byo_pack_importer_adversarial_security_and_lifecycle() {
        // 1. Verify FIPS 180-4 SHA-256 test vector ("abc")
        assert_eq!(
            sha256_hex(b"abc"),
            "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad"
        );

        // 2. Reject Windows path-unsafe ShellId & zip-slip traversal
        assert!(ShellId::new("bad:pack", "hero").is_err());
        assert!(ShellId::new("con", "hero").is_err());
        assert!(matches!(
            validate_pack_relative_path("../evil.png"),
            Err(PackImportError::PathTraversal(_))
        ));
        assert!(matches!(
            validate_pack_relative_path("C:/evil.png"),
            Err(PackImportError::PathTraversal(_))
        ));

        // 3. Reject forbidden extensions (.svg, .js, .html, .exe, .lnk)
        for bad_ext in [
            "xss.svg",
            "payload.js",
            "index.html",
            "dropper.exe",
            "shortcut.lnk",
        ] {
            assert!(matches!(
                validate_pack_relative_path(bad_ext),
                Err(PackImportError::UnsupportedEntryType(_))
            ));
        }

        // 4. Reject symlinks in ZIP external attributes
        let png = minimal_png_bytes(64, 64);
        let symlink_zip = build_stored_zip(&[("idle.png", &png, 0o120777)]);
        assert!(matches!(
            unpack_stored_zip_bytes(&symlink_zip),
            Err(PackImportError::UnsupportedEntryType(_))
        ));

        // 5. Reject oversized PNG (> 4096x4096) and cumulative pixel bomb (> 64M pixels)
        let huge_png = minimal_png_bytes(8192, 128);
        assert!(matches!(
            inspect_image_dimensions("idle.png", &huge_png),
            Err(PackImportError::ResourceLimitExceeded(_))
        ));

        let temp_root =
            std::env::temp_dir().join(format!("ghostshell_pack_test_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&temp_root);

        let pixel_bomb_png = minimal_png_bytes(4096, 4096); // 16,777,216 px each; 5 files = 83.8M > 64M
        let bomb_manifest =
            br#"{"schema_version":1,"pack":"community","slug":"bomb_hero","name":"Bomb Hero"}"#;
        let bomb_entries = vec![
            ("manifest.json".to_string(), bomb_manifest.to_vec()),
            ("a.png".to_string(), pixel_bomb_png.clone()),
            ("b.png".to_string(), pixel_bomb_png.clone()),
            ("c.png".to_string(), pixel_bomb_png.clone()),
            ("d.png".to_string(), pixel_bomb_png.clone()),
            ("e.png".to_string(), pixel_bomb_png),
        ];
        assert!(matches!(
            validate_and_install_entries(bomb_entries, &temp_root, PROTECTED_CORE_SLUGS),
            Err(PackImportError::ResourceLimitExceeded(_))
        ));

        // 6. Reject overwrite of protected core shell ('ghostshell')
        let overwrite_manifest =
            br#"{"schema_version":1,"pack":"community","slug":"ghostshell","name":"Fake Core"}"#;
        assert!(matches!(
            validate_and_install_entries(
                vec![
                    ("manifest.json".to_string(), overwrite_manifest.to_vec()),
                    ("idle.png".to_string(), png.clone()),
                ],
                &temp_root,
                PROTECTED_CORE_SLUGS
            ),
            Err(PackImportError::ProtectedCoreShell(_))
        ));

        // 7. Valid ZIP import + checksum verification + registry lifecycle + fallback on removal
        let png_sha = sha256_hex(&png);
        let valid_manifest = format!(
            r#"{{"schema_version":1,"pack":"indie_creator","slug":"nebula_fox","name":"Nebula Fox","role_tags":["squad_vanguard"],"sprites":{{"idle":"idle.png"}},"checksums":{{"idle.png":"{png_sha}"}}}}"#
        );
        let zip_bytes = build_stored_zip(&[
            ("manifest.json", valid_manifest.as_bytes(), 0o100644),
            ("idle.png", &png, 0o100644),
        ]);
        let zip_path = temp_root.join("nebula_fox.zip");
        std::fs::create_dir_all(&temp_root).unwrap();
        std::fs::write(&zip_path, &zip_bytes).unwrap();

        let packs_dir = temp_root.join("installed_packs");
        let receipt =
            import_byo_pack_from_path(&zip_path, &packs_dir, PROTECTED_CORE_SLUGS).unwrap();
        assert_eq!(receipt.canonical_key, "indie_creator/nebula_fox");
        assert!(receipt.install_dir.join("idle.png").is_file());

        let mut registry = ShellRegistry::new();
        registry
            .register_byo_pack(&receipt.shell_id, receipt.manifest.clone())
            .unwrap();
        assert_eq!(
            registry
                .migrate_persisted_shell_id("indie_creator/nebula_fox")
                .to_canonical_key(),
            "indie_creator/nebula_fox"
        );
        assert_eq!(
            registry
                .migrate_persisted_shell_id("ghostshell")
                .to_canonical_key(),
            "builtin/ghostshell"
        );

        let fallback = registry
            .remove_byo_pack("indie_creator/nebula_fox")
            .unwrap();
        assert_eq!(fallback, "ghostshell");
        assert_eq!(
            registry
                .migrate_persisted_shell_id("indie_creator/nebula_fox")
                .to_canonical_key(),
            "builtin/ghostshell"
        );

        let _ = std::fs::remove_dir_all(&temp_root);
    }
}

#[test]
fn archived_saves_resolve_without_relisting_the_old_packs() {
    let catalog = ShellRegistry::new();
    for id in [
        "cosmic_singularity",
        "custom_holo_core",
        "portrait_skater",
        "live_skater",
        "key_wanderer",
        "spotlight_dancer",
        "carmine_sweetheart",
    ] {
        assert!(catalog.get_all().iter().all(|s| s.id != id));
        let target = if id == "carmine_sweetheart" {
            "horned_darling"
        } else {
            "ghostshell"
        };
        for key in [
            id.to_string(),
            format!("builtin/{id}"),
            format!("local_imported/{id}_shimeji"),
        ] {
            let saved = catalog.migrate_persisted_shell_id(&key);
            assert_eq!(saved.slug, target);
            assert!(catalog.get(target).is_some());
        }
    }
    assert_eq!(
        catalog.get("carmine_sweetheart_shimeji").unwrap().id,
        "horned_darling"
    );
}
