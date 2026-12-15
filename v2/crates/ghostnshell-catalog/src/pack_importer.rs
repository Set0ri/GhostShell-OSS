//! Hardened Declarative BYO Character Pack Validator & Atomic Importer (`RULING-05`).
//!
//! Enforces strict zero-code-execution security invariants without adding external crates:
//! - Only `manifest.json` + validated `.png` and `.gif` image files are permitted.
//! - Rejects `..`, leading `/` or `\`, Windows drive colons `:`, NUL/control bytes, and symlinks.
//! - Rejects `.js`, `.mjs`, `.html`, `.svg`, `.wasm`, `.exe`, `.dll`, `.so`, `.lnk`, and unknown extensions.
//! - Resource caps: archive `<= 64 MiB`, expanded total `<= 256 MiB`, entries `<= 1,024`,
//!   per-image dimensions `<= 4096 x 4096`, cumulative pack pixels `<= 64,000,000` (`64M`).
//! - FIPS 180-4 SHA-256 verification + atomic directory swap into `packs/<sha256_prefix>_<pack>_<slug>/`.

use std::collections::HashMap;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};

use ghostnshell_anim::AnimationFormat;
use serde::{Deserialize, Serialize};

use crate::error::PackImportError;
use crate::model::{ActionMetadata, ShellId, ShellManifest, ThemeToken};

pub const SUPPORTED_PACK_SCHEMA_VERSION: u32 = 1;
pub const MAX_PACK_ARCHIVE_BYTES: u64 = 64 * 1024 * 1024; // 64 MiB
pub const MAX_PACK_EXPANDED_BYTES: u64 = 256 * 1024 * 1024; // 256 MiB
pub const MAX_PACK_ENTRIES: usize = 1024;
pub const MAX_IMAGE_DIMENSION_PX: u32 = 4096;
pub const MAX_PACK_TOTAL_PIXELS: u64 = 64_000_000;
pub const FALLBACK_SHELL_SLUG: &str = "ghostshell";

static STAGING_NONCE: AtomicU64 = AtomicU64::new(1);

/// Declarative `manifest.json` payload matching `packs/schema/ghostshell-pack.schema.json`.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ByoPackManifestFile {
    pub schema_version: u32,
    pub pack: String,
    pub slug: String,
    pub name: String,
    #[serde(default = "default_author")]
    pub author: String,
    #[serde(default = "default_license")]
    pub license: String,
    #[serde(default = "default_date")]
    pub date: String,
    #[serde(default = "default_category")]
    pub category: String,
    #[serde(default = "default_archetype")]
    pub default_archetype: String,
    #[serde(default = "default_special")]
    pub special_action_name: String,
    #[serde(default)]
    pub bio: String,
    #[serde(default = "default_quote")]
    pub quote: String,
    #[serde(default)]
    pub personality_prompt: String,
    #[serde(default)]
    pub theme: Option<ThemeToken>,
    #[serde(default)]
    pub role_tags: Vec<String>,
    #[serde(default)]
    pub sprites: HashMap<String, String>,
    #[serde(default)]
    pub checksums: HashMap<String, String>,
}

fn default_author() -> String {
    "Community Creator".to_string()
}
fn default_license() -> String {
    "Custom / Local BYO".to_string()
}
fn default_date() -> String {
    "2026-01-01".to_string()
}
fn default_category() -> String {
    "BYO Pack".to_string()
}
fn default_archetype() -> String {
    "STOIC_WANDERER".to_string()
}
fn default_special() -> String {
    "Special".to_string()
}
fn default_quote() -> String {
    "Ready to roll!".to_string()
}

/// Receipt emitted after a validated atomic BYO pack import.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ImportedPackReceipt {
    pub shell_id: ShellId,
    pub canonical_key: String,
    pub install_dir: PathBuf,
    pub pack_sha256: String,
    pub entry_count: usize,
    pub total_bytes: u64,
    pub total_pixels: u64,
    pub role_tags: Vec<String>,
    pub manifest: ShellManifest,
}

