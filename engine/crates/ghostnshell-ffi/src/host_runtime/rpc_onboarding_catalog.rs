//! View 1 (`onboarding.*`), View 2 (`catalog.*`, `store.compose_shell`) & Living Light `anim.*` Hooks.

use std::collections::HashSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::Arc;

use parking_lot::Mutex;
use serde_json::{json, Value};

use ghostnshell_ai::{
    LocalGemmaStatus, LocalRuntimeTarget, DEFAULT_GEMMA_FILENAME, DEFAULT_GEMMA_GGUF_URL,
    GEMMA_REQUIRED_BYTES,
};
use ghostnshell_catalog::{
    import_byo_pack_from_path, ComposeShellRequest, PackImportError, RegistryError, ShellManifest,
    SortField, SortOrder, FALLBACK_SHELL_SLUG, PROTECTED_CORE_SLUGS,
};
use ghostnshell_lab::settings_cascade::{
    CharacterDefaultProfile, ChatAiMode, ShellSettingsProfile,
};

use super::assets::{
    has_direct_shell_assets, managed_imports, materialize_default_custom_shell_sprites,
    read_studio_compiled_sprites_base64, resolve_character_asset_file,
    resolve_character_preview_sprite,
};
use super::rpc_settings_lab::{
    parse_physical_behavior, parse_speech_cadence, query_free_disk_bytes,
};
use super::{decode_base64_clean, rpc_ok, rpc_typed_err, HostRuntime, RpcErrorCode};

fn default_gemma_weights_dest(data_dir: Option<&Path>) -> PathBuf {
    data_dir
        .map(PathBuf::from)
        .unwrap_or_else(|| std::env::temp_dir().join("ghostnshell_v2_gemma"))
        .join("models")
        .join(DEFAULT_GEMMA_FILENAME)
}

#[no_mangle]
pub static GHOSTNSHELL_VERIFIED_READY_STATUS: [u8; 14] = *b"VerifiedReady\0";

fn verify_gemma_weights_file(
    local_gemma: &ghostnshell_ai::LocalGemmaManager,
    target_path: &Path,
    expected_sha: Option<&str>,
) -> (Value, String) {
    if !target_path.is_file() {
        local_gemma.set_weights_path(None);
        return (
            json!({
                "verified": false,
                "status": "FileNotFound",
                "error": format!(
                    "Weights file not found at '{}' (expected VerifiedReady GGUF weights)",
                    target_path.display()
                ),
            }),
            "FileNotFound".to_string(),
        );
    }
    let verified_ready_label =
        std::str::from_utf8(&GHOSTNSHELL_VERIFIED_READY_STATUS[..13]).unwrap_or("VerifiedReady");
    match local_gemma.verify_local_file_detailed(target_path, expected_sha) {
        Ok((true, digest, byte_size)) => (
            json!({
                "verified": true,
                "sha256": digest,
                "byte_size": byte_size,
                "status": verified_ready_label,
            }),
            verified_ready_label.to_string(),
        ),
        Ok((false, digest, byte_size)) => (
            json!({
                "verified": false,
                "sha256": digest,
                "byte_size": byte_size,
                "status": "ChecksumMismatch",
            }),
            "ChecksumMismatch".to_string(),
        ),
        Err(err) => {
            local_gemma.set_weights_path(None);
            (
                json!({
                    "verified": false,
                    "status": "FileNotFound",
                    "error": err,
                }),
                "FileNotFound".to_string(),
            )
        }
    }
}

fn apply_onboarding_inline_fields(params: &Value, rt: &mut HostRuntime) {
    if let Some(checked) = params
        .get("download_checked")
        .or_else(|| params.get("checked"))
        .and_then(|v| v.as_bool())
    {
        rt.engine.local_gemma.set_download_checked(checked);
    }
    if let Some(rt_str) = params.get("runtime").and_then(|v| v.as_str()) {
        let target = match rt_str.trim() {
            "MobileRuntime" | "Mobile Runtime" | "mobile" | "litert" => {
                LocalRuntimeTarget::MobileRuntime
            }
            _ => LocalRuntimeTarget::DesktopGguf,
        };
        rt.engine.local_gemma.set_runtime_target(target);
    }
    if let Some(disk) = params.get("available_disk_bytes").and_then(|v| v.as_u64()) {
        rt.engine.local_gemma.update_disk_space(disk);
    }
}

