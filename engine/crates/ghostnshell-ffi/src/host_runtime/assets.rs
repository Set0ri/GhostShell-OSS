//! Character Sprite Asset Resolution, BYO Pack Discovery & Studio Frame Materialization (`assets.rs`).

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};

use serde_json::Value;

use ghostnshell_anim::PipelineSdk;

use super::{decode_base64_clean, encode_base64_clean, HostRuntime};

pub(crate) fn read_studio_compiled_sprites_base64(
    rt: &HostRuntime,
    shell_id: &str,
) -> serde_json::Map<String, Value> {
    let mut map = serde_json::Map::new();
    let base_out_dir = rt
        .data_dir
        .clone()
        .unwrap_or_else(|| std::env::temp_dir().join("ghostnshell_v2_studio"))
        .join("studio_shells");
    let out_dir = base_out_dir.join(shell_id);
    if !out_dir.is_dir() {
        return map;
    }
    for idx in 1..=12 {
        let fname = format!("shime{}.png", idx);
        let p = out_dir.join(&fname);
        if let Ok(bytes) = std::fs::read(&p) {
            if !bytes.is_empty() {
                let b64 = encode_base64_clean(&bytes);
                if idx == 1 {
                    map.insert("idle.png".to_string(), Value::String(b64.clone()));
                    map.insert("preview.png".to_string(), Value::String(b64.clone()));
                }
                map.insert(
                    format!("frame_{:03}.png", idx - 1),
                    Value::String(b64.clone()),
                );
                map.insert(fname, Value::String(b64));
            }
        }
    }
    map
}

/// Candidate workspace roots for resolving character sprites across canonical `/assets/characters/` and BYO `packs/`.
pub fn candidate_character_asset_roots(data_dir: Option<&Path>) -> Vec<PathBuf> {
    let mut roots = Vec::with_capacity(8);
    if let Some(dd) = data_dir {
        roots.push(dd.join("studio_shells"));
    }
    let mut base_dirs: Vec<PathBuf> = Vec::new();
    if let Ok(exe) = std::env::current_exe() {
        base_dirs.extend(exe.ancestors().skip(1).take(5).map(Path::to_path_buf));
    }
    if let Ok(cwd) = std::env::current_dir() {
        // Cargo starts tests in engine/crates/<name>. Only extend that search
        // to a checkout with a pack registry, after installed roots.
        base_dirs.extend(cwd.ancestors().take(2).map(Path::to_path_buf));
        if let Some(repo) = cwd
            .ancestors()
            .skip(2)
            .take(2)
            .find(|dir| dir.join("packs/registry.json").is_file())
        {
            base_dirs.push(repo.to_path_buf());
        }
    }

    let mut seen = HashSet::new();
    for base in base_dirs {
        let candidates = [
            base.join("assets").join("characters"),
            base.join("packs").join("local_imported"),
            base.join("v2").join("assets").join("characters"),
            base.join("desktop_electron")
                .join("assets")
                .join("characters"),
            base.join("app")
                .join("src")
                .join("main")
                .join("assets")
                .join("characters"),
        ];
        for cand in candidates {
            if seen.insert(cand.clone()) && cand.is_dir() {
                roots.push(cand);
            }
        }
    }
    roots
}

/// Only managed imports are mutable. A loose installed or bundled pack may
/// have the same slug, and must never be removed by the BYO importer.
pub(crate) fn managed_imports(
    data_dir: Option<&Path>,
    slug: &str,
) -> Vec<(ghostnshell_catalog::ShellId, PathBuf)> {
    let root = data_dir
        .map(Path::to_path_buf)
        .unwrap_or_else(|| std::env::temp_dir().join("ghostshell_runtime"))
        .join("packs");
    let Ok(entries) = fs::read_dir(root) else {
        return Vec::new();
    };
    let mut matches = Vec::new();
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().into_owned();
        let Some(pack) = import_namespace(&name, slug) else {
            continue;
        };
        let Ok(id) = ghostnshell_catalog::ShellId::new(pack, slug) else {
            continue;
        };
        let file = entry.path().join("manifest.json");
        let Ok(meta) = fs::metadata(file) else {
            continue;
        };
        matches.push((meta.modified().ok(), id, entry.path()));
    }
    matches.sort_by(|a, b| b.0.cmp(&a.0));
    matches
        .into_iter()
        .map(|(_, id, path)| (id, path))
        .collect()
}

fn import_namespace<'a>(name: &'a str, slug: &str) -> Option<&'a str> {
    let (key, hash) = name.rsplit_once('_')?;
    if hash.len() != 12 || !hash.bytes().all(|b| b.is_ascii_hexdigit()) {
        return None;
    }
    key.strip_suffix(slug)?.strip_suffix("__")
}