/// Pure safe Rust FIPS 180-4 SHA-256 implementation (zero external crate dependencies).
pub fn sha256_hex(data: &[u8]) -> String {
    const K: [u32; 64] = [
        0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4,
        0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe,
        0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f,
        0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7,
        0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc,
        0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
        0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116,
        0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
        0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7,
        0xc67178f2,
    ];
    let mut h: [u32; 8] = [
        0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab,
        0x5be0cd19,
    ];

    let bit_len = (data.len() as u64).wrapping_mul(8);
    let mut padded = Vec::with_capacity(data.len() + 72);
    padded.extend_from_slice(data);
    padded.push(0x80);
    while (padded.len() % 64) != 56 {
        padded.push(0x00);
    }
    padded.extend_from_slice(&bit_len.to_be_bytes());

    for chunk in padded.as_chunks::<64>().0 {
        let mut w = [0u32; 64];
        for (i, word) in w.iter_mut().take(16).enumerate() {
            let off = i * 4;
            *word =
                u32::from_be_bytes([chunk[off], chunk[off + 1], chunk[off + 2], chunk[off + 3]]);
        }
        for i in 16..64 {
            let s0 = w[i - 15].rotate_right(7) ^ w[i - 15].rotate_right(18) ^ (w[i - 15] >> 3);
            let s1 = w[i - 2].rotate_right(17) ^ w[i - 2].rotate_right(19) ^ (w[i - 2] >> 10);
            w[i] = w[i - 16]
                .wrapping_add(s0)
                .wrapping_add(w[i - 7])
                .wrapping_add(s1);
        }

        let mut a = h[0];
        let mut b = h[1];
        let mut c = h[2];
        let mut d = h[3];
        let mut e = h[4];
        let mut f = h[5];
        let mut g = h[6];
        let mut hh = h[7];

        for i in 0..64 {
            let s1 = e.rotate_right(6) ^ e.rotate_right(11) ^ e.rotate_right(25);
            let ch = (e & f) ^ ((!e) & g);
            let temp1 = hh
                .wrapping_add(s1)
                .wrapping_add(ch)
                .wrapping_add(K[i])
                .wrapping_add(w[i]);
            let s0 = a.rotate_right(2) ^ a.rotate_right(13) ^ a.rotate_right(22);
            let maj = (a & b) ^ (a & c) ^ (b & c);
            let temp2 = s0.wrapping_add(maj);

            hh = g;
            g = f;
            f = e;
            e = d.wrapping_add(temp1);
            d = c;
            c = b;
            b = a;
            a = temp1.wrapping_add(temp2);
        }

        h[0] = h[0].wrapping_add(a);
        h[1] = h[1].wrapping_add(b);
        h[2] = h[2].wrapping_add(c);
        h[3] = h[3].wrapping_add(d);
        h[4] = h[4].wrapping_add(e);
        h[5] = h[5].wrapping_add(f);
        h[6] = h[6].wrapping_add(g);
        h[7] = h[7].wrapping_add(hh);
    }

    let mut out = String::with_capacity(64);
    for word in h {
        use std::fmt::Write;
        let _ = write!(&mut out, "{word:08x}");
    }
    out
}