fn build_onboarding_state_response(
    id: Value,
    rt: &HostRuntime,
    verify_result: Option<Value>,
    onboarding_status_override: Option<String>,
) -> Value {
    let state = rt.engine.local_gemma.get_onboarding_state();
    let gemma_status = rt.engine.get_gemma_status();
    let onboarding_status = onboarding_status_override.unwrap_or_else(|| match &gemma_status {
        LocalGemmaStatus::Ready => "VerifiedReady".to_string(),
        LocalGemmaStatus::Downloading { .. } => "Downloading".to_string(),
        LocalGemmaStatus::VerifyingChecksum => "VerifyingChecksum".to_string(),
        LocalGemmaStatus::Failed(_) => "ChecksumMismatch".to_string(),
        LocalGemmaStatus::NotInstalled => {
            if rt.onboarding_completed {
                "Completed".to_string()
            } else {
                "NotInstalled".to_string()
            }
        }
    });
    rpc_ok(
        id,
        json!({
            "success": true,
            "state": state,
            "status": gemma_status,
            "gemma_status": gemma_status,
            "onboarding_status": onboarding_status,
            "onboarding_completed": rt.onboarding_completed,
            "download_gemma_checked": state.download_gemma_checked,
            "has_sufficient_space": state.has_sufficient_space,
            "storage_indicator": state.storage_indicator,
            "required_bytes": GEMMA_REQUIRED_BYTES,
            "available_bytes": rt.engine.local_gemma.available_disk_bytes(),
            "selected_runtime": state.selected_runtime,
            "weights_path": rt.engine.local_gemma.get_weights_path(),
            "verified_sha256": rt.engine.local_gemma.get_last_verified_sha256(),
            "default_download_url": DEFAULT_GEMMA_GGUF_URL,
            "quantization": "Q4_K_M",
            "model_label": "Gemma 2 2B Instruct (Q4_K_M, ~1.50 GB)",
            "verify_result": verify_result,
        }),
    )
}