/// Discovers installed BYO pack directories matching `<pack>__<slug>_<hash>` or `<slug>` under `packs/`.
pub fn candidate_byo_pack_dirs(shell_id: &str, data_dir: Option<&Path>) -> Vec<PathBuf> {
    let slug = shell_id
        .rsplit_once('/')
        .map(|(_, s)| s)
        .unwrap_or(shell_id)
        .trim()
        .to_ascii_lowercase();
    if slug.is_empty() || slug.contains("..") {
        return Vec::new();
    }
    let mut pack_roots = Vec::with_capacity(4);
    if let Some(dd) = data_dir {
        pack_roots.push(dd.join("packs"));
    }
    if let Ok(cwd) = std::env::current_dir() {
        pack_roots.push(cwd.join("packs"));
        if let Some(p) = cwd.parent() {
            pack_roots.push(p.join("packs"));
        }
    }
    let mut matches = Vec::new();
    for pr in pack_roots {
        for subdir in ["local_imported", "installed"] {
            let mod_root = pr.join(subdir);
            if mod_root.is_dir() {
                let direct = mod_root.join(&slug);
                if direct.is_dir() {
                    matches.push(direct);
                }
            }
        }
        if let Ok(entries) = fs::read_dir(&pr) {
            for e in entries.flatten() {
                let p = e.path();
                if p.is_dir() {
                    let fname = e.file_name().to_string_lossy().to_ascii_lowercase();
                    if fname == slug || import_namespace(&fname, &slug).is_some() {
                        matches.push(p);
                    }
                }
            }
        }
    }
    matches
}

/// Returns true iff `shell_id` physically has sprite assets
/// in `/assets/characters/<slug>`, `studio_shells/<slug>`, or an installed BYO `packs/` folder.
pub fn has_direct_shell_assets(shell_id: &str, data_dir: Option<&Path>) -> bool {
    let norm = ghostnshell_catalog::ShellRegistry::normalize_shell_id(shell_id);
    if !candidate_byo_pack_dirs(&norm, data_dir).is_empty() {
        return true;
    }
    for root in candidate_character_asset_roots(data_dir) {
        if root.join(&norm).is_dir() {
            return true;
        }
    }
    false
}

fn fallback_asset_folder_aliases(shell_id: &str) -> &[&str] {
    match shell_id {
        "cyber_ta" | "antigravity_ta_24fps" => &["cyber_ta", "antigravity_ta_24fps", "ghostshell"],
        "starlight_witch" | "antigravity_witch_24fps" => {
            &["starlight_witch", "antigravity_witch_24fps", "aria"]
        }
        "mentor_ta" | "hot_ta" => &["mentor_ta", "hot_ta", "kaori"],
        _ => &["aria"],
    }
}

/// Build one ordered search list per lookup. Never retain it across pack installs.
fn sprite_dirs(shell: &str, data: Option<&Path>) -> Vec<PathBuf> {
    let id = shell.rsplit('/').next().unwrap_or_default().trim();
    if id.is_empty() || id.contains("..") || id.contains('\\') {
        return vec![];
    }
    let id = ghostnshell_catalog::registry::archived_redirect(id).unwrap_or(id);
    let mut dirs = candidate_byo_pack_dirs(id, data);
    let roots = candidate_character_asset_roots(data);
    let aliases = fallback_asset_folder_aliases(id);
    if !aliases.contains(&id) {
        dirs.extend(roots.iter().map(|r| r.join(id)));
    }
    for alias in aliases {
        dirs.extend(roots.iter().map(|r| r.join(alias)));
    }
    dirs
}

pub fn resolve_character_asset_file(
    shell_id: &str,
    rel_file: &str,
    data_dir: Option<&Path>,
) -> Option<PathBuf> {
    // Reject path traversal
    if rel_file.contains("..") || rel_file.contains('\\') || rel_file.starts_with('/') {
        return None;
    }
    sprite_dirs(shell_id, data_dir)
        .into_iter()
        .map(|dir| dir.join(rel_file))
        .find(|p| p.is_file())
}

pub fn resolve_character_preview_sprite(
    shell_id: &str,
    data_dir: Option<&Path>,
) -> Option<PathBuf> {
    let preferred = [
        "idle.png",
        "shime1.png",
        "stand.png",
        "portrait.png",
        "idle.gif",
        "walk.gif",
        "frame_000.png",
        "000.png",
    ];
    let dirs = sprite_dirs(shell_id, data_dir);
    for name in preferred {
        if let Some(file) = dirs.iter().map(|dir| dir.join(name)).find(|f| f.is_file()) {
            return Some(file);
        }
    }
    dirs.iter().find_map(|dir| {
        fs::read_dir(dir)
            .ok()?
            .flatten()
            .map(|entry| entry.path())
            .filter(|file| {
                file.extension()
                    .and_then(|ext| ext.to_str())
                    .is_some_and(|ext| {
                        ["png", "gif", "webp"]
                            .iter()
                            .any(|format| ext.eq_ignore_ascii_case(format))
                    })
                    && file.is_file()
            })
            .min()
    })
}