/// Validates a relative path inside a pack archive/directory (`manifest.json` or `.png`/`.gif` only).
pub fn validate_pack_relative_path(rel: &str) -> Result<String, PackImportError> {
    if rel.is_empty() {
        return Err(PackImportError::PathTraversal(
            "empty entry path".to_string(),
        ));
    }
    if rel.starts_with('/')
        || rel.starts_with('\\')
        || rel.contains('\\')
        || rel.contains(':')
        || rel.chars().any(|c| c.is_control())
    {
        return Err(PackImportError::PathTraversal(rel.to_string()));
    }
    let mut normalized_parts = Vec::new();
    for seg in rel.split('/') {
        if seg.is_empty() || seg == "." {
            return Err(PackImportError::PathTraversal(rel.to_string()));
        }
        if seg == ".." || seg.contains("..") {
            return Err(PackImportError::PathTraversal(rel.to_string()));
        }
        if seg.ends_with('.') || seg.ends_with(' ') {
            return Err(PackImportError::PathTraversal(rel.to_string()));
        }
        normalized_parts.push(seg);
    }
    let normalized = normalized_parts.join("/");
    if normalized == "manifest.json" {
        return Ok(normalized);
    }
    let lower = normalized.to_ascii_lowercase();
    if lower.ends_with(".png") || lower.ends_with(".gif") {
        Ok(normalized)
    } else {
        Err(PackImportError::UnsupportedEntryType(normalized))
    }
}

/// Parses PNG IHDR or GIF logical screen descriptor header bytes and enforces dimension bounds.
pub fn inspect_image_dimensions(
    rel_path: &str,
    bytes: &[u8],
) -> Result<(u32, u32), PackImportError> {
    let lower = rel_path.to_ascii_lowercase();
    let (w, h) = if lower.ends_with(".png") {
        const PNG_SIG: &[u8; 8] = b"\x89PNG\r\n\x1a\n";
        if bytes.len() < 24 || &bytes[0..8] != PNG_SIG || &bytes[12..16] != b"IHDR" {
            return Err(PackImportError::CorruptStore(format!(
                "Invalid PNG header in '{rel_path}'"
            )));
        }
        let width = u32::from_be_bytes([bytes[16], bytes[17], bytes[18], bytes[19]]);
        let height = u32::from_be_bytes([bytes[20], bytes[21], bytes[22], bytes[23]]);
        (width, height)
    } else if lower.ends_with(".gif") {
        if bytes.len() < 10 || (&bytes[0..6] != b"GIF89a" && &bytes[0..6] != b"GIF87a") {
            return Err(PackImportError::CorruptStore(format!(
                "Invalid GIF header in '{rel_path}'"
            )));
        }
        let width = u16::from_le_bytes([bytes[6], bytes[7]]) as u32;
        let height = u16::from_le_bytes([bytes[8], bytes[9]]) as u32;
        (width, height)
    } else {
        return Err(PackImportError::UnsupportedEntryType(rel_path.to_string()));
    };

    if w == 0 || h == 0 {
        return Err(PackImportError::CorruptStore(format!(
            "Zero-dimension image in '{rel_path}' ({w}x{h})"
        )));
    }
    if w > MAX_IMAGE_DIMENSION_PX || h > MAX_IMAGE_DIMENSION_PX {
        return Err(PackImportError::ResourceLimitExceeded(format!(
            "Image '{rel_path}' dimensions {w}x{h} exceed {MAX_IMAGE_DIMENSION_PX}x{MAX_IMAGE_DIMENSION_PX} ceiling"
        )));
    }
    Ok((w, h))
}