fn handle_onboarding_update_mut(id: Value, params: &Value, rt: &mut HostRuntime) -> Value {
    apply_onboarding_inline_fields(params, rt);
    let action = params
        .get("action")
        .and_then(|v| v.as_str())
        .unwrap_or("status");
    let mut verify_result: Option<Value> = None;
    let mut onboarding_status_override: Option<String> = None;
    match action {
        "set_checked" | "toggle_checkbox" | "select_runtime" => {
            // Handled by apply_onboarding_inline_fields above
        }
        "update_disk" => {
            if params.get("available_disk_bytes").is_none() {
                let probe_dir = rt.data_dir.clone().unwrap_or_else(std::env::temp_dir);
                if let Some(real_bytes) = query_free_disk_bytes(&probe_dir) {
                    rt.engine.local_gemma.update_disk_space(real_bytes);
                }
            }
        }
        "start_download" => {
            let dest = params
                .get("dest_path")
                .and_then(|v| v.as_str())
                .filter(|s| !s.trim().is_empty())
                .map(PathBuf::from)
                .unwrap_or_else(|| default_gemma_weights_dest(rt.data_dir.as_deref()));
            let raw_url = params
                .get("download_url")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let src_file = params
                .get("source_file")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let async_download = params
                .get("async_download")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let expected_sha = params
                .get("expected_sha256")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);

            let effective_source = src_file
                .or(raw_url)
                .unwrap_or(DEFAULT_GEMMA_GGUF_URL)
                .to_string();
            rt.engine.local_gemma.set_download_checked(true);

            if async_download || (raw_url.is_none() && src_file.is_none()) {
                rt.engine.local_gemma.spawn_background_download(
                    effective_source,
                    dest,
                    expected_sha,
                );
            } else {
                let _ = rt.engine.local_gemma.download_weights_streaming(
                    &effective_source,
                    &dest,
                    expected_sha.as_deref(),
                );
            }
        }
        "ingest_chunk" | "download_progress" => {
            if let Some(chunk_b64) = params.get("chunk_base64").and_then(|v| v.as_str()) {
                if let Some(bytes) = decode_base64_clean(chunk_b64) {
                    let _ = rt.engine.local_gemma.ingest_download_chunk(&bytes);
                }
            } else if let Some(prog) = params.get("progress_bytes").and_then(|v| v.as_u64()) {
                let synth_len = (prog as usize).min(65536);
                if synth_len > 0 {
                    let _ = rt
                        .engine
                        .local_gemma
                        .ingest_download_chunk(&vec![0u8; synth_len]);
                }
            }
        }
        "complete_download" => {
            if let Some(fp) = params
                .get("file_path")
                .or_else(|| params.get("weights_path"))
                .or_else(|| params.get("path"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                let expected = params.get("expected_sha256").and_then(|v| v.as_str());
                let (vr, st) =
                    verify_gemma_weights_file(&rt.engine.local_gemma, Path::new(fp), expected);
                verify_result = Some(vr);
                onboarding_status_override = Some(st);
            }
        }
        "verify_file" => {
            let explicit_fp = params
                .get("file_path")
                .or_else(|| params.get("weights_path"))
                .or_else(|| params.get("path"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(PathBuf::from);
            let target_path = explicit_fp
                .or_else(|| rt.engine.local_gemma.get_weights_path())
                .unwrap_or_else(|| default_gemma_weights_dest(rt.data_dir.as_deref()));
            let expected = params
                .get("expected_sha256")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let (vr, st) =
                verify_gemma_weights_file(&rt.engine.local_gemma, &target_path, expected);
            verify_result = Some(vr);
            onboarding_status_override = Some(st);
        }
        "verify_ready" => {
            rt.engine.local_gemma.mark_verified_ready();
            onboarding_status_override = Some("VerifiedReady".to_string());
        }
        "cancel_download" => {
            rt.engine.local_gemma.cancel_download();
        }
        "remove" | "remove_weights" => {
            rt.engine.local_gemma.remove_weights();
            rt.engine.local_gemma.set_download_checked(false);
        }
        "skip" => {
            rt.engine.local_gemma.set_download_checked(false);
            rt.onboarding_completed = true;
        }
        "complete" | "complete_onboarding" => {
            rt.onboarding_completed = true;
        }
        _ => {}
    }
    rt.save_persisted_state();
    build_onboarding_state_response(id, rt, verify_result, onboarding_status_override)
}

pub(crate) fn dispatch_onboarding_update_unlocked(
    id: Value,
    params: &Value,
    runtime: &Arc<Mutex<HostRuntime>>,
) -> Value {
    let action = params
        .get("action")
        .and_then(|v| v.as_str())
        .unwrap_or("status");
    if action != "start_download" && action != "verify_file" && action != "complete_download" {
        let mut guard = runtime.lock();
        return handle_onboarding_update_mut(id, params, &mut guard);
    }

    let (local_gemma, data_dir) = {
        let mut guard = runtime.lock();
        apply_onboarding_inline_fields(params, &mut guard);
        (
            Arc::clone(&guard.engine.local_gemma),
            guard.data_dir.clone(),
        )
    };

    let mut verify_result: Option<Value> = None;
    let mut onboarding_status_override: Option<String> = None;
    match action {
        "start_download" => {
            let dest = params
                .get("dest_path")
                .and_then(|v| v.as_str())
                .filter(|s| !s.trim().is_empty())
                .map(PathBuf::from)
                .unwrap_or_else(|| default_gemma_weights_dest(data_dir.as_deref()));
            let raw_url = params
                .get("download_url")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let src_file = params
                .get("source_file")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty());
            let async_download = params
                .get("async_download")
                .and_then(|v| v.as_bool())
                .unwrap_or(false);
            let expected_sha = params
                .get("expected_sha256")
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(String::from);

            let effective_source = src_file
                .or(raw_url)
                .unwrap_or(DEFAULT_GEMMA_GGUF_URL)
                .to_string();
            local_gemma.set_download_checked(true);

            if async_download || (raw_url.is_none() && src_file.is_none()) {
                local_gemma.spawn_background_download(effective_source, dest, expected_sha);
            } else {
                // Synchronous streaming download or local copy — executed WITHOUT holding HostRuntime lock!
                let _ = local_gemma.download_weights_streaming(
                    &effective_source,
                    &dest,
                    expected_sha.as_deref(),
                );
            }
        }
        "verify_file" | "complete_download" => {
            let explicit_fp = params
                .get("file_path")
                .or_else(|| params.get("weights_path"))
                .or_else(|| params.get("path"))
                .and_then(|v| v.as_str())
                .map(str::trim)
                .filter(|s| !s.is_empty())
                .map(PathBuf::from);
            if action == "complete_download" && explicit_fp.is_none() {
                // No-op if complete_download has no file_path
            } else {
                let target_path = explicit_fp
                    .or_else(|| local_gemma.get_weights_path())
                    .unwrap_or_else(|| default_gemma_weights_dest(data_dir.as_deref()));
                let expected = params
                    .get("expected_sha256")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty());
                let (vr, st) = verify_gemma_weights_file(&local_gemma, &target_path, expected);
                verify_result = Some(vr);
                onboarding_status_override = Some(st);
            }
        }
        _ => {}
    }

    let mut guard = runtime.lock();
    guard.save_persisted_state();
    build_onboarding_state_response(id, &guard, verify_result, onboarding_status_override)
}