fn parse_hex_rgb(hex: &str) -> (u8, u8, u8) {
    let clean = hex.trim().trim_start_matches('#');
    if clean.len() >= 6 {
        let r = u8::from_str_radix(&clean[0..2], 16).unwrap_or(129);
        let g = u8::from_str_radix(&clean[2..4], 16).unwrap_or(140);
        let b = u8::from_str_radix(&clean[4..6], 16).unwrap_or(248);
        (r, g, b)
    } else {
        (129, 140, 248)
    }
}

fn build_stylized_companion_frames(primary_hex: &str) -> Vec<(String, Vec<u8>)> {
    let (pr, pg, pb) = parse_hex_rgb(primary_hex);
    let mut frames = Vec::with_capacity(4);
    for idx in 0..4usize {
        let bob_y: i32 = match idx % 4 {
            1 => -2,
            3 => 1,
            _ => 0,
        };
        let stride_x: i32 = match idx % 4 {
            1 => -3,
            3 => 3,
            _ => 0,
        };
        let mut rgba = vec![0u8; 64 * 64 * 4];
        for y in 0..64i32 {
            for x in 0..64i32 {
                let cx = x - 32;
                let head_cy = y - (22 + bob_y);
                let body_cy = y - (41 + bob_y);
                let in_head = cx * cx + head_cy * head_cy <= 12 * 12;
                let in_body = (cx.abs() <= 10) && (-9..=11).contains(&body_cy);
                let left_leg = ((x - (26 + stride_x)).abs() <= 3) && (y >= 51 + bob_y && y <= 60);
                let right_leg = ((x - (38 - stride_x)).abs() <= 3) && (y >= 51 + bob_y && y <= 60);
                let left_eye = (x == 28 || x == 29) && (y == 21 + bob_y || y == 22 + bob_y);
                let right_eye = (x == 35 || x == 36) && (y == 21 + bob_y || y == 22 + bob_y);

                let off = ((y as usize) * 64 + (x as usize)) * 4;
                if left_eye || right_eye {
                    rgba[off] = 248;
                    rgba[off + 1] = 250;
                    rgba[off + 2] = 252;
                    rgba[off + 3] = 255;
                } else if in_head {
                    rgba[off] = pr.saturating_add(24);
                    rgba[off + 1] = pg.saturating_add(24);
                    rgba[off + 2] = pb.saturating_add(24);
                    rgba[off + 3] = 255;
                } else if in_body || left_leg || right_leg {
                    rgba[off] = pr;
                    rgba[off + 1] = pg;
                    rgba[off + 2] = pb;
                    rgba[off + 3] = 255;
                }
            }
        }
        let png = PipelineSdk::encode_rgba_png(&rgba, 64, 64);
        frames.push((format!("shime{}.png", idx + 1), png));
    }
    frames
}

pub(crate) fn materialize_default_custom_shell_sprites(
    rt: &mut HostRuntime,
    shell_id: &str,
    theme_primary_hex: &str,
    reference_image_base64: Option<&str>,
) {
    let base_out_dir = rt
        .data_dir
        .clone()
        .unwrap_or_else(|| std::env::temp_dir().join("ghostnshell_v2_studio"))
        .join("studio_shells");
    let out_dir = base_out_dir.join(shell_id);
    if reference_image_base64.is_none()
        && out_dir.join("shime1.png").is_file()
        && out_dir.join("sheets").join("idle_strip.png").is_file()
    {
        return;
    }
    let blobs = if let Some(b64) = reference_image_base64.filter(|s| !s.trim().is_empty()) {
        if let Some(decoded) = decode_base64_clean(b64) {
            vec![("shime1.png".to_string(), decoded)]
        } else {
            build_stylized_companion_frames(theme_primary_hex)
        }
    } else {
        build_stylized_companion_frames(theme_primary_hex)
    };
    let mut temp_studio = ghostnshell_lab::CharacterStudioStateMachine::new();
    temp_studio.final_manifest = Some(ghostnshell_lab::ShellCreationManifest {
        id: shell_id.to_string(),
        name: shell_id.to_string(),
        description: "Composed GhostNShell 2.0 companion".to_string(),
        personality_traits: vec!["expressive".to_string()],
        bio: String::new(),
        speech_cadence: "Normal".to_string(),
        palette: vec![
            "#161A28".to_string(),
            theme_primary_hex.to_string(),
            "#F8FAFC".to_string(),
            "#E2E8F0".to_string(),
        ],
        anchor_points: vec![ghostnshell_lab::AnchorPoint {
            label: "feet".to_string(),
            x: 32.0,
            y: 62.0,
        }],
        animation_pipeline: ghostnshell_lab::AnimationPipeline::Strip1xN,
        injected_recipes: Vec::new(),
        reference_images_count: blobs.len(),
        status: "READY_FOR_COMPILATION".to_string(),
    });
    let _ = temp_studio.compile_reference_sprites(&blobs, None, Some(&out_dir));
}