/// Inspects and extracts a Stored (method 0) ZIP archive into memory entries while enforcing
/// Central Directory + Local Header security bounds (zip-slip, symlinks, entry count, uncompressed bombs).
pub fn unpack_stored_zip_bytes(archive: &[u8]) -> Result<Vec<(String, Vec<u8>)>, PackImportError> {
    if archive.len() as u64 > MAX_PACK_ARCHIVE_BYTES {
        return Err(PackImportError::ResourceLimitExceeded(format!(
            "Archive size {} exceeds 64 MiB limit",
            archive.len()
        )));
    }
    if archive.len() < 22 {
        return Err(PackImportError::CorruptStore(
            "Truncated ZIP archive".to_string(),
        ));
    }

    // Locate End of Central Directory (EOCD: 0x06054b50) scanning backwards from end
    let min_eocd_pos = archive.len().saturating_sub(65_557);
    let mut eocd_pos = None;
    for pos in (min_eocd_pos..=archive.len() - 22).rev() {
        if &archive[pos..pos + 4] == b"PK\x05\x06" {
            eocd_pos = Some(pos);
            break;
        }
    }
    let Some(eocd) = eocd_pos else {
        return Err(PackImportError::CorruptStore(
            "Missing ZIP End-of-Central-Directory signature".to_string(),
        ));
    };

    let total_entries = u16::from_le_bytes([archive[eocd + 10], archive[eocd + 11]]) as usize;
    if total_entries > MAX_PACK_ENTRIES {
        return Err(PackImportError::ResourceLimitExceeded(format!(
            "Archive entry count {total_entries} exceeds maximum {MAX_PACK_ENTRIES}"
        )));
    }
    let cd_size = u32::from_le_bytes([
        archive[eocd + 12],
        archive[eocd + 13],
        archive[eocd + 14],
        archive[eocd + 15],
    ]) as usize;
    let cd_offset = u32::from_le_bytes([
        archive[eocd + 16],
        archive[eocd + 17],
        archive[eocd + 18],
        archive[eocd + 19],
    ]) as usize;
    if cd_offset.saturating_add(cd_size) > eocd {
        return Err(PackImportError::CorruptStore(
            "Central directory bounds overflow archive".to_string(),
        ));
    }

    let mut entries = Vec::with_capacity(total_entries);
    let mut total_uncompressed: u64 = 0;
    let mut cursor = cd_offset;

    for _ in 0..total_entries {
        if cursor + 46 > eocd || &archive[cursor..cursor + 4] != b"PK\x01\x02" {
            return Err(PackImportError::CorruptStore(
                "Malformed ZIP central directory entry".to_string(),
            ));
        }
        let method = u16::from_le_bytes([archive[cursor + 10], archive[cursor + 11]]);
        let comp_size = u32::from_le_bytes([
            archive[cursor + 20],
            archive[cursor + 21],
            archive[cursor + 22],
            archive[cursor + 23],
        ]) as u64;
        let uncomp_size = u32::from_le_bytes([
            archive[cursor + 24],
            archive[cursor + 25],
            archive[cursor + 26],
            archive[cursor + 27],
        ]) as u64;
        if comp_size == 0xFFFF_FFFF || uncomp_size == 0xFFFF_FFFF {
            return Err(PackImportError::ResourceLimitExceeded(
                "ZIP64 archives exceeding 256 MiB bounds are rejected".to_string(),
            ));
        }
        let name_len = u16::from_le_bytes([archive[cursor + 28], archive[cursor + 29]]) as usize;
        let extra_len = u16::from_le_bytes([archive[cursor + 30], archive[cursor + 31]]) as usize;
        let comment_len = u16::from_le_bytes([archive[cursor + 32], archive[cursor + 33]]) as usize;
        let ext_attrs = u32::from_le_bytes([
            archive[cursor + 38],
            archive[cursor + 39],
            archive[cursor + 40],
            archive[cursor + 41],
        ]);
        let local_offset = u32::from_le_bytes([
            archive[cursor + 42],
            archive[cursor + 43],
            archive[cursor + 44],
            archive[cursor + 45],
        ]) as usize;

        let name_end = cursor + 46 + name_len;
        if name_end + extra_len + comment_len > eocd {
            return Err(PackImportError::CorruptStore(
                "Central directory entry name overflows buffer".to_string(),
            ));
        }
        let raw_name = std::str::from_utf8(&archive[cursor + 46..name_end])
            .map_err(|_| PackImportError::CorruptStore("Non-UTF8 path in ZIP".to_string()))?;
        cursor = name_end + extra_len + comment_len;

        // Reject Unix symlinks encoded in upper 16 bits of external attributes (S_IFLNK = 0o120000)
        let unix_mode = (ext_attrs >> 16) & 0o170000;
        if unix_mode == 0o120000 {
            return Err(PackImportError::UnsupportedEntryType(format!(
                "Symlink entry rejected: '{raw_name}'"
            )));
        }

        // Skip pure directory entries after validating no traversal
        if raw_name.ends_with('/') {
            let trimmed = raw_name.trim_end_matches('/');
            if trimmed.contains("..")
                || trimmed.starts_with('/')
                || trimmed.contains('\\')
                || trimmed.contains(':')
            {
                return Err(PackImportError::PathTraversal(raw_name.to_string()));
            }
            continue;
        }

        let clean_rel = validate_pack_relative_path(raw_name)?;
        total_uncompressed = total_uncompressed.saturating_add(uncomp_size);
        if total_uncompressed > MAX_PACK_EXPANDED_BYTES {
            return Err(PackImportError::ResourceLimitExceeded(format!(
                "Expanded pack size {total_uncompressed} exceeds 256 MiB ceiling"
            )));
        }

        if method != 0 {
            return Err(PackImportError::UnsupportedEntryType(format!(
                "Unsupported ZIP compression method {method} on '{clean_rel}' (use Stored method 0 or directory import)"
            )));
        }
        if comp_size != uncomp_size {
            return Err(PackImportError::CorruptStore(format!(
                "Stored ZIP entry '{clean_rel}' size mismatch ({comp_size} != {uncomp_size})"
            )));
        }

        if local_offset + 30 > archive.len()
            || &archive[local_offset..local_offset + 4] != b"PK\x03\x04"
        {
            return Err(PackImportError::CorruptStore(format!(
                "Invalid local file header for '{clean_rel}'"
            )));
        }
        let lf_name_len =
            u16::from_le_bytes([archive[local_offset + 26], archive[local_offset + 27]]) as usize;
        let lf_extra_len =
            u16::from_le_bytes([archive[local_offset + 28], archive[local_offset + 29]]) as usize;
        let data_start = local_offset + 30 + lf_name_len + lf_extra_len;
        let data_end = data_start.saturating_add(comp_size as usize);
        if data_end > archive.len() {
            return Err(PackImportError::CorruptStore(format!(
                "Truncated payload for '{clean_rel}'"
            )));
        }
        entries.push((clean_rel, archive[data_start..data_end].to_vec()));
    }

    Ok(entries)
}