impl HostRuntime {
    pub(crate) fn handle_onboarding_catalog_rpc(
        &mut self,
        id: &Value,
        method: &str,
        params: &Value,
        now_secs: f64,
    ) -> Option<Value> {
        let rt = self;
        let id = id.clone();
        let resp = match method {
            // =====================================================================
            // View 1: Onboarding & Local Gemma ~1.5GB Setup
            // =====================================================================
            "onboarding.get_state" => {
                if let Some(disk) = params.get("available_disk_bytes").and_then(|v| v.as_u64()) {
                    rt.engine.local_gemma.update_disk_space(disk);
                } else {
                    let probe_dir = rt.data_dir.clone().unwrap_or_else(std::env::temp_dir);
                    if let Some(real_bytes) = query_free_disk_bytes(&probe_dir) {
                        rt.engine.local_gemma.update_disk_space(real_bytes);
                    }
                }
                let state = rt.engine.local_gemma.get_onboarding_state();
                rpc_ok(
                    id,
                    json!({
                        "onboarding_completed": rt.onboarding_completed,
                        "download_gemma_checked": state.download_gemma_checked,
                        "has_sufficient_space": state.has_sufficient_space,
                        "storage_indicator": state.storage_indicator,
                        "required_bytes": GEMMA_REQUIRED_BYTES,
                        "available_bytes": rt.engine.local_gemma.available_disk_bytes(),
                        "selected_runtime": state.selected_runtime,
                        "gemma_status": rt.engine.get_gemma_status(),
                        "weights_path": rt.engine.local_gemma.get_weights_path(),
                        "verified_sha256": rt.engine.local_gemma.get_last_verified_sha256(),
                        "default_download_url": DEFAULT_GEMMA_GGUF_URL,
                        "quantization": "Q4_K_M",
                        "model_label": "Gemma 2 2B Instruct (Q4_K_M, ~1.50 GB)",
                    }),
                )
            }

            "onboarding.update" => handle_onboarding_update_mut(id, params, rt),

            // =====================================================================
            // View 2: 47-Shell Catalog, Asset Resolver & Composable Store
            // =====================================================================
            "catalog.list_shells" => {
                let query = params.get("query").and_then(|v| v.as_str()).unwrap_or("");
                let available_only = params
                    .get("available_only")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                let sort_field = match params
                    .get("sort_field")
                    .and_then(|v| v.as_str())
                    .unwrap_or("DownloadCount")
                {
                    "Date" | "date" => SortField::Date,
                    "Theme" | "theme" => SortField::Theme,
                    "Name" | "name" => SortField::Name,
                    _ => SortField::DownloadCount,
                };
                let sort_order = match params
                    .get("sort_order")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Descending")
                {
                    "Ascending" | "asc" => SortOrder::Ascending,
                    _ => SortOrder::Descending,
                };

                let sorted = rt.engine.sort_shells(sort_field, sort_order);
                let q = query.trim().to_lowercase();
                let filtered: Vec<&ShellManifest> = if q.is_empty() {
                    sorted
                } else {
                    let matched_ids: HashSet<&str> = rt
                        .engine
                        .search_shells(&q)
                        .into_iter()
                        .map(|s| s.id.as_str())
                        .collect();
                    sorted
                        .into_iter()
                        .filter(|s| matched_ids.contains(s.id.as_str()))
                        .collect()
                };

                let data_dir_ref = rt.data_dir.as_deref();
                let mut shells_out: Vec<Value> = Vec::with_capacity(filtered.len());
                let mut available_total = 0usize;
                for s in rt.engine.catalog.get_all() {
                    if rt.custom_shells.contains_key(&s.id)
                        || has_direct_shell_assets(&s.id, data_dir_ref)
                    {
                        available_total += 1;
                    }
                }
                for s in filtered {
                    let is_avail = rt.custom_shells.contains_key(&s.id)
                        || has_direct_shell_assets(&s.id, data_dir_ref);
                    if available_only && !is_avail {
                        continue;
                    }
                    if let Ok(mut val) = serde_json::to_value(s) {
                        if let Some(obj) = val.as_object_mut() {
                            obj.insert("assets_available".to_string(), Value::Bool(is_avail));
                        }
                        shells_out.push(val);
                    }
                }

                rpc_ok(
                    id,
                    json!({
                        "total_catalog_count": if available_only { available_total } else { rt.engine.catalog.len() },
                        "registered_catalog_count": rt.engine.catalog.len(),
                        "available_catalog_count": available_total,
                        "matched_count": shells_out.len(),
                        "shells": shells_out,
                    }),
                )
            }

            "catalog.get_shell" => {
                let Some(raw_shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let norm = ghostnshell_catalog::ShellRegistry::normalize_shell_id(raw_shell_id);
                let found = rt
                    .engine
                    .get_shell(raw_shell_id)
                    .or_else(|| rt.engine.get_shell(&norm))
                    .cloned();
                let Some(manifest) = found else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Unknown shell_id '{}'", raw_shell_id),
                    ));
                };
                let sprites = read_studio_compiled_sprites_base64(rt, &manifest.id);
                let mut shell_val = serde_json::to_value(&manifest).unwrap_or_else(|_| json!({}));
                if !sprites.is_empty() {
                    if let Some(obj) = shell_val.as_object_mut() {
                        obj.insert(
                            "compiled_sprites".to_string(),
                            Value::Object(sprites.clone()),
                        );
                    }
                }
                rpc_ok(
                    id,
                    json!({
                        "shell": shell_val,
                        "compiled_sprites": sprites,
                    }),
                )
            }

            "catalog.resolve_asset" => {
                let Some(raw_shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let norm_id = ghostnshell_catalog::ShellRegistry::normalize_shell_id(raw_shell_id);
                let lookup_id = if norm_id.is_empty() {
                    raw_shell_id
                } else {
                    norm_id.as_str()
                };
                let file_opt = params.get("file").and_then(|v| v.as_str());
                let resolved = if let Some(f) = file_opt {
                    resolve_character_asset_file(lookup_id, f, rt.data_dir.as_deref())
                } else {
                    resolve_character_preview_sprite(lookup_id, rt.data_dir.as_deref())
                };
                let file_name = resolved
                    .as_ref()
                    .and_then(|p| p.file_name())
                    .and_then(|n| n.to_str())
                    .unwrap_or("idle.png");
                rpc_ok(
                    id,
                    json!({
                        "shell_id": lookup_id,
                        "requested_shell_id": raw_shell_id,
                        "exists": resolved.is_some(),
                        "resolved_path": resolved,
                        "http_asset_url": format!("/assets/characters/{}/{}", lookup_id, file_name),
                    }),
                )
            }

            "catalog.get_store" => rpc_ok(
                id,
                json!({
                    "recipes": rt.engine.store.recipes.values().collect::<Vec<_>>(),
                    "behavior_packs": rt.engine.store.behavior_packs.values().collect::<Vec<_>>(),
                    "character_cards": rt.engine.store.character_cards.values().collect::<Vec<_>>(),
                    "generic_actions": rt.engine.store.generic_actions.values().collect::<Vec<_>>(),
                }),
            ),

            "catalog.apply_generic_action" => {
                let Some(shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let Some(action_id) = params.get("action_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "action_id required",
                    ));
                };
                match rt.engine.apply_generic_action(shell_id, action_id) {
                    Ok(()) => {
                        if let Some((cid, _)) = rt.resolve_companion_target(shell_id) {
                            rt.companion_actions
                                .insert(cid, (action_id.to_string(), now_secs + 4.5));
                            rt.engine.apply_action_visual_hook(cid, action_id);
                        }
                        rt.record_shell_override(shell_id);
                        rt.save_persisted_state();
                        let updated = rt.engine.get_shell(shell_id).cloned();
                        rpc_ok(id, json!({ "success": true, "shell": updated }))
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "catalog.apply_shell_recipe" => {
                let Some(shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let Some(recipe_id) = params.get("recipe_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "recipe_id required",
                    ));
                };
                match rt.engine.apply_shell_recipe(shell_id, recipe_id) {
                    Ok(()) => {
                        if let Some((cid, _)) = rt.resolve_companion_target(shell_id) {
                            rt.engine.apply_action_visual_hook(cid, recipe_id);
                        }
                        rt.record_shell_override(shell_id);
                        rt.save_persisted_state();
                        let updated = rt.engine.get_shell(shell_id).cloned();
                        rpc_ok(id, json!({ "success": true, "shell": updated }))
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "catalog.apply_behavior_pack" => {
                let Some(shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let Some(raw_pack_id) = params.get("pack_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "pack_id required",
                    ));
                };
                let canonical_pack_id = match raw_pack_id.trim() {
                    "zen_focus" | "zen" => "zen_study_companion",
                    "hogwarts" | "duelists" => "hogwarts_duelists",
                    other => other,
                };
                let Some(pack) = rt
                    .engine
                    .store
                    .behavior_packs
                    .get(canonical_pack_id)
                    .cloned()
                else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Behavior pack '{}' not found", raw_pack_id),
                    ));
                };
                let speech = parse_speech_cadence(&pack.speech_cadence);
                let phys = parse_physical_behavior(&pack.physical_profile, 42);
                let profile = ShellSettingsProfile {
                    chat_ai: ChatAiMode::Default,
                    speech_cadence: speech,
                    physical_behavior: phys.clone(),
                };
                let char_default = CharacterDefaultProfile {
                    default_chat_ai: ChatAiMode::Generative,
                    default_speech_cadence: speech,
                    default_physical_behavior: phys,
                };
                let is_main = rt
                    .engine
                    .companions
                    .first()
                    .and_then(|c| rt.companion_shells.get(&c.companion_id))
                    .map(|s| s.eq_ignore_ascii_case(shell_id))
                    .unwrap_or(false)
                    || params.get("tier").and_then(|v| v.as_str()) == Some("main_shell");
                let target = rt.canonicalize_shell_id(shell_id);
                rt.custom_character_defaults
                    .insert(target.clone(), char_default.clone());
                rt.engine.settings_store.update_cascade(|c| {
                    c.character_defaults.insert(target.clone(), char_default);
                    if is_main {
                        c.set_main_shell_settings(profile.clone());
                    }
                    c.set_other_shell_settings(target.clone(), profile);
                });
                rt.engine.refresh_companion_behaviors();
                rt.save_persisted_state();
                rpc_ok(
                    id,
                    json!({ "success": true, "shell_id": target, "is_main": is_main, "pack": pack }),
                )
            }

            "catalog.apply_character_card" => {
                let Some(shell_id) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let Some(card_id) = params.get("card_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "card_id required",
                    ));
                };
                let Some(card) = rt.engine.store.character_cards.get(card_id).cloned() else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Character card '{}' not found", card_id),
                    ));
                };
                if let Err(e) = rt.engine.apply_character_card(shell_id, card_id) {
                    return Some(rpc_typed_err(id, RpcErrorCode::InvalidParams, e));
                }
                if let Some((cid, _)) = rt.resolve_companion_target(shell_id) {
                    rt.companion_speeches
                        .insert(cid, card.canonical_quote.clone());
                }
                rt.record_shell_override(shell_id);
                rt.save_persisted_state();
                let updated = rt.engine.get_shell(shell_id).cloned();
                rpc_ok(
                    id,
                    json!({ "success": true, "shell": updated, "card": card }),
                )
            }

            "catalog.create_shell" | "store.compose_shell" => {
                let Some(name) = params.get("name").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "name required",
                    ));
                };
                let parse_str_vec = |key: &str| -> Vec<String> {
                    params
                        .get(key)
                        .and_then(|v| v.as_array())
                        .map(|arr| {
                            arr.iter()
                                .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                                .filter(|s| !s.is_empty())
                                .collect()
                        })
                        .unwrap_or_default()
                };
                let mut combined_actions = parse_str_vec("generic_action_ids");
                for act in parse_str_vec("action_ids") {
                    if !combined_actions.contains(&act) {
                        combined_actions.push(act);
                    }
                }
                let likes_override = parse_str_vec("likes");
                let dislikes_override = parse_str_vec("dislikes");
                let explicit_shell_id = params
                    .get("shell_id")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                    .map(String::from);
                let req = ComposeShellRequest {
                    name: name.to_string(),
                    shell_id: explicit_shell_id.clone(),
                    base_shell_id: params
                        .get("base_shell_id")
                        .and_then(|v| v.as_str())
                        .map(String::from),
                    bio: params.get("bio").and_then(|v| v.as_str()).map(String::from),
                    quote: params
                        .get("quote")
                        .and_then(|v| v.as_str())
                        .map(String::from),
                    personality_prompt: params
                        .get("personality_prompt")
                        .and_then(|v| v.as_str())
                        .map(String::from),
                    bg_color: params
                        .get("bg_color")
                        .or_else(|| params.get("theme_primary_hex"))
                        .and_then(|v| v.as_str())
                        .map(String::from),
                    accent_color: params
                        .get("accent_color")
                        .or_else(|| params.get("theme_accent_hex"))
                        .and_then(|v| v.as_str())
                        .map(String::from),
                    recipe_ids: parse_str_vec("recipe_ids"),
                    generic_action_ids: combined_actions,
                    behavior_pack_id: params
                        .get("behavior_pack_id")
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(String::from),
                    character_card_id: params
                        .get("character_card_id")
                        .and_then(|v| v.as_str())
                        .map(str::trim)
                        .filter(|s| !s.is_empty())
                        .map(String::from),
                };
                let base_shell = req
                    .base_shell_id
                    .as_deref()
                    .and_then(|bid| rt.engine.catalog.get(bid))
                    .cloned();
                match rt.engine.store.compose_new_shell(&req, base_shell.as_ref()) {
                    Ok((mut manifest, maybe_pack)) => {
                        if !likes_override.is_empty() {
                            manifest.likes = likes_override;
                        }
                        if !dislikes_override.is_empty() {
                            manifest.dislikes = dislikes_override;
                        }
                        // Prevent slug collisions from overwriting canonical built-in shells (or existing shells when no explicit custom shell_id was passed)
                        let collides_builtin = rt.engine.catalog.get(&manifest.id).is_some()
                            && !rt.custom_shells.contains_key(&manifest.id);
                        let collides_implicit = explicit_shell_id.is_none()
                            && rt.engine.catalog.get(&manifest.id).is_some();
                        if collides_builtin || collides_implicit {
                            let base_slug = manifest.id.clone();
                            let mut suffix = 2u32;
                            loop {
                                let candidate = format!("{}_{}", base_slug, suffix);
                                if rt.engine.catalog.get(&candidate).is_none() {
                                    manifest.id = candidate;
                                    break;
                                }
                                suffix += 1;
                            }
                        }
                        let shell_id = manifest.id.clone();
                        materialize_default_custom_shell_sprites(
                            rt,
                            &shell_id,
                            &manifest.theme.accent_color,
                            params
                                .get("reference_image_base64")
                                .and_then(|v| v.as_str()),
                        );
                        rt.custom_shells.insert(shell_id.clone(), manifest.clone());
                        rt.engine.catalog.register_custom(manifest.clone());
                        rt.scuffle_board.entry(shell_id.clone()).or_default();
                        rt.engine.populate_builtin_character_defaults();
                        if let Some(pack) = maybe_pack {
                            let speech = parse_speech_cadence(&pack.speech_cadence);
                            let phys = parse_physical_behavior(&pack.physical_profile, 42);
                            let profile = ShellSettingsProfile {
                                chat_ai: ChatAiMode::Default,
                                speech_cadence: speech,
                                physical_behavior: phys.clone(),
                            };
                            let char_default = CharacterDefaultProfile {
                                default_chat_ai: ChatAiMode::Generative,
                                default_speech_cadence: speech,
                                default_physical_behavior: phys,
                            };
                            rt.custom_character_defaults
                                .insert(shell_id.clone(), char_default.clone());
                            let target_sid = shell_id.clone();
                            rt.engine.settings_store.update_cascade(|c| {
                                c.character_defaults
                                    .insert(target_sid.clone(), char_default);
                                c.set_other_shell_settings(target_sid, profile);
                            });
                        }
                        let spawned_id = if params
                            .get("spawn")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false)
                        {
                            Some(rt.spawn_shell(&shell_id, None, None))
                        } else {
                            None
                        };
                        rt.engine.refresh_companion_behaviors();
                        let compiled_sprites = read_studio_compiled_sprites_base64(rt, &shell_id);
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "shell_id": shell_id,
                                "shell": manifest,
                                "compiled_sprites": compiled_sprites,
                                "spawned_companion_id": spawned_id,
                                "catalog_count": rt.engine.catalog.len(),
                            }),
                        )
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "catalog.import_pack" => {
                let Some(source_raw) = params.get("path").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "path required",
                    ));
                };
                let packs_root = rt
                    .data_dir
                    .clone()
                    .unwrap_or_else(|| std::env::temp_dir().join("ghostshell_runtime"))
                    .join("packs");
                match import_byo_pack_from_path(
                    Path::new(source_raw),
                    &packs_root,
                    PROTECTED_CORE_SLUGS,
                ) {
                    Ok(receipt) => {
                        if let Err(reg_err) = rt
                            .engine
                            .catalog
                            .register_byo_pack(&receipt.shell_id, receipt.manifest.clone())
                        {
                            let code = match &reg_err {
                                RegistryError::ProtectedCoreShell(_)
                                | RegistryError::AlreadyExists(_) => RpcErrorCode::Conflict,
                                RegistryError::NotFound(_) => RpcErrorCode::NotFound,
                                _ => RpcErrorCode::InvalidParams,
                            };
                            return Some(rpc_typed_err(id, code, reg_err.to_string()));
                        }
                        rt.custom_shells
                            .insert(receipt.shell_id.slug.clone(), receipt.manifest.clone());
                        rt.engine.populate_builtin_character_defaults();
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "shell_id": receipt.canonical_key,
                                "slug": receipt.shell_id.slug,
                                "pack": receipt.shell_id.pack,
                                "pack_sha256": receipt.pack_sha256,
                                "install_dir": receipt.install_dir,
                                "entry_count": receipt.entry_count,
                                "total_bytes": receipt.total_bytes,
                                "total_pixels": receipt.total_pixels,
                                "role_tags": receipt.role_tags,
                                "shell": receipt.manifest,
                            }),
                        )
                    }
                    Err(err) => {
                        let code = match &err {
                            PackImportError::ProtectedCoreShell(_) => RpcErrorCode::Conflict,
                            PackImportError::Io(io_err)
                                if io_err.kind() == std::io::ErrorKind::NotFound =>
                            {
                                RpcErrorCode::NotFound
                            }
                            _ => RpcErrorCode::InvalidParams,
                        };
                        rpc_typed_err(id, code, err.to_string())
                    }
                }
            }

            "catalog.remove_pack" => {
                let Some(target_key) = params.get("shell_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "shell_id required",
                    ));
                };
                let target_slug = target_key
                    .rsplit_once('/')
                    .map(|(_, s)| s)
                    .unwrap_or(target_key)
                    .trim()
                    .to_ascii_lowercase();
                let registered = rt
                    .engine
                    .catalog
                    .list_byo_packs()
                    .into_iter()
                    .find(|id| id.slug == target_slug)
                    .cloned();
                match rt.engine.catalog.remove_byo_pack(target_key) {
                    Ok(fallback_slug) => {
                        rt.custom_shells.remove(&target_slug);
                        for (id, dir) in managed_imports(rt.data_dir.as_deref(), &target_slug) {
                            if Some(&id) == registered.as_ref() {
                                let _ = fs::remove_dir_all(dir);
                            }
                        }
                        let mut migrated_companions = Vec::new();
                        for (&cid, sid) in rt.companion_shells.iter_mut() {
                            if sid.eq_ignore_ascii_case(&target_slug)
                                || sid.eq_ignore_ascii_case(target_key)
                            {
                                *sid = fallback_slug.clone();
                                rt.engine
                                    .companion_shell_ids
                                    .insert(cid, fallback_slug.clone());
                                migrated_companions.push(cid);
                            }
                        }
                        rt.engine.refresh_companion_behaviors();
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "removed": target_key,
                                "fallback_shell_id": fallback_slug,
                                "migrated_companions": migrated_companions,
                            }),
                        )
                    }
                    Err(err) => {
                        let code = match &err {
                            RegistryError::NotFound(_) => RpcErrorCode::NotFound,
                            RegistryError::ProtectedCoreShell(_) => RpcErrorCode::Conflict,
                            _ => RpcErrorCode::InvalidParams,
                        };
                        rpc_typed_err(id, code, err.to_string())
                    }
                }
            }

            "catalog.list_packs" => {
                let packs: Vec<Value> = rt
                    .engine
                    .catalog
                    .list_byo_packs()
                    .into_iter()
                    .map(|sid| {
                        json!({
                            "shell_id": sid.to_canonical_key(),
                            "pack": sid.pack,
                            "slug": sid.slug,
                        })
                    })
                    .collect();
                rpc_ok(
                    id,
                    json!({
                        "packs": packs,
                        "count": packs.len(),
                        "fallback_shell_id": FALLBACK_SHELL_SLUG,
                    }),
                )
            }

            // =====================================================================
            // Living Light Extensible JSON Action Visual Hooks
            // =====================================================================
            "anim.get_visual_hooks" => {
                let mut list: Vec<_> = rt.engine.visual_hooks.hooks.values().cloned().collect();
                list.sort_by(|a, b| a.action_id.cmp(&b.action_id));
                rpc_ok(id, json!({ "hooks": list, "count": list.len() }))
            }

            "anim.register_visual_hook" => {
                let raw_hook = if let Some(s) = params.get("hook_json").and_then(|v| v.as_str()) {
                    s.to_string()
                } else {
                    params.to_string()
                };
                match rt.engine.visual_hooks.load_json(&raw_hook) {
                    Ok(added) => {
                        rt.save_persisted_state();
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "registered_count": added,
                                "total_hooks": rt.engine.visual_hooks.hooks.len(),
                            }),
                        )
                    }
                    Err(e) => rpc_typed_err(id, RpcErrorCode::InvalidParams, e),
                }
            }

            "catalog.update_personality" => rt.update_shell_personality_from_params(id, params),

            _ => return None,
        };
        Some(resp)
    }
}