/// Recursively collects and validates all files in a source directory, rejecting symlinks and traversal.
pub fn collect_directory_pack_entries(
    src_dir: &Path,
) -> Result<Vec<(String, Vec<u8>)>, PackImportError> {
    let root_meta = fs::symlink_metadata(src_dir)?;
    if root_meta.file_type().is_symlink() {
        return Err(PackImportError::UnsupportedEntryType(
            "Pack root directory cannot be a symlink".to_string(),
        ));
    }
    if !root_meta.is_dir() {
        return Err(PackImportError::CorruptStore(format!(
            "Pack source '{}' is not a directory",
            src_dir.display()
        )));
    }

    let mut entries = Vec::new();
    let mut total_bytes: u64 = 0;
    let mut stack: Vec<(PathBuf, String)> = vec![(src_dir.to_path_buf(), String::new())];

    while let Some((dir_path, rel_prefix)) = stack.pop() {
        for dir_entry_res in fs::read_dir(&dir_path)? {
            let dir_entry = dir_entry_res?;
            let file_name = dir_entry
                .file_name()
                .into_string()
                .map_err(|_| PackImportError::InvalidId("Non-UTF8 filename in pack".to_string()))?;
            let rel = if rel_prefix.is_empty() {
                file_name
            } else {
                format!("{rel_prefix}/{file_name}")
            };
            let full_path = dir_entry.path();
            let meta = fs::symlink_metadata(&full_path)?;
            if meta.file_type().is_symlink() {
                return Err(PackImportError::UnsupportedEntryType(format!(
                    "Symlink entry rejected: '{rel}'"
                )));
            }
            if meta.is_dir() {
                if rel.contains("..") || rel.contains(':') {
                    return Err(PackImportError::PathTraversal(rel));
                }
                stack.push((full_path, rel));
            } else if meta.is_file() {
                if entries.len() >= MAX_PACK_ENTRIES {
                    return Err(PackImportError::ResourceLimitExceeded(format!(
                        "Pack exceeds maximum entry limit of {MAX_PACK_ENTRIES}"
                    )));
                }
                let clean_rel = validate_pack_relative_path(&rel)?;
                total_bytes = total_bytes.saturating_add(meta.len());
                if total_bytes > MAX_PACK_EXPANDED_BYTES {
                    return Err(PackImportError::ResourceLimitExceeded(format!(
                        "Expanded pack bytes {total_bytes} exceed 256 MiB ceiling"
                    )));
                }
                let bytes = fs::read(&full_path)?;
                entries.push((clean_rel, bytes));
            } else {
                return Err(PackImportError::UnsupportedEntryType(rel));
            }
        }
    }

    entries.sort_by(|a, b| a.0.cmp(&b.0));
    Ok(entries)
}

/// Validates collected pack entries (`manifest.json` + `.png`/`.gif`), checks SHA-256 digests and pixel
/// budgets, and atomically writes the pack into `<packs_root>/<pack>__<slug>_<hash12>/`.
pub fn validate_and_install_entries(
    entries: Vec<(String, Vec<u8>)>,
    packs_root: &Path,
    protected_core_slugs: &[&str],
) -> Result<ImportedPackReceipt, PackImportError> {
    if entries.is_empty() {
        return Err(PackImportError::CorruptStore("Empty pack".to_string()));
    }
    if entries.len() > MAX_PACK_ENTRIES {
        return Err(PackImportError::ResourceLimitExceeded(format!(
            "Entry count {} exceeds {MAX_PACK_ENTRIES}",
            entries.len()
        )));
    }

    let mut by_path: HashMap<String, Vec<u8>> = HashMap::with_capacity(entries.len());
    let mut total_bytes: u64 = 0;
    for (rel, data) in entries {
        let clean = validate_pack_relative_path(&rel)?;
        total_bytes = total_bytes.saturating_add(data.len() as u64);
        if total_bytes > MAX_PACK_EXPANDED_BYTES {
            return Err(PackImportError::ResourceLimitExceeded(format!(
                "Expanded pack size {total_bytes} exceeds 256 MiB ceiling"
            )));
        }
        if by_path.insert(clean.clone(), data).is_some() {
            return Err(PackImportError::CorruptStore(format!(
                "Duplicate entry '{clean}' in pack"
            )));
        }
    }

    let Some(manifest_bytes) = by_path.get("manifest.json") else {
        return Err(PackImportError::CorruptStore(
            "Missing required manifest.json at pack root".to_string(),
        ));
    };
    let parsed: ByoPackManifestFile = serde_json::from_slice(manifest_bytes)
        .map_err(|e| PackImportError::CorruptStore(format!("Malformed manifest.json: {e}")))?;

    if parsed.schema_version != SUPPORTED_PACK_SCHEMA_VERSION {
        return Err(PackImportError::SchemaUnsupported(
            parsed.schema_version.to_string(),
        ));
    }

    if parsed
        .pack
        .trim()
        .eq_ignore_ascii_case(ShellId::BUILTIN_PACK)
    {
        return Err(PackImportError::ProtectedCoreShell(format!(
            "builtin/{}",
            parsed.slug.trim()
        )));
    }

    let shell_id = ShellId::new(&parsed.pack, &parsed.slug)?;
    if crate::registry::archived_redirect(&shell_id.slug).is_some()
        || protected_core_slugs
            .iter()
            .any(|&core| core.eq_ignore_ascii_case(&shell_id.slug))
    {
        return Err(PackImportError::ProtectedCoreShell(shell_id.slug.clone()));
    }

    if parsed.name.trim().is_empty() {
        return Err(PackImportError::InvalidId(
            "Manifest 'name' cannot be empty".to_string(),
        ));
    }

    // Validate all image files, dimensions, total pixel cap, and optional SHA-256 checksums
    let mut total_pixels: u64 = 0;
    let mut sorted_keys: Vec<&String> = by_path.keys().collect();
    sorted_keys.sort();

    let mut composite_hash_input = Vec::new();
    for key in &sorted_keys {
        let data = &by_path[*key];
        let digest = sha256_hex(data);
        composite_hash_input.extend_from_slice(key.as_bytes());
        composite_hash_input.push(b':');
        composite_hash_input.extend_from_slice(digest.as_bytes());
        composite_hash_input.push(b'\n');

        if *key != "manifest.json" {
            let (w, h) = inspect_image_dimensions(key, data)?;
            let px = (w as u64).saturating_mul(h as u64);
            total_pixels = total_pixels.saturating_add(px);
            if total_pixels > MAX_PACK_TOTAL_PIXELS {
                return Err(PackImportError::ResourceLimitExceeded(format!(
                    "Cumulative pack pixels {total_pixels} exceed {MAX_PACK_TOTAL_PIXELS} ceiling"
                )));
            }
        }
    }

    for (rel_chk, expected_hex) in &parsed.checksums {
        let clean_chk = validate_pack_relative_path(rel_chk)?;
        let Some(file_bytes) = by_path.get(&clean_chk) else {
            return Err(PackImportError::CorruptStore(format!(
                "Checksum target '{clean_chk}' missing from pack"
            )));
        };
        let actual_hex = sha256_hex(file_bytes);
        if !actual_hex.eq_ignore_ascii_case(expected_hex.trim()) {
            return Err(PackImportError::ChecksumMismatch {
                expected: expected_hex.clone(),
                actual: actual_hex,
            });
        }
    }

    // Validate all sprite references in manifest point to real validated image entries
    for (act_key, rel_sprite) in &parsed.sprites {
        let _ = ShellId::sanitize_slug(act_key)?;
        let clean_sprite = validate_pack_relative_path(rel_sprite)?;
        if clean_sprite == "manifest.json" || !by_path.contains_key(&clean_sprite) {
            return Err(PackImportError::CorruptStore(format!(
                "Manifest sprite '{clean_sprite}' for action '{act_key}' not present in pack"
            )));
        }
    }

    // Validate role tags
    let mut clean_tags = Vec::with_capacity(parsed.role_tags.len());
    for tag in &parsed.role_tags {
        clean_tags.push(ShellId::sanitize_slug(tag)?);
    }

    let pack_sha256 = sha256_hex(&composite_hash_input);
    let prefix = &pack_sha256[..12];

    fs::create_dir_all(packs_root)?;
    let nonce = STAGING_NONCE.fetch_add(1, Ordering::Relaxed);
    let staging_dir = packs_root.join(format!(
        ".staging_{}_{}_{}",
        std::process::id(),
        nonce,
        prefix
    ));
    let final_dir = packs_root.join(format!("{}__{}_{}", shell_id.pack, shell_id.slug, prefix));

    if staging_dir.exists() {
        let _ = fs::remove_dir_all(&staging_dir);
    }
    fs::create_dir_all(&staging_dir)?;

    let write_res = (|| -> Result<(), PackImportError> {
        for (rel, bytes) in &by_path {
            let dest = staging_dir.join(rel);
            if let Some(parent) = dest.parent() {
                fs::create_dir_all(parent)?;
            }
            fs::write(&dest, bytes)?;
        }
        Ok(())
    })();

    if let Err(err) = write_res {
        let _ = fs::remove_dir_all(&staging_dir);
        return Err(err);
    }

    if final_dir.exists() {
        fs::remove_dir_all(&final_dir)?;
    }
    if let Err(err) = fs::rename(&staging_dir, &final_dir) {
        let _ = fs::remove_dir_all(&staging_dir);
        return Err(PackImportError::Io(err));
    }

    // Build runtime ShellManifest
    let theme = parsed.theme.unwrap_or_else(|| {
        ThemeToken::new(
            format!("{} Pack", parsed.name.trim()),
            "#1E293B",
            "#38BDF8",
            "#F8FAFC",
        )
    });
    let prompt = if parsed.personality_prompt.trim().is_empty() {
        format!(
            "You are {}, an imported companion in GhostShell.",
            parsed.name.trim()
        )
    } else {
        parsed.personality_prompt.clone()
    };

    let mut manifest = ShellManifest::new(
        shell_id.slug.clone(),
        parsed.name.trim(),
        parsed.date.trim(),
        1,
        theme,
        parsed.bio.trim(),
        parsed.quote.trim(),
        prompt,
    );
    manifest.category = parsed.category;
    manifest.default_archetype = parsed.default_archetype;
    manifest.special_action_name = parsed.special_action_name;
    manifest.installed_recipes = clean_tags.iter().map(|t| format!("role:{t}")).collect();

    for (act_key, rel_sprite) in &parsed.sprites {
        let fmt = if rel_sprite.to_ascii_lowercase().ends_with(".gif") {
            AnimationFormat::Gif
        } else {
            AnimationFormat::Strip1xN
        };
        manifest.actions.insert(
            act_key.clone(),
            ActionMetadata::new(act_key, act_key, fmt, 8, 800),
        );
    }
    manifest
        .actions
        .entry("idle".to_string())
        .or_insert_with(|| ActionMetadata::new("idle", "Idle", AnimationFormat::Gif, 8, 800));
    manifest
        .actions
        .entry("walk".to_string())
        .or_insert_with(|| ActionMetadata::new("walk", "Walk", AnimationFormat::Gif, 8, 650));

    Ok(ImportedPackReceipt {
        canonical_key: shell_id.to_canonical_key(),
        shell_id,
        install_dir: final_dir,
        pack_sha256,
        entry_count: by_path.len(),
        total_bytes,
        total_pixels,
        role_tags: clean_tags,
        manifest,
    })
}

/// High-level entry point importing either a `.zip` pack file or an unpacked pack directory.
pub fn import_byo_pack_from_path(
    source_path: &Path,
    packs_root: &Path,
    protected_core_slugs: &[&str],
) -> Result<ImportedPackReceipt, PackImportError> {
    let meta = fs::symlink_metadata(source_path)?;
    if meta.file_type().is_symlink() {
        return Err(PackImportError::UnsupportedEntryType(
            "Pack source path cannot be a symlink".to_string(),
        ));
    }
    if meta.is_dir() {
        let entries = collect_directory_pack_entries(source_path)?;
        validate_and_install_entries(entries, packs_root, protected_core_slugs)
    } else if meta.is_file() {
        if meta.len() > MAX_PACK_ARCHIVE_BYTES {
            return Err(PackImportError::ResourceLimitExceeded(format!(
                "Archive size {} exceeds 64 MiB limit",
                meta.len()
            )));
        }
        let ext = source_path
            .extension()
            .and_then(|s| s.to_str())
            .unwrap_or("")
            .to_ascii_lowercase();
        if ext != "zip" && ext != "gspack" {
            return Err(PackImportError::UnsupportedEntryType(format!(
                "Unsupported pack archive extension '.{ext}'"
            )));
        }
        let archive_bytes = fs::read(source_path)?;
        let entries = unpack_stored_zip_bytes(&archive_bytes)?;
        validate_and_install_entries(entries, packs_root, protected_core_slugs)
    } else {
        Err(PackImportError::UnsupportedEntryType(
            source_path.display().to_string(),
        ))
    }
}
