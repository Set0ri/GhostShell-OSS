//! View 7 (`engine.*`, `ui.*`), Companion Snapshot Serialization & `< 5.0px` Click-vs-Drag State Machine.

use std::collections::HashMap;
use std::time::Instant;

use serde_json::{json, Value};

use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::LocomotionState;
use ghostnshell_lab::settings_cascade::ChatDisplayMode;
use ghostnshell_spatial::items::{ItemState, ItemType};
use ghostnshell_swarm::{FoveatedPerceptionSystem, SwarmFoveatedTier};
use ghostnshell_ui::{AttachmentPort, BubbleClickResult, MicPortState, ShellUiEvent};

use super::rpc_ai_budget::sanitize_speech_text;
use super::{rpc_ok, rpc_typed_err, sanitize_base64_payload, HostRuntime, RpcErrorCode};

impl HostRuntime {
    pub fn advance_bubble_cadence(&mut self, now_secs: f64) {
        if self.engine.settings_store.cascade.do_not_disturb {
            return;
        }
        let snoozed_set = &self.engine.snoozed_companions;
        for (&cid, sm) in self.engine.ui_state_machines.iter_mut() {
            let snoozed = snoozed_set.contains(&cid);
            let _ = sm.bubble.advance_cadence(now_secs, snoozed);
        }
    }

    pub fn ensure_ui_state_machine(
        &mut self,
        cid: u32,
    ) -> &mut ghostnshell_ui::ShellUiStateMachine {
        let (sx, sy) = self
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .map(|c| (c.x, c.y))
            .unwrap_or((0.0, 0.0));
        self.engine
            .ui_state_machines
            .entry(cid)
            .or_insert_with(|| ghostnshell_ui::ShellUiStateMachine::new(sx, sy))
    }

    pub fn serialize_companions(&self, now_secs: f64) -> Vec<Value> {
        let mut perception = FoveatedPerceptionSystem::new();
        let global_lighting = self.is_global_lighting_enabled();
        let local_grid;
        let grid_ref: &ghostnshell_spatial::SpatialHashGrid = if self.engine.spatial_grid_dirty {
            let mut g = ghostnshell_spatial::SpatialHashGrid::new(160.0);
            for snap in &self.engine.companions {
                g.insert(ghostnshell_spatial::SpatialEntity {
                    id: snap.companion_id,
                    x: snap.x,
                    y: snap.y,
                    radius: 32.0,
                    is_companion: true,
                });
            }
            local_grid = g;
            &local_grid
        } else {
            &self.engine.spatial_grid
        };
        self.engine
            .companions
            .iter()
            .enumerate()
            .map(|(idx, snap)| {
                let id = snap.companion_id;
                let shell_id = self
                    .companion_shells
                    .get(&id)
                    .or_else(|| self.engine.companion_shell_ids.get(&id))
                    .cloned()
                    .unwrap_or_else(|| "aria".to_string());
                let size_scale = self.engine.resolve_companion_size_scale(id);
                let is_pinned = self.engine.pinned_companions.contains(&id);
                let is_snoozed = self.engine.snoozed_companions.contains(&id);
                let lighting_enabled = self
                    .engine
                    .settings_store
                    .cascade
                    .resolve_shell_lighting(&shell_id, global_lighting);
                let pace_multiplier = self
                    .engine
                    .integrators
                    .get(&id)
                    .map(|ig| ig.pace_multiplier)
                    .unwrap_or(self.engine.settings_store.cascade.pace_multiplier);
                let neighbors = perception.scan_neighbors(grid_ref, id, snap.x, snap.y);
                let mut tier_map: HashMap<&'static str, Vec<Value>> = HashMap::from([
                    ("contact", Vec::new()),
                    ("near", Vec::new()),
                    ("social", Vec::new()),
                    ("peripheral", Vec::new()),
                ]);
                for n in neighbors.into_iter().filter(|n| n.is_companion) {
                    let n_shell = self
                        .companion_shells
                        .get(&n.companion_id)
                        .or_else(|| self.engine.companion_shell_ids.get(&n.companion_id))
                        .cloned()
                        .unwrap_or_else(|| format!("shell_{}", n.companion_id));
                    let key = match n.tier {
                        SwarmFoveatedTier::Contact => "contact",
                        SwarmFoveatedTier::Near => "near",
                        SwarmFoveatedTier::Social => "social",
                        SwarmFoveatedTier::Peripheral => "peripheral",
                    };
                    if let Some(vec) = tier_map.get_mut(key) {
                        vec.push(json!({
                            "id": n.companion_id,
                            "shell_id": n_shell,
                            "distance": (n.distance * 100.0).round() / 100.0
                        }));
                    }
                }

                let dnd = self.engine.settings_store.cascade.do_not_disturb;
                let hide_bubble = self
                    .engine
                    .settings_store
                    .cascade
                    .resolve_chat_display_mode(&shell_id, idx == 0)
                    == ChatDisplayMode::HideChatBubble;
                let sm = self.engine.ui_state_machines.get(&id);
                let button_tray_open = if is_snoozed {
                    false
                } else {
                    sm.map(|s| s.button_tray_open).unwrap_or(false)
                };
                let expanded_mode = if is_snoozed {
                    None
                } else {
                    sm.and_then(|s| s.expanded_mode.clone())
                };
                let expanded_panel_open = !is_snoozed
                    && (expanded_mode.is_some()
                        || sm.map(|s| s.expanded_panel_open).unwrap_or(false));
                let chat_open = if is_snoozed {
                    false
                } else {
                    sm.map(|s| s.bubble.chat_dialog_open).unwrap_or(false)
                };
                let message_modal_open = if is_snoozed
                    || (hide_bubble && !chat_open)
                    || (dnd && !chat_open && !self.companion_speeches.contains_key(&id))
                {
                    false
                } else {
                    sm.map(|s| s.bubble.message_modal_open).unwrap_or(false)
                };
                let draft_text = sm.map(|s| s.draft_text.clone()).unwrap_or_default();
                let unread_count = if is_snoozed || dnd || hide_bubble {
                    0
                } else {
                    sm.map(|s| s.bubble.unread_message_count).unwrap_or(0)
                };
                let ignored_autonomous_count = if is_snoozed || dnd {
                    0
                } else {
                    sm.map(|s| s.bubble.ignored_autonomous_count).unwrap_or(0)
                };
                let snooze_k = sm.map(|s| s.bubble.k).unwrap_or(0);
                let snooze_until = sm.map(|s| s.bubble.snooze_until).unwrap_or(0.0);
                let bubble_visible = !dnd
                    && !hide_bubble
                    && self.engine.is_notification_bubble_visible(id, now_secs);
                let snooze_zzz_remaining_ms = sm
                    .map(|s| s.snooze_zzz_remaining_ms(now_secs, is_snoozed))
                    .unwrap_or(0);
                let snooze_zzz_visible = is_snoozed && snooze_zzz_remaining_ms > 0;

                let active_action = self
                    .companion_actions
                    .get(&id)
                    .and_then(|(act, exp)| {
                        if now_secs < *exp {
                            Some(act.clone())
                        } else {
                            None
                        }
                    })
                    .or_else(|| {
                        self.engine
                            .active_actions
                            .get(&id)
                            .map(|(act, _)| act.clone())
                    });

                let active_speech = if is_snoozed || (hide_bubble && !chat_open) {
                    None
                } else {
                    self.companion_speeches
                        .get(&id)
                        .cloned()
                        .or_else(|| {
                            if dnd {
                                None
                            } else {
                                self.engine
                                    .active_speeches
                                    .get(&id)
                                    .map(|(line, _)| line.clone())
                            }
                        })
                        .map(|s| sanitize_speech_text(&s))
                        .filter(|s| !s.is_empty())
                };

                let archetype_id = self
                    .engine
                    .integrators
                    .get(&id)
                    .map(|ig| ig.archetype.name())
                    .unwrap_or("STOIC_WANDERER");

                let shell_rec = self.engine.get_shell(&shell_id);
                let default_name = shell_rec
                    .map(|sh| sh.name.as_str())
                    .unwrap_or(shell_id.as_str());
                let display_name =
                    self.engine
                        .get_ai_character_name(&shell_id, "default_user", default_name);
                let aura_hex = shell_rec
                    .map(|sh| sh.theme.accent_color.clone())
                    .unwrap_or_else(|| "#818CF8".to_string());
                let action_str = active_action.clone().unwrap_or_else(|| "Stand".to_string());

                json!({
                    "id": id,
                    "companion_id": id,
                    "shell_id": shell_id,
                    "name": display_name,
                    "is_main": idx == 0,
                    "archetype": archetype_id,
                    "x": snap.x,
                    "y": snap.y,
                    "vx": snap.vx,
                    "vy": snap.vy,
                    "scale_x": snap.scale_x,
                    "scale_y": snap.scale_y,
                    "size_scale": size_scale,
                    "rotation": snap.rotation,
                    "locomotion_state": snap.locomotion_state,
                    "facing_left": snap.facing_left != 0,
                    "is_dragging": snap.is_dragging != 0,
                    "is_grounded": snap.is_grounded != 0,
                    "is_climbing": snap.is_climbing != 0,
                    "is_pinned": is_pinned,
                    "is_snoozed": is_snoozed,
                    "snooze_zzz_visible": snooze_zzz_visible,
                    "snooze_zzz_remaining_ms": snooze_zzz_remaining_ms,
                    "lighting_enabled": lighting_enabled,
                    "pace_multiplier": pace_multiplier,
                    "aura_intensity": snap.aura_intensity,
                    "aura_hex": aura_hex,
                    "contact_shadow_y": snap.contact_shadow_y,
                    "contact_shadow_opacity": snap.contact_shadow_opacity,
                    "button_tray_open": button_tray_open,
                    "expanded_panel_open": expanded_panel_open,
                    "expanded_mode": expanded_mode,
                    "settings_tray_open": button_tray_open,
                    "chat_open": chat_open,
                    "message_modal_open": message_modal_open,
                    "draft_text": draft_text,
                    "unread_count": unread_count,
                    "ignored_autonomous_count": ignored_autonomous_count,
                    "bubble_visible": bubble_visible,
                    "chat_bubble_hidden": hide_bubble,
                    "snooze_k": snooze_k,
                    "snooze_until": snooze_until,
                    "lease_priority": self.engine.get_control_lease_priority(id, now_secs),
                    "lease_holder": self.engine.get_control_lease_holder(id, now_secs),
                    "active_speech": active_speech,
                    "speech": active_speech,
                    "active_action": active_action,
                    "action": action_str,
                    "current_frame": snap.current_frame,
                    "total_frames": snap.total_frames,
                    "foveated_neighbors": tier_map,
                    "raw_bytes_len": std::mem::size_of_val(snap),
                })
            })
            .collect()
    }

    pub(crate) fn spawn_item_from_params(&mut self, id: Value, params: &Value) -> Value {
        let rt = self;
        let (item_type_u8, item_label) =
            if let Some(num) = params.get("item_type").and_then(|v| v.as_u64()) {
                match num {
                    0 => (0, "coin"),
                    1 => (1, "meat"),
                    _ => (2, "food"),
                }
            } else {
                match params
                    .get("item_type")
                    .and_then(|v| v.as_str())
                    .unwrap_or("meat")
                    .to_ascii_lowercase()
                    .as_str()
                {
                    "coin" => (0, "coin"),
                    "meat" => (1, "meat"),
                    _ => (2, "food"),
                }
            };
        let x = params.get("x").and_then(|v| v.as_f64()).unwrap_or(480.0) as f32;
        let y = params.get("y").and_then(|v| v.as_f64()).unwrap_or(160.0) as f32;
        let iid = rt.next_item_id;
        rt.next_item_id += 1;
        rt.engine.spawn_item(iid, item_type_u8, x, y);
        rpc_ok(
            id,
            json!({
                "ok": true,
                "item_id": iid,
                "item_type": item_label,
                "x": x,
                "y": y,
            }),
        )
    }

    pub(crate) fn handle_overlay_ui_rpc(
        &mut self,
        id: &Value,
        method: &str,
        params: &Value,
        now_secs: f64,
    ) -> Option<Value> {
        let rt = self;
        let id = id.clone();
        let resp = match method {
            "engine.ping" | "engine.status" => rpc_ok(
                id,
                json!({
                    "ok": true,
                    "version": "2.0.0",
                    "status": "ok",
                    "theme": rt.engine.settings_store.cascade.theme_id,
                    "width": rt.engine.width,
                    "height": rt.engine.height,
                    "catalog_count": rt.engine.catalog.len(),
                    "catalog_shells": rt.engine.catalog.len(),
                    "companion_count": rt.engine.companions.len(),
                    "snapshot_struct_bytes": 64,
                    "snapshot_buffer_capacity_slots": crate::engine::MAX_SNAPSHOT_SLOTS,
                    "performance_mode": rt.performance_mode_map(),
                    "performance_config": rt.performance_mode_map(),
                    "custom_perf": rt.custom_perf,
                    "onboarding_completed": rt.onboarding_completed,
                    "agy_controller_enabled": rt.agy_controller_enabled,
                    "autonomous_mcp_opt_in": rt.engine.inbound_mcp.is_autonomous_opt_in(),
                }),
            ),

            "engine.resize" => {
                let w = params.get("width").and_then(|v| v.as_u64()).unwrap_or(1920) as u32;
                let h = params
                    .get("height")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1080) as u32;
                let wc = w.clamp(320, 7680) as i16;
                let hc = h.clamp(240, 4320) as i16;
                let margin_x = if wc >= 480 { 44.0 } else { 20.0 };
                let min_cy = if hc >= 360 { 88.0 } else { 40.0 };
                let max_cx = (wc as f32 - margin_x).max(margin_x);
                let floor_y = hc as f32;
                rt.engine.width = wc;
                rt.engine.height = hc;
                rt.engine.bounds.min_x = margin_x;
                rt.engine.bounds.max_x = max_cx;
                rt.engine.bounds.min_y = min_cy;
                rt.engine.bounds.max_y = floor_y;
                for snap in rt.engine.companions.iter_mut() {
                    snap.screen_width = wc;
                    snap.screen_height = hc;
                    snap.x = snap.x.clamp(margin_x, max_cx);
                    if snap.is_grounded != 0 && snap.is_climbing == 0 {
                        snap.y = floor_y;
                    } else {
                        snap.y = snap.y.clamp(min_cy, floor_y);
                    }
                    snap.contact_shadow_y = floor_y;
                    if let Some(sm) = rt.engine.ui_state_machines.get_mut(&snap.companion_id) {
                        sm.shell_x = snap.x;
                        sm.shell_y = snap.y;
                    }
                }
                rt.engine.sync_snapshot_buffer();
                rpc_ok(
                    id,
                    json!({
                        "width": wc,
                        "height": hc,
                        "screen_width": wc,
                        "screen_height": hc,
                    }),
                )
            }

            "engine.tick" => {
                let dt = params
                    .get("dt_seconds")
                    .and_then(|v| v.as_f64())
                    .unwrap_or(1.0 / 60.0)
                    .clamp(0.0005, 0.25) as f32;
                let t0 = Instant::now();
                rt.engine.tick(dt);
                let tick_ms = t0.elapsed().as_secs_f64() * 1000.0;
                rt.engine.telemetry_lab.update_timing(
                    (1.0 / dt).round(),
                    tick_ms as f32,
                    (tick_ms * 100.0) as u64,
                );
                rt.drain_ring_events_for_leaderboard();

                let hooks = rt.engine.drain_hook_events();
                rt.advance_bubble_cadence(now_secs);
                let companions = rt.serialize_companions(now_secs);
                let items: Vec<Value> = rt
                    .engine
                    .items
                    .iter()
                    .filter(|it| it.state != ItemState::Claimed)
                    .map(|it| {
                        json!({
                            "id": it.id,
                            "item_type": match it.item_type {
                                ItemType::Coin => "coin",
                                ItemType::Meat => "meat",
                                ItemType::Food => "food",
                            },
                            "x": it.x,
                            "y": it.y,
                            "contested": it.state == ItemState::Contested,
                        })
                    })
                    .collect();

                let bboxes_enabled = rt.engine.telemetry_lab.bounding_boxes.read().any_enabled();
                let lighting_on = rt.is_global_lighting_enabled();
                let casc = &rt.engine.settings_store.cascade;
                rpc_ok(
                    id,
                    json!({
                        "tick_ms": (tick_ms * 1000.0).round() / 1000.0,
                        "elapsed_seconds": rt.engine.elapsed_seconds,
                        "companions": companions,
                        "items": items,
                        "hooks": hooks,
                        "bounding_boxes_enabled": bboxes_enabled,
                        "target_fps": rt.engine.performance_mode.target_fps(),
                        "physics_hz": rt.engine.performance_mode.physics_hz(),
                        "lighting_enabled": lighting_on,
                        "performance_mode": rt.performance_mode_map(),
                        "theme": casc.theme_id,
                        "hover_modal_enabled": casc.hover_modal_enabled,
                        "do_not_disturb": casc.do_not_disturb,
                        "primary_size_scale": casc.primary_size_scale,
                        "secondary_size_scale": casc.secondary_size_scale,
                        "per_shell_lighting_overrides": casc.per_shell_lighting_overrides,
                        "snapshot_buffer_bytes": rt.engine.get_snapshot_buffer_len(),
                    }),
                )
            }

            "engine.get_world_state" => {
                rt.advance_bubble_cadence(now_secs);
                let companions = rt.serialize_companions(now_secs);
                let items: Vec<Value> = rt
                    .engine
                    .items
                    .iter()
                    .filter(|it| it.state != ItemState::Claimed)
                    .map(|it| {
                        json!({
                            "id": it.id,
                            "item_type": match it.item_type {
                                ItemType::Coin => "coin",
                                ItemType::Meat => "meat",
                                ItemType::Food => "food",
                            },
                            "x": it.x,
                            "y": it.y,
                            "contested": it.state == ItemState::Contested,
                        })
                    })
                    .collect();
                let lighting_on = rt.is_global_lighting_enabled();
                let casc = &rt.engine.settings_store.cascade;
                rpc_ok(
                    id,
                    json!({
                        "companions": companions,
                        "items": items,
                        "bounding_boxes_enabled": rt.engine.telemetry_lab.bounding_boxes.read().any_enabled(),
                        "target_fps": rt.engine.performance_mode.target_fps(),
                        "physics_hz": rt.engine.performance_mode.physics_hz(),
                        "lighting_enabled": lighting_on,
                        "performance_mode": rt.performance_mode_map(),
                        "theme": casc.theme_id,
                        "hover_modal_enabled": casc.hover_modal_enabled,
                        "do_not_disturb": casc.do_not_disturb,
                        "count": companions.len(),
                        "hd2d_stage_preset": casc.hd2d_stage_preset,
                        "per_shell_lighting_overrides": casc.per_shell_lighting_overrides,
                        "primary_size_scale": casc.primary_size_scale,
                        "secondary_size_scale": casc.secondary_size_scale,
                        "vision_mode": casc.vision_mode,
                        "vision_hz": casc.vision_hz,
                        "local_sandbox_capture": casc.local_sandbox_capture,
                    }),
                )
            }

            "engine.get_snapshots" => {
                rt.advance_bubble_cadence(now_secs);
                let companions = rt.serialize_companions(now_secs);
                let items: Vec<Value> = rt
                    .engine
                    .items
                    .iter()
                    .filter(|it| it.state != ItemState::Claimed)
                    .map(|it| {
                        json!({
                            "id": it.id,
                            "item_type": match it.item_type {
                                ItemType::Coin => "coin",
                                ItemType::Meat => "meat",
                                ItemType::Food => "food",
                            },
                            "x": it.x,
                            "y": it.y,
                            "contested": it.state == ItemState::Contested,
                        })
                    })
                    .collect();
                let raw_slice: &[u8] = unsafe {
                    let ptr = rt.engine.get_snapshot_buffer_ptr();
                    let len = rt.engine.get_snapshot_buffer_len();
                    if ptr.is_null() || len == 0 {
                        &[]
                    } else {
                        std::slice::from_raw_parts(ptr, len)
                    }
                };
                let lighting_on = rt.is_global_lighting_enabled();
                let casc = &rt.engine.settings_store.cascade;
                rpc_ok(
                    id,
                    json!({
                        "companions": companions,
                        "items": items,
                        "bounding_boxes_enabled": rt.engine.telemetry_lab.bounding_boxes.read().any_enabled(),
                        "target_fps": rt.engine.performance_mode.target_fps(),
                        "physics_hz": rt.engine.performance_mode.physics_hz(),
                        "lighting_enabled": lighting_on,
                        "performance_mode": rt.performance_mode_map(),
                        "theme": casc.theme_id,
                        "hover_modal_enabled": casc.hover_modal_enabled,
                        "do_not_disturb": casc.do_not_disturb,
                        "primary_size_scale": casc.primary_size_scale,
                        "secondary_size_scale": casc.secondary_size_scale,
                        "per_shell_lighting_overrides": casc.per_shell_lighting_overrides,
                        "raw_snapshot_bytes": raw_slice,
                        "count": companions.len(),
                    }),
                )
            }

            "engine.spawn_companion" => {
                let raw_shell_id = params
                    .get("shell_id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("aria");
                if rt.engine.get_shell(raw_shell_id).is_none() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Unknown shell_id '{}'", raw_shell_id),
                    ));
                }
                let canonical = rt.canonicalize_shell_id(raw_shell_id);
                let x = params.get("x").and_then(|v| v.as_f64()).map(|v| v as f32);
                let y = params.get("y").and_then(|v| v.as_f64()).map(|v| v as f32);
                let cid = rt.spawn_shell(&canonical, x, y);
                if let Some(act) = params
                    .get("action")
                    .or_else(|| params.get("action_id"))
                    .and_then(|v| v.as_str())
                {
                    let dur = params
                        .get("duration_secs")
                        .and_then(|v| v.as_f64())
                        .unwrap_or(4.5)
                        .clamp(0.5, 120.0);
                    rt.companion_actions
                        .insert(cid, (act.to_string(), now_secs + dur));
                    rt.engine.apply_action_visual_hook(cid, act);
                }
                rpc_ok(id, json!({ "companion_id": cid, "shell_id": canonical }))
            }

            "engine.despawn_companion" => {
                let Some(cid) = params.get("companion_id").and_then(|v| v.as_u64()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "companion_id required",
                    ));
                };
                let cid = cid as u32;
                let removed = rt.engine.despawn_companion(cid);
                rt.companion_shells.remove(&cid);
                rt.companion_speeches.remove(&cid);
                rt.companion_actions.remove(&cid);
                rt.last_pointer_sample.remove(&cid);
                rt.conversation_turns.remove(&cid);
                rpc_ok(id, json!({ "removed": removed }))
            }

            "engine.spawn_item" => rt.spawn_item_from_params(id, params),

            "engine.set_performance_mode" => {
                if let Some(hb) = params.get("hardware_boost").and_then(|v| v.as_bool()) {
                    rt.engine.settings_store.update_cascade(|c| {
                        c.hardware_boost = hb;
                    });
                }
                if let Some(c) = params.get("max_concurrency").and_then(|v| v.as_u64()) {
                    rt.custom_perf.max_concurrency = c.clamp(1, 32) as u32;
                }
                let explicit_lighting = params.get("lighting_enabled").and_then(|v| v.as_bool());
                if let Some(raw_mode) = params
                    .get("mode")
                    .and_then(|v| v.as_str())
                    .map(str::trim)
                    .filter(|s| !s.is_empty())
                {
                    rt.custom_perf.preset_lighting_override = explicit_lighting;
                    let (mode, canonical_label) = match raw_mode.to_ascii_lowercase().as_str() {
                        "eco" => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(false);
                            (
                                PerformanceMode::Custom {
                                    target_fps: 30,
                                    physics_hz: 30,
                                    max_tick_ms: 0.35,
                                },
                                "Eco",
                            )
                        }
                        "highestperformance" | "highest performance" => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(false);
                            (PerformanceMode::HighestPerformance, "HighestPerformance")
                        }
                        "ultra" => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(true);
                            (PerformanceMode::HighestQuality, "Ultra")
                        }
                        "highestquality" | "highest quality" => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(true);
                            (PerformanceMode::HighestQuality, "HighestQuality")
                        }
                        "turbo" => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(true);
                            (
                                PerformanceMode::Custom {
                                    target_fps: 90,
                                    physics_hz: 90,
                                    max_tick_ms: 0.70,
                                },
                                "Turbo",
                            )
                        }
                        "custom" => {
                            let fps = params
                                .get("target_fps")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(90)
                                .clamp(15, 240) as u32;
                            let hz = params
                                .get("physics_hz")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(120)
                                .clamp(15, 500) as u32;
                            let max_tick_ms = params
                                .get("max_tick_ms")
                                .and_then(|v| v.as_f64())
                                .unwrap_or(0.55)
                                .clamp(0.10, 5.0)
                                as f32;
                            if let Some(l) = explicit_lighting {
                                rt.custom_perf.lighting_enabled = l;
                            }
                            (
                                PerformanceMode::Custom {
                                    target_fps: fps,
                                    physics_hz: hz,
                                    max_tick_ms,
                                },
                                "Custom",
                            )
                        }
                        _ => {
                            rt.custom_perf.lighting_enabled = explicit_lighting.unwrap_or(true);
                            (PerformanceMode::Balanced, "Balanced")
                        }
                    };
                    rt.engine.set_performance_mode(mode);
                    rt.engine.settings_store.update_cascade(|c| {
                        c.system.performance_mode = canonical_label.to_string();
                    });
                } else if let Some(l) = explicit_lighting {
                    rt.custom_perf.lighting_enabled = l;
                    rt.custom_perf.preset_lighting_override = Some(l);
                }
                if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                    let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                }
                rt.save_persisted_state();
                let pm_map = rt.performance_mode_map();
                rpc_ok(
                    id,
                    json!({
                        "mode": pm_map["mode"],
                        "performance_mode": pm_map,
                        "target_fps": rt.engine.performance_mode.target_fps(),
                        "physics_hz": rt.engine.performance_mode.physics_hz(),
                        "max_tick_budget_ms": rt.engine.performance_mode.max_tick_budget_ms(),
                        "lighting_enabled": pm_map["lighting_enabled"],
                        "hardware_boost": pm_map["hardware_boost"],
                        "max_concurrency": rt.custom_perf.max_concurrency,
                        "custom_perf": rt.custom_perf,
                    }),
                )
            }

            // =====================================================================
            // View 7: Floating Multi-Shell Overlay UX, Click vs 5.0px Grab & Snooze
            // =====================================================================
            "ui.pointer_down" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                let x = params.get("x").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                let y = params.get("y").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                if !x.is_finite() || !y.is_finite() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "x and y must be finite numbers",
                    ));
                }
                if let Some(snap) = rt.engine.companions.iter().find(|c| c.companion_id == cid) {
                    let (sx, sy) = (snap.x, snap.y);
                    if let Some(sm) = rt.engine.ui_state_machines.get_mut(&cid) {
                        sm.shell_x = sx;
                        sm.shell_y = sy;
                    }
                    rt.last_pointer_sample.insert(cid, (sx, sy, Instant::now()));
                } else {
                    rt.last_pointer_sample.insert(cid, (x, y, Instant::now()));
                }
                if let Some(ig) = rt.engine.integrators.get_mut(&cid) {
                    ig.drag_history.clear();
                }
                if !rt.engine.snoozed_companions.contains(&cid) {
                    if let Some((act, _)) = rt.companion_actions.get(&cid) {
                        let al = act.to_ascii_lowercase();
                        if al.contains("walk")
                            || al.contains("run")
                            || al.contains("dash")
                            || al.contains("chase")
                        {
                            rt.companion_actions.remove(&cid);
                        }
                    }
                }
                rt.engine.handle_shell_pointer_down(cid, x, y);
                rpc_ok(id, json!({ "ok": true }))
            }

            "ui.pointer_move" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                let x = params.get("x").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                let y = params.get("y").and_then(|v| v.as_f64()).unwrap_or(0.0) as f32;
                if !x.is_finite() || !y.is_finite() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "x and y must be finite numbers",
                    ));
                }

                // Capture previous world position BEFORE handle_shell_pointer_move mutates snap.x/y!
                let prev_snap = rt
                    .engine
                    .companions
                    .iter()
                    .find(|c| c.companion_id == cid)
                    .map(|c| (c.x, c.y));

                let is_pinned = rt.engine.pinned_companions.contains(&cid);
                let was_snoozed = rt.engine.snoozed_companions.contains(&cid);
                rt.engine.handle_shell_pointer_move(cid, x, y);

                let (is_dragging, sm_x, sm_y) = rt
                    .engine
                    .ui_state_machines
                    .get(&cid)
                    .map(|s| (s.is_dragging, s.shell_x, s.shell_y))
                    .unwrap_or((false, x, y));

                let target_x = if is_pinned {
                    prev_snap.map(|(px, _)| px).unwrap_or(sm_x)
                } else {
                    params
                        .get("world_x")
                        .and_then(|v| v.as_f64())
                        .map(|v| v as f32)
                        .unwrap_or(sm_x)
                };
                let target_y = if is_pinned {
                    prev_snap.map(|(_, py)| py).unwrap_or(sm_y)
                } else {
                    params
                        .get("world_y")
                        .and_then(|v| v.as_f64())
                        .map(|v| v as f32)
                        .unwrap_or(sm_y)
                };

                if is_dragging {
                    // Tuck active speech modal on drag (preserving draft_text and unread_count without snooze penalty)
                    rt.companion_speeches.remove(&cid);
                    rt.engine.active_speeches.remove(&cid);
                    if was_snoozed && !is_pinned {
                        rt.companion_actions.remove(&cid);
                    }

                    if !is_pinned {
                        rt.engine.user_grab_start(cid, now_secs);
                        if let Some(shell_id) = rt.companion_shells.get(&cid).cloned() {
                            rt.engine.inbound_mcp.user_grab_start(&shell_id, now_secs);
                        }

                        let now_inst = Instant::now();
                        let (prev_x, prev_y, dt) = if let Some((px, py, t_prev)) =
                            rt.last_pointer_sample.get(&cid).copied()
                        {
                            let raw_dt = now_inst.duration_since(t_prev).as_secs_f32();
                            let safe_dt = if raw_dt < 0.002 {
                                1.0 / 60.0
                            } else {
                                raw_dt.min(0.20)
                            };
                            (px, py, safe_dt)
                        } else if let Some((px, py)) = prev_snap {
                            (px, py, 1.0 / 60.0)
                        } else {
                            (target_x, target_y, 1.0 / 60.0)
                        };

                        let vx = (target_x - prev_x) / dt;
                        let vy = (target_y - prev_y) / dt;
                        rt.last_pointer_sample
                            .insert(cid, (target_x, target_y, now_inst));

                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            snap.x = target_x;
                            snap.y = target_y;
                            snap.vx = vx;
                            snap.vy = vy;
                            snap.set_dragging(true);
                        }
                        if let Some(sm) = rt.engine.ui_state_machines.get_mut(&cid) {
                            sm.shell_x = target_x;
                            sm.shell_y = target_y;
                        }
                        if let Some(ig) = rt.engine.integrators.get_mut(&cid) {
                            ig.drag_history.push(vx, vy);
                        }
                        rt.engine.sync_snapshot_buffer();
                    }
                }
                rpc_ok(
                    id,
                    json!({
                        "is_dragging": is_dragging && !is_pinned,
                        "is_pinned": is_pinned,
                        "x": target_x,
                        "y": target_y,
                    }),
                )
            }

            "ui.pointer_up" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                let explicit_vx = params.get("vx").and_then(|v| v.as_f64()).map(|v| v as f32);
                let explicit_vy = params.get("vy").and_then(|v| v.as_f64()).map(|v| v as f32);
                let cancelled = params
                    .get("cancelled")
                    .and_then(|v| v.as_bool())
                    .unwrap_or(false);
                let is_pinned = rt.engine.pinned_companions.contains(&cid);
                let was_dragging = rt
                    .engine
                    .ui_state_machines
                    .get(&cid)
                    .map(|s| s.is_dragging)
                    .unwrap_or(false);
                let ev = rt.engine.handle_shell_pointer_up(cid, now_secs);
                rt.last_pointer_sample.remove(&cid);

                if ev == ShellUiEvent::CompanionWoken {
                    rt.companion_actions.remove(&cid);
                    rt.companion_speeches.remove(&cid);
                } else if matches!(ev, ShellUiEvent::SwitchedToTray | ShellUiEvent::UiClosed) {
                    rt.companion_speeches.remove(&cid);
                }

                if was_dragging && !is_pinned {
                    rt.engine.user_grab_end(cid);
                    if let Some(shell_id) = rt.companion_shells.get(&cid).cloned() {
                        rt.engine.inbound_mcp.user_grab_end(&shell_id);
                    }
                    if cancelled {
                        if let Some(ig) = rt.engine.integrators.get_mut(&cid) {
                            ig.drag_history.clear();
                        }
                        rt.engine.release_drag(cid, 0.0, 0.0);
                    } else {
                        let (hist_vx, hist_vy) = rt
                            .engine
                            .integrators
                            .get(&cid)
                            .map(|ig| ig.drag_history.average_velocity())
                            .unwrap_or((0.0, 0.0));
                        let fling_vx = match explicit_vx {
                            Some(v) if v.abs() > f32::EPSILON => v,
                            _ => hist_vx,
                        };
                        let fling_vy = match explicit_vy {
                            Some(v) if v.abs() > f32::EPSILON => v,
                            _ => hist_vy,
                        };
                        rt.engine.release_drag(cid, fling_vx, fling_vy);
                        rt.engine.apply_squash_impulse(cid, 0.22);
                    }
                }
                let ev_name = ev.as_str();
                let is_snoozed = rt.engine.snoozed_companions.contains(&cid);
                let sm = rt.engine.ui_state_machines.get(&cid);
                let expanded_mode = sm.and_then(|s| s.expanded_mode.clone());
                let zzz_ms = sm
                    .map(|s| s.snooze_zzz_remaining_ms(now_secs, is_snoozed))
                    .unwrap_or(0);
                rpc_ok(
                    id,
                    json!({
                        "event": ev_name,
                        "button_tray_open": sm.map(|s| s.button_tray_open).unwrap_or(false),
                        "expanded_panel_open": expanded_mode.is_some() || sm.map(|s| s.expanded_panel_open).unwrap_or(false),
                        "expanded_mode": expanded_mode,
                        "chat_open": sm.map(|s| s.bubble.chat_dialog_open).unwrap_or(false),
                        "message_modal_open": sm.map(|s| s.bubble.message_modal_open).unwrap_or(false),
                        "draft_text": sm.map(|s| s.draft_text.clone()).unwrap_or_default(),
                        "unread_count": sm.map(|s| s.bubble.unread_message_count).unwrap_or(0),
                        "bubble_visible": rt.engine.is_notification_bubble_visible(cid, now_secs),
                        "snooze_k": sm.map(|s| s.bubble.k).unwrap_or(0),
                        "snooze_until": sm.map(|s| s.bubble.snooze_until).unwrap_or(0.0),
                        "is_snoozed": is_snoozed,
                        "is_pinned": rt.engine.pinned_companions.contains(&cid),
                        "snooze_zzz_visible": is_snoozed && zzz_ms > 0,
                        "snooze_zzz_remaining_ms": zzz_ms,
                    }),
                )
            }

            "ui.companion_control" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                let command = params
                    .get("command")
                    .and_then(|v| v.as_str())
                    .unwrap_or("set_action");
                let mut transformed_to: Option<String> = None;

                match command {
                    "set_action" => {
                        let act = params
                            .get("action")
                            .or_else(|| params.get("action_id"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("idle");
                        let dur = params
                            .get("duration_secs")
                            .and_then(|v| v.as_f64())
                            .unwrap_or(5.0)
                            .clamp(0.5, 120.0);
                        rt.companion_actions
                            .insert(cid, (act.to_string(), now_secs + dur));
                        rt.engine.apply_action_visual_hook(cid, act);

                        let lower = act.to_ascii_lowercase();
                        let auto_morph = params
                            .get("auto_morph")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);
                        if lower == "gear_5_transform" && auto_morph {
                            if let Some(next_shell) = rt.engine.transform_gear5(cid) {
                                rt.companion_shells.insert(cid, next_shell.clone());
                                if !rt.engine.settings_store.cascade.do_not_disturb {
                                    if let Some((speech, _)) =
                                        rt.engine.active_speeches.get(&cid).cloned()
                                    {
                                        rt.companion_speeches.insert(cid, speech);
                                    }
                                }
                                transformed_to = Some(next_shell);
                            }
                        } else if (lower == "deploy_into_shell"
                            || lower == "deploy"
                            || lower == "enter_shell")
                            && auto_morph
                        {
                            let cur = rt
                                .companion_shells
                                .get(&cid)
                                .map(|s| s.as_str())
                                .unwrap_or("");
                            let cur_norm = rt.canonicalize_shell_id(cur);
                            if cur_norm == "ghostshell_ghost" || cur_norm.is_empty() {
                                if let Some(next_shell) =
                                    rt.engine.transform_ghostshell(cid, Some("ghostshell"))
                                {
                                    rt.companion_shells.insert(cid, next_shell.clone());
                                    if !rt.engine.settings_store.cascade.do_not_disturb {
                                        if let Some((speech, _)) =
                                            rt.engine.active_speeches.get(&cid).cloned()
                                        {
                                            rt.companion_speeches.insert(cid, speech);
                                        }
                                    }
                                    transformed_to = Some(next_shell);
                                }
                            }
                        } else if (lower == "eject_ghost" || lower == "eject") && auto_morph {
                            let cur = rt
                                .companion_shells
                                .get(&cid)
                                .map(|s| s.as_str())
                                .unwrap_or("");
                            let cur_norm = rt.canonicalize_shell_id(cur);
                            if cur_norm == "ghostshell" || cur_norm.is_empty() {
                                if let Some(next_shell) = rt
                                    .engine
                                    .transform_ghostshell(cid, Some("ghostshell_ghost"))
                                {
                                    rt.companion_shells.insert(cid, next_shell.clone());
                                    if !rt.engine.settings_store.cascade.do_not_disturb {
                                        if let Some((speech, _)) =
                                            rt.engine.active_speeches.get(&cid).cloned()
                                        {
                                            rt.companion_speeches.insert(cid, speech);
                                        }
                                    }
                                    transformed_to = Some(next_shell);
                                }
                            }
                        }

                        let min_x = rt.engine.bounds.min_x;
                        let max_x = rt.engine.bounds.max_x.max(rt.engine.width as f32);
                        let min_y = rt.engine.bounds.min_y;
                        let max_y = rt.engine.bounds.max_y.max(rt.engine.height as f32);
                        let mut applied_land_impulse = false;

                        if !(lower.contains("sleep") || lower.contains("snooze") || lower == "sit") {
                            rt.engine.snoozed_companions.remove(&cid);
                            rt.engine.pinned_companions.remove(&cid);
                        }

                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            if lower == "left_wall_climb" || lower == "climb_left_wall" {
                                snap.x = min_x;
                                snap.y = min_y + (max_y - min_y) * 0.65;
                                snap.vx = 0.0;
                                snap.vy = -85.0;
                                snap.set_facing_left(true);
                                snap.set_climbing(true);
                                snap.set_grounded(false);
                                snap.set_locomotion_state(LocomotionState::ClimbingWall);
                            } else if lower == "right_wall_climb" || lower == "climb_right_wall" {
                                snap.x = max_x;
                                snap.y = min_y + (max_y - min_y) * 0.65;
                                snap.vx = 0.0;
                                snap.vy = -85.0;
                                snap.set_facing_left(false);
                                snap.set_climbing(true);
                                snap.set_grounded(false);
                                snap.set_locomotion_state(LocomotionState::ClimbingWall);
                            } else if lower.contains("climbwall")
                                || lower.contains("grabwall")
                                || lower.contains("holdontowall")
                                || lower == "climb"
                            {
                                let on_left = (snap.x - min_x).abs() <= (max_x - snap.x).abs();
                                snap.x = if on_left { min_x } else { max_x };
                                snap.y = min_y + (max_y - min_y) * 0.65;
                                snap.vx = 0.0;
                                snap.vy = -85.0;
                                snap.set_facing_left(on_left);
                                snap.set_climbing(true);
                                snap.set_grounded(false);
                                snap.set_locomotion_state(LocomotionState::ClimbingWall);
                            } else if lower == "floor_crawl"
                                || lower == "crawl_floor"
                                || lower == "crawl"
                                || lower.contains("creep")
                                || lower.contains("crawl_left")
                                || lower.contains("crawl_right")
                            {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                if lower.contains("left") {
                                    snap.set_facing_left(true);
                                } else if lower.contains("right") {
                                    snap.set_facing_left(false);
                                }
                                snap.vx = if snap.is_facing_left() { -64.0 } else { 64.0 };
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::FloorCrawl);
                            } else if lower.contains("ceiling") {
                                snap.y = min_y;
                                snap.vy = 0.0;
                                if lower.contains("left") {
                                    snap.set_facing_left(true);
                                } else if lower.contains("right") {
                                    snap.set_facing_left(false);
                                }
                                snap.vx = if snap.is_facing_left() { -65.0 } else { 65.0 };
                                snap.set_climbing(true);
                                snap.set_grounded(false);
                                snap.set_locomotion_state(LocomotionState::CeilingCrawl);
                            } else if lower == "high_jump" || lower == "super_jump" {
                                snap.y = max_y;
                                snap.vx = if snap.is_facing_left() { -110.0 } else { 110.0 };
                                snap.vy = -860.0;
                                snap.set_grounded(false);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Jump);
                            } else if lower.contains("jump")
                                || lower.contains("flight")
                                || lower.contains("broom")
                                || lower.contains("firebolt")
                                || lower == "bajrang_dawn_punch"
                            {
                                snap.vx = if snap.is_facing_left() { -135.0 } else { 135.0 };
                                snap.vy = -440.0;
                                snap.set_grounded(false);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Jump);
                            } else if lower.contains("balloon")
                                || lower == "float_down"
                                || lower == "float"
                                || lower == "parachute"
                            {
                                snap.y = min_y + (max_y - min_y) * 0.12;
                                snap.vx = 0.0;
                                snap.vy = 20.0;
                                snap.set_grounded(false);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Balloon);
                            } else if lower == "fall" || lower == "drop" {
                                snap.y = min_y + (max_y - min_y) * 0.25;
                                snap.vx = 0.0;
                                snap.vy = 140.0;
                                snap.set_grounded(false);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Fall);
                            } else if lower == "land" || lower == "landing" {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Land);
                                applied_land_impulse = true;
                            } else if lower.contains("sit") {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Sitting);
                            } else if lower.contains("sleep")
                                || lower.contains("sprawl")
                                || lower.contains("snooze")
                                || lower.contains("liedown")
                            {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Sleeping);
                            } else if lower.contains("cheer") || lower == "celebrate" {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Cheer);
                            } else if lower == "meat_feast" || lower == "feast" || lower == "eat" {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::MeatFeast);
                            } else if lower == "walk_left" || lower == "move_left" {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.set_facing_left(true);
                                snap.vx = -132.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Walk);
                            } else if lower == "walk_right" || lower == "move_right" {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.set_facing_left(false);
                                snap.vx = 132.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Walk);
                            } else if lower == "run_left" || lower == "dash_left" {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.set_facing_left(true);
                                snap.vx = -225.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Run);
                            } else if lower == "run_right" || lower == "dash_right" {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.set_facing_left(false);
                                snap.vx = 225.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Run);
                            } else if lower.contains("run")
                                || lower.contains("dash")
                                || lower.contains("chase")
                            {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.vx = if snap.is_facing_left() { -225.0 } else { 225.0 };
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Run);
                            } else if lower.contains("walk") {
                                snap.y = max_y;
                                snap.vy = 0.0;
                                snap.vx = if snap.is_facing_left() { -132.0 } else { 132.0 };
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Walk);
                            } else if lower == "stand" || lower == "standup" || lower == "idle" {
                                snap.y = max_y;
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.set_grounded(true);
                                snap.set_climbing(false);
                                snap.set_locomotion_state(LocomotionState::Idle);
                            }
                        }
                        if applied_land_impulse {
                            rt.engine.apply_squash_impulse(cid, 0.45);
                        }
                        if let Some(integrator) = rt.engine.integrators.get_mut(&cid) {
                            integrator.desync.reset_with_range((dur as f32, (dur + 1.5) as f32));
                        }
                        rt.engine.sync_snapshot_buffer();
                    }
                    "transform_gear5" => {
                        let req_target = params
                            .get("target_shell_id")
                            .and_then(|v| v.as_str())
                            .map(|s| rt.canonicalize_shell_id(s));
                        let cur_shell = rt.companion_shells.get(&cid).cloned();
                        let cur_norm = cur_shell.as_deref().map(|s| rt.canonicalize_shell_id(s));

                        let is_ghost_morph = cur_norm.as_deref() == Some("ghostshell")
                            || cur_norm.as_deref() == Some("ghostshell_ghost")
                            || req_target.as_deref() == Some("ghostshell")
                            || req_target.as_deref() == Some("ghostshell_ghost");

                        if is_ghost_morph {
                            if let (Some(ref want), Some(ref cur_n)) = (&req_target, &cur_norm) {
                                if want == cur_n {
                                    let act = if want == "ghostshell" {
                                        "deploy_into_shell"
                                    } else {
                                        "eject_ghost"
                                    };
                                    rt.companion_actions
                                        .insert(cid, (act.to_string(), now_secs + 3.0));
                                    rt.engine.apply_action_visual_hook(cid, act);
                                    transformed_to = cur_shell;
                                }
                            }
                            if transformed_to.is_none() {
                                if let Some(next_shell) =
                                    rt.engine.transform_ghostshell(cid, req_target.as_deref())
                                {
                                    rt.companion_shells.insert(cid, next_shell.clone());
                                    let act = if next_shell == "ghostshell" {
                                        "deploy_into_shell"
                                    } else {
                                        "eject_ghost"
                                    };
                                    rt.companion_actions
                                        .insert(cid, (act.to_string(), now_secs + 3.0));
                                    if !rt.engine.settings_store.cascade.do_not_disturb {
                                        if let Some((speech, _)) =
                                            rt.engine.active_speeches.get(&cid).cloned()
                                        {
                                            rt.companion_speeches.insert(cid, speech);
                                        }
                                    }
                                    transformed_to = Some(next_shell);
                                }
                            }
                        } else {
                            if let (Some(ref want), Some(ref cur)) = (&req_target, &cur_shell) {
                                if want == cur {
                                    rt.companion_actions.insert(
                                        cid,
                                        ("gear_5_transform".to_string(), now_secs + 3.0),
                                    );
                                    transformed_to = Some(cur.clone());
                                }
                            }
                            if transformed_to.is_none() {
                                if let Some(next_shell) = rt.engine.transform_gear5(cid) {
                                    rt.companion_shells.insert(cid, next_shell.clone());
                                    rt.companion_actions.insert(
                                        cid,
                                        ("gear_5_transform".to_string(), now_secs + 3.0),
                                    );
                                    if !rt.engine.settings_store.cascade.do_not_disturb {
                                        if let Some((speech, _)) =
                                            rt.engine.active_speeches.get(&cid).cloned()
                                        {
                                            rt.companion_speeches.insert(cid, speech);
                                        }
                                    }
                                    transformed_to = Some(next_shell);
                                }
                            }
                        }
                    }
                    "transform_ghostshell" | "deploy_into_shell" | "eject_ghost" => {
                        let req_target = match command {
                            "deploy_into_shell" => Some("ghostshell".to_string()),
                            "eject_ghost" => Some("ghostshell_ghost".to_string()),
                            _ => params
                                .get("target_shell_id")
                                .and_then(|v| v.as_str())
                                .map(|s| rt.canonicalize_shell_id(s)),
                        };
                        let cur_shell = rt.companion_shells.get(&cid).cloned();
                        let cur_norm = cur_shell.as_deref().map(|s| rt.canonicalize_shell_id(s));
                        if let (Some(ref want), Some(ref cur_n)) = (&req_target, &cur_norm) {
                            if want == cur_n {
                                let act = if want == "ghostshell" {
                                    "deploy_into_shell"
                                } else {
                                    "eject_ghost"
                                };
                                rt.companion_actions
                                    .insert(cid, (act.to_string(), now_secs + 3.0));
                                rt.engine.apply_action_visual_hook(cid, act);
                                transformed_to = cur_shell;
                            }
                        }
                        if transformed_to.is_none() {
                            if let Some(next_shell) =
                                rt.engine.transform_ghostshell(cid, req_target.as_deref())
                            {
                                rt.companion_shells.insert(cid, next_shell.clone());
                                let act = if next_shell == "ghostshell" {
                                    "deploy_into_shell"
                                } else {
                                    "eject_ghost"
                                };
                                rt.companion_actions
                                    .insert(cid, (act.to_string(), now_secs + 3.0));
                                if !rt.engine.settings_store.cascade.do_not_disturb {
                                    if let Some((speech, _)) =
                                        rt.engine.active_speeches.get(&cid).cloned()
                                    {
                                        rt.companion_speeches.insert(cid, speech);
                                    }
                                }
                                transformed_to = Some(next_shell);
                            }
                        }
                    }
                    "set_scale" | "set_size" => {
                        let scale = params
                            .get("scale")
                            .or_else(|| params.get("size_scale"))
                            .and_then(|v| v.as_f64())
                            .unwrap_or(1.0) as f32;
                        let clamped = rt.engine.set_companion_size_scale(cid, scale);
                        let is_set_size = command == "set_size";
                        let persist_per_shell = params
                            .get("persist_per_shell")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false);
                        if is_set_size || persist_per_shell {
                            let is_main = rt
                                .engine
                                .companions
                                .first()
                                .map(|c| c.companion_id == cid)
                                .unwrap_or(cid == 1);
                            if let Some(sid) = rt.companion_shells.get(&cid).cloned() {
                                let norm = rt.canonicalize_shell_id(&sid);
                                rt.engine.settings_store.update_cascade(|c| {
                                    if is_set_size && is_main && !persist_per_shell {
                                        c.primary_size_scale = clamped;
                                    } else {
                                        c.per_shell_size_scales.insert(norm, clamped);
                                    }
                                });
                                if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                                    let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                                }
                                rt.save_persisted_state();
                            }
                        }
                    }
                    "toggle_lighting" | "toggle_shell_lighting" => {
                        let sid = rt
                            .companion_shells
                            .get(&cid)
                            .cloned()
                            .unwrap_or_else(|| "antigravity".to_string());
                        let norm = rt.canonicalize_shell_id(&sid);
                        let global_lighting = rt.is_global_lighting_enabled();
                        let next_enabled = params
                            .get("enabled")
                            .and_then(|v| v.as_bool())
                            .unwrap_or_else(|| {
                                !rt.engine
                                    .settings_store
                                    .cascade
                                    .resolve_shell_lighting(&norm, global_lighting)
                            });
                        rt.engine.settings_store.update_cascade(|c| {
                            c.per_shell_lighting_overrides.insert(norm, next_enabled);
                        });
                        if let Some(path) = rt.engine.settings_store.storage_path.clone() {
                            let _ = rt.engine.settings_store.flush_atomic_to_path(&path);
                        }
                        rt.save_persisted_state();
                    }
                    "wake" => {
                        rt.engine.snoozed_companions.remove(&cid);
                        rt.engine.pinned_companions.remove(&cid);
                        rt.companion_actions.remove(&cid);
                        rt.companion_speeches.remove(&cid);
                        rt.engine.active_speeches.remove(&cid);
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.snooze_zzz_until = 0.0;
                            sm.close_all_ui_silent();
                        }
                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            snap.is_climbing = 0;
                            snap.is_grounded = 1;
                            snap.locomotion_state = 0;
                        }
                        rt.engine.apply_squash_impulse(cid, 0.18);
                        rt.engine.sync_snapshot_buffer();
                    }
                    "tickle" => {
                        rt.engine.snoozed_companions.remove(&cid);
                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            snap.vy = -260.0;
                            snap.is_grounded = 0;
                            snap.set_locomotion_state(LocomotionState::Jump);
                        }
                        rt.companion_actions
                            .insert(cid, ("Cheer".to_string(), now_secs + 2.4));
                        if !rt.engine.settings_store.cascade.do_not_disturb {
                            let sid = rt
                                .companion_shells
                                .get(&cid)
                                .cloned()
                                .unwrap_or_else(|| "aria".to_string());
                            let tickle_line = rt
                                .engine
                                .get_shell(&sid)
                                .map(|sh| sh.quote.clone())
                                .unwrap_or_else(|| "Hehe, that tickles!".to_string());
                            rt.companion_speeches.insert(cid, tickle_line);
                        }
                        rt.engine.apply_squash_impulse(cid, 0.26);
                        rt.engine.sync_snapshot_buffer();
                    }
                    "drop_item" => {
                        let (item_type_u8, _) =
                            if let Some(num) = params.get("item_type").and_then(|v| v.as_u64()) {
                                match num {
                                    0 => (0, "coin"),
                                    1 => (1, "meat"),
                                    _ => (2, "food"),
                                }
                            } else {
                                match params
                                    .get("item_type")
                                    .and_then(|v| v.as_str())
                                    .unwrap_or("meat")
                                    .to_ascii_lowercase()
                                    .as_str()
                                {
                                    "coin" => (0, "coin"),
                                    "meat" => (1, "meat"),
                                    _ => (2, "food"),
                                }
                            };
                        let (def_x, def_y) = rt
                            .engine
                            .companions
                            .iter()
                            .find(|c| c.companion_id == cid)
                            .map(|c| (c.x, (c.y - 120.0).max(80.0)))
                            .unwrap_or((480.0, 160.0));
                        let x = params
                            .get("x")
                            .and_then(|v| v.as_f64())
                            .map(|v| v as f32)
                            .unwrap_or(def_x);
                        let y = params
                            .get("y")
                            .and_then(|v| v.as_f64())
                            .map(|v| v as f32)
                            .unwrap_or(def_y);
                        let iid = rt.next_item_id;
                        rt.next_item_id += 1;
                        rt.engine.spawn_item(iid, item_type_u8, x, y);
                    }
                    "dismiss" | "despawn" => {
                        rt.engine.despawn_companion(cid);
                        rt.companion_shells.remove(&cid);
                        rt.companion_speeches.remove(&cid);
                        rt.companion_actions.remove(&cid);
                        rt.last_pointer_sample.remove(&cid);
                        rt.conversation_turns.remove(&cid);
                        rt.save_persisted_state();
                        return Some(rpc_ok(
                            id,
                            json!({
                                "ok": true,
                                "companion_id": cid,
                                "dismissed": true,
                            }),
                        ));
                    }
                    "center" => {
                        let cx = (rt.engine.width as f32 * 0.5).max(80.0);
                        let cy = (rt.engine.height as f32 - 64.0).max(120.0);
                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            snap.x = cx;
                            snap.y = cy;
                            snap.vx = 0.0;
                            snap.vy = 0.0;
                            snap.is_grounded = 1;
                            snap.is_climbing = 0;
                            snap.locomotion_state = 0;
                        }
                        if let Some(sm) = rt.engine.ui_state_machines.get_mut(&cid) {
                            sm.shell_x = cx;
                            sm.shell_y = cy;
                        }
                        rt.engine.apply_squash_impulse(cid, 0.20);
                        rt.engine.sync_snapshot_buffer();
                    }
                    "pin" => {
                        let pinned = params
                            .get("pinned")
                            .and_then(|v| v.as_bool())
                            .unwrap_or_else(|| !rt.engine.pinned_companions.contains(&cid));
                        if pinned {
                            rt.engine.pinned_companions.insert(cid);
                        } else {
                            rt.engine.pinned_companions.remove(&cid);
                        }
                        if let Some(snap) = rt
                            .engine
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == cid)
                        {
                            snap.vx = 0.0;
                            snap.vy = 0.0;
                            snap.locomotion_state = if pinned {
                                LocomotionState::Sitting as u8
                            } else {
                                LocomotionState::Idle as u8
                            };
                        }
                        if pinned {
                            rt.companion_actions
                                .insert(cid, ("Sit".to_string(), now_secs + 3600.0));
                        } else {
                            rt.companion_actions.remove(&cid);
                        }
                        rt.engine.sync_snapshot_buffer();
                    }
                    "snooze" => {
                        let sleeping = params
                            .get("enabled")
                            .or_else(|| params.get("snoozed"))
                            .or_else(|| params.get("sleeping"))
                            .and_then(|v| v.as_bool())
                            .unwrap_or_else(|| !rt.engine.snoozed_companions.contains(&cid));
                        if sleeping {
                            rt.engine.snoozed_companions.insert(cid);
                            let is_pinned = rt.engine.pinned_companions.contains(&cid);
                            let floor_y = rt.engine.bounds.max_y.max(rt.engine.height as f32);
                            let mut landed_pos = None;
                            if let Some(snap) = rt
                                .engine
                                .companions
                                .iter_mut()
                                .find(|c| c.companion_id == cid)
                            {
                                if !is_pinned {
                                    snap.is_climbing = 0;
                                    snap.is_grounded = 1;
                                    snap.y = floor_y;
                                    snap.contact_shadow_y = floor_y;
                                }
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.locomotion_state = LocomotionState::Sleeping as u8;
                                landed_pos = Some((snap.x, snap.y));
                            }
                            rt.companion_speeches.remove(&cid);
                            rt.engine.active_speeches.remove(&cid);
                            {
                                let sm = rt.ensure_ui_state_machine(cid);
                                sm.close_all_ui_silent();
                                sm.is_hovered = false;
                                sm.is_notif_hovered = false;
                                sm.bubble.clear_all();
                                sm.pending_unread_messages.clear();
                                sm.snooze_zzz_until = now_secs + 4.8;
                                if let Some((lx, ly)) = landed_pos {
                                    sm.shell_x = lx;
                                    sm.shell_y = ly;
                                }
                            }
                            rt.companion_actions
                                .insert(cid, ("Sprawl".to_string(), now_secs + 3600.0));
                        } else {
                            rt.engine.snoozed_companions.remove(&cid);
                            rt.engine.pinned_companions.remove(&cid);
                            rt.companion_actions.remove(&cid);
                            rt.companion_speeches.remove(&cid);
                            rt.engine.active_speeches.remove(&cid);
                            {
                                let sm = rt.ensure_ui_state_machine(cid);
                                sm.snooze_zzz_until = 0.0;
                                sm.close_all_ui_silent();
                            }
                            if let Some(snap) = rt
                                .engine
                                .companions
                                .iter_mut()
                                .find(|c| c.companion_id == cid)
                            {
                                snap.vx = 0.0;
                                snap.vy = 0.0;
                                snap.is_climbing = 0;
                                snap.is_grounded = 1;
                                snap.locomotion_state = 0;
                            }
                        }
                        rt.engine.sync_snapshot_buffer();
                    }
                    "set_expanded_mode" => {
                        let mode_opt = params
                            .get("mode")
                            .and_then(|v| v.as_str())
                            .map(str::trim)
                            .filter(|s| !s.is_empty())
                            .map(|m| {
                                if m.eq_ignore_ascii_case("controls") {
                                    "settings".to_string()
                                } else {
                                    m.to_ascii_lowercase()
                                }
                            });
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.set_expanded_mode(mode_opt.as_deref());
                            sm.button_tray_open = true;
                            sm.bubble.chat_dialog_open = false;
                        }
                        rt.engine.halt_companion_locomotion(cid);
                    }
                    "set_expanded_panel" => {
                        let open = params
                            .get("open")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false);
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.set_expanded_mode(if open { Some("settings") } else { None });
                            if open {
                                sm.button_tray_open = true;
                                sm.bubble.chat_dialog_open = false;
                            }
                        }
                        if open {
                            rt.engine.halt_companion_locomotion(cid);
                        }
                    }
                    "open_reply" | "open_chat" => {
                        let open = params.get("open").and_then(|v| v.as_bool()).unwrap_or(true);
                        let mut promoted = None;
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            if open {
                                sm.bubble.chat_dialog_open = true;
                                sm.bubble.message_modal_open = true;
                                sm.button_tray_open = false;
                                sm.set_expanded_mode(None);
                                promoted = sm.pending_unread_messages.pop();
                                sm.pending_unread_messages.clear();
                                sm.bubble.unread_message_count = 0;
                                sm.bubble.ignored_autonomous_count = 0;
                                sm.bubble.k = 0;
                                sm.bubble.snooze_until = 0.0;
                                sm.bubble.ambient_needs_anchor = false;
                            } else {
                                sm.bubble.chat_dialog_open = false;
                            }
                        }
                        if open {
                            rt.engine.halt_companion_locomotion(cid);
                        }
                        if let Some(msg) = promoted {
                            rt.companion_speeches.insert(cid, msg);
                        }
                    }
                    "close_chat" => {
                        let sm = rt.ensure_ui_state_machine(cid);
                        sm.bubble.chat_dialog_open = false;
                    }
                    "close_message" => {
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.bubble.message_modal_open = false;
                            sm.bubble.chat_dialog_open = false;
                        }
                        rt.companion_speeches.remove(&cid);
                        rt.engine.active_speeches.remove(&cid);
                    }
                    "set_draft" => {
                        let text = params
                            .get("text")
                            .or_else(|| params.get("draft_text"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("");
                        let sm = rt.ensure_ui_state_machine(cid);
                        sm.draft_text = text.to_string();
                    }
                    "set_hovered" | "hover_shell" => {
                        let hovered = params
                            .get("hovered")
                            .or_else(|| params.get("enabled"))
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);
                        let is_snoozed = rt.engine.snoozed_companions.contains(&cid);
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.is_hovered = hovered && !is_snoozed;
                        }
                        if hovered && !is_snoozed {
                            rt.engine.halt_companion_locomotion(cid);
                            if let Some((act, _)) = rt.companion_actions.get(&cid) {
                                let al = act.to_ascii_lowercase();
                                if al.contains("walk")
                                    || al.contains("run")
                                    || al.contains("dash")
                                    || al.contains("chase")
                                {
                                    rt.companion_actions.remove(&cid);
                                }
                            }
                        }
                    }
                    "hover_notif" => {
                        let hovered = params
                            .get("hovered")
                            .or_else(|| params.get("enabled"))
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);
                        let is_snoozed = rt.engine.snoozed_companions.contains(&cid);
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            sm.is_notif_hovered = hovered && !is_snoozed;
                            sm.bubble.apply_hover_grace(hovered, now_secs, is_snoozed);
                        }
                        if hovered && !is_snoozed {
                            rt.engine.halt_companion_locomotion(cid);
                            if let Some((act, _)) = rt.companion_actions.get(&cid) {
                                let al = act.to_ascii_lowercase();
                                if al.contains("walk")
                                    || al.contains("run")
                                    || al.contains("dash")
                                    || al.contains("chase")
                                {
                                    rt.companion_actions.remove(&cid);
                                }
                            }
                        }
                    }
                    "close_ui" => {
                        {
                            let sm = rt.ensure_ui_state_machine(cid);
                            let had_ui = sm.button_tray_open
                                || sm.expanded_panel_open
                                || sm.expanded_mode.is_some()
                                || sm.bubble.chat_dialog_open
                                || sm.bubble.message_modal_open;
                            sm.close_all_ui_silent();
                            if had_ui {
                                sm.bubble.trigger_unaddressed_snooze(now_secs);
                            }
                        }
                        rt.companion_speeches.remove(&cid);
                        rt.engine.active_speeches.remove(&cid);
                    }
                    _ => {}
                }

                let is_snoozed = rt.engine.snoozed_companions.contains(&cid);
                let sm = rt.engine.ui_state_machines.get(&cid);
                let expanded_mode = sm.and_then(|s| s.expanded_mode.clone());
                let zzz_ms = sm
                    .map(|s| s.snooze_zzz_remaining_ms(now_secs, is_snoozed))
                    .unwrap_or(0);
                let cur_shell_id = rt
                    .companion_shells
                    .get(&cid)
                    .cloned()
                    .unwrap_or_else(|| "aria".to_string());
                let global_lighting = rt.is_global_lighting_enabled();
                let cur_lighting = rt
                    .engine
                    .settings_store
                    .cascade
                    .resolve_shell_lighting(&cur_shell_id, global_lighting);
                let cur_speech = if is_snoozed {
                    None
                } else {
                    rt.companion_speeches
                        .get(&cid)
                        .cloned()
                        .or_else(|| {
                            rt.engine
                                .active_speeches
                                .get(&cid)
                                .map(|(line, _)| line.clone())
                        })
                        .map(|s| sanitize_speech_text(&s))
                        .filter(|s| !s.is_empty())
                };
                let cur_action = rt
                    .companion_actions
                    .get(&cid)
                    .and_then(|(act, exp)| {
                        if now_secs < *exp {
                            Some(act.clone())
                        } else {
                            None
                        }
                    })
                    .or_else(|| {
                        rt.engine
                            .active_actions
                            .get(&cid)
                            .map(|(act, _)| act.clone())
                    })
                    .unwrap_or_else(|| "Stand".to_string());
                rpc_ok(
                    id,
                    json!({
                        "ok": true,
                        "companion_id": cid,
                        "shell_id": rt.companion_shells.get(&cid).cloned(),
                        "transformed_to": transformed_to,
                        "size_scale": rt.engine.resolve_companion_size_scale(cid),
                        "is_pinned": rt.engine.pinned_companions.contains(&cid),
                        "is_snoozed": is_snoozed,
                        "snooze_zzz_visible": is_snoozed && zzz_ms > 0,
                        "snooze_zzz_remaining_ms": zzz_ms,
                        "lighting_enabled": cur_lighting,
                        "active_speech": cur_speech,
                        "speech": cur_speech,
                        "action": cur_action,
                        "button_tray_open": sm.map(|s| s.button_tray_open).unwrap_or(false),
                        "expanded_panel_open": expanded_mode.is_some() || sm.map(|s| s.expanded_panel_open).unwrap_or(false),
                        "expanded_mode": expanded_mode,
                        "chat_open": sm.map(|s| s.bubble.chat_dialog_open).unwrap_or(false),
                        "message_modal_open": sm.map(|s| s.bubble.message_modal_open).unwrap_or(false),
                        "draft_text": sm.map(|s| s.draft_text.clone()).unwrap_or_default(),
                        "unread_count": sm.map(|s| s.bubble.unread_message_count).unwrap_or(0),
                        "bubble_visible": rt.engine.is_notification_bubble_visible(cid, now_secs),
                        "snooze_k": sm.map(|s| s.bubble.k).unwrap_or(0),
                        "snooze_until": sm.map(|s| s.bubble.snooze_until).unwrap_or(0.0),
                    }),
                )
            }

            "ui.bubble_click" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                if rt.engine.settings_store.cascade.do_not_disturb
                    || rt.engine.snoozed_companions.contains(&cid)
                {
                    return Some(rpc_ok(
                        id,
                        json!({
                            "message_opened": false,
                            "chat_opened": false,
                            "message_modal_open": false,
                            "chat_open": false,
                            "unread_count": 0,
                            "bubble_visible": false,
                            "speech": Value::Null,
                        }),
                    ));
                }
                let res = rt.engine.handle_notification_bubble_click(cid);
                let opened = res == BubbleClickResult::MessageOpenedAndAddressed;
                if opened {
                    let mut promoted = None;
                    if let Some(sm) = rt.engine.ui_state_machines.get_mut(&cid) {
                        promoted = sm.pending_unread_messages.pop();
                        sm.pending_unread_messages.clear();
                        sm.button_tray_open = false;
                        sm.set_expanded_mode(None);
                    }
                    rt.engine.halt_companion_locomotion(cid);
                    if let Some(msg) = promoted {
                        rt.companion_speeches.insert(cid, msg);
                    }
                }
                let sm = rt.engine.ui_state_machines.get(&cid);
                let cur_speech = rt.companion_speeches.get(&cid).cloned();
                rpc_ok(
                    id,
                    json!({
                        "message_opened": opened,
                        "chat_opened": false,
                        "message_modal_open": sm.map(|s| s.bubble.message_modal_open).unwrap_or(opened),
                        "chat_open": sm.map(|s| s.bubble.chat_dialog_open).unwrap_or(false),
                        "unread_count": sm.map(|s| s.bubble.unread_message_count).unwrap_or(0),
                        "bubble_visible": rt.engine.is_notification_bubble_visible(cid, now_secs),
                        "speech": cur_speech,
                    }),
                )
            }

            "ui.push_message" => {
                let cid = params
                    .get("companion_id")
                    .and_then(|v| v.as_u64())
                    .unwrap_or(1) as u32;
                if rt.engine.settings_store.cascade.do_not_disturb
                    || rt.engine.snoozed_companions.contains(&cid)
                {
                    rt.companion_speeches.remove(&cid);
                    rt.engine.active_speeches.remove(&cid);
                    return Some(rpc_ok(
                        id,
                        json!({
                            "unread_count": 0,
                            "chat_open": false,
                            "message_modal_open": false,
                            "bubble_visible": false,
                            "speech": Value::Null,
                        }),
                    ));
                }
                let msg_opt = params
                    .get("message")
                    .or_else(|| params.get("text"))
                    .and_then(|v| v.as_str())
                    .map(sanitize_speech_text)
                    .filter(|s| !s.is_empty());
                let is_main = rt
                    .engine
                    .companions
                    .first()
                    .map(|c| c.companion_id == cid)
                    .unwrap_or(cid == 1);
                let shell_id = rt
                    .companion_shells
                    .get(&cid)
                    .cloned()
                    .unwrap_or_else(|| "antigravity".to_string());
                let eff_dm = rt
                    .engine
                    .resolve_companion_settings(&shell_id, is_main)
                    .chat_display_mode;

                let chat_currently_open = {
                    let sm = rt.ensure_ui_state_machine(cid);
                    sm.bubble.chat_dialog_open
                };
                if eff_dm == ChatDisplayMode::HideChatBubble && !chat_currently_open {
                    rt.companion_speeches.remove(&cid);
                    rt.engine.active_speeches.remove(&cid);
                    let sm = rt.ensure_ui_state_machine(cid);
                    sm.pending_unread_messages.clear();
                    sm.bubble.unread_message_count = 0;
                    sm.bubble.message_modal_open = false;
                    sm.bubble.k = 0;
                    sm.bubble.snooze_until = 0.0;
                    sm.bubble.ambient_needs_anchor = false;
                    return Some(rpc_ok(
                        id,
                        json!({
                            "unread_count": 0,
                            "chat_open": false,
                            "message_modal_open": false,
                            "bubble_visible": false,
                            "speech": Value::Null,
                        }),
                    ));
                }

                let show_immediately = {
                    let sm = rt.ensure_ui_state_machine(cid);
                    sm.bubble.chat_dialog_open
                        || sm.auto_open_chat_on_unread
                        || eff_dm == ChatDisplayMode::ShowChatMessage
                };

                if show_immediately {
                    if let Some(msg) = msg_opt {
                        rt.companion_speeches.insert(cid, msg);
                    }
                    let sm = rt.ensure_ui_state_machine(cid);
                    sm.bubble.message_modal_open = true;
                    sm.pending_unread_messages.clear();
                    sm.bubble.unread_message_count = 0;
                    sm.bubble.k = 0;
                    sm.bubble.snooze_until = 0.0;
                    sm.bubble.ambient_needs_anchor = false;
                } else {
                    let modal_currently_open = {
                        let sm = rt.ensure_ui_state_machine(cid);
                        if let Some(msg) = msg_opt {
                            while sm.pending_unread_messages.len() >= 2 {
                                sm.pending_unread_messages.remove(0);
                            }
                            sm.pending_unread_messages.push(msg);
                        }
                        sm.bubble.push_incoming_message_at(now_secs);
                        sm.bubble.message_modal_open
                    };
                    if !modal_currently_open {
                        rt.companion_speeches.remove(&cid);
                        rt.engine.active_speeches.remove(&cid);
                    }
                }

                let sm = rt.engine.ui_state_machines.get(&cid);
                let unread = sm.map(|s| s.bubble.unread_message_count).unwrap_or(0);
                let chat_open = sm.map(|s| s.bubble.chat_dialog_open).unwrap_or(false);
                let message_modal_open = sm.map(|s| s.bubble.message_modal_open).unwrap_or(false);
                let cur_speech = rt.companion_speeches.get(&cid).cloned();
                rpc_ok(
                    id,
                    json!({
                        "unread_count": unread,
                        "chat_open": chat_open,
                        "message_modal_open": message_modal_open,
                        "bubble_visible": rt.engine.is_notification_bubble_visible(cid, now_secs),
                        "speech": cur_speech,
                    }),
                )
            }

            "ui.multimodal" => {
                let action = params
                    .get("action")
                    .and_then(|v| v.as_str())
                    .unwrap_or("status");
                match action {
                    "mic_toggle" => {
                        let next = if let Some(explicit) =
                            params.get("listening").and_then(|v| v.as_bool())
                        {
                            if explicit {
                                MicPortState::Listening
                            } else {
                                MicPortState::Idle
                            }
                        } else {
                            match rt.engine.get_mic_state() {
                                MicPortState::Idle => MicPortState::Listening,
                                MicPortState::Listening => MicPortState::Idle,
                                MicPortState::Recording => MicPortState::Idle,
                                MicPortState::Transcribed { .. } => MicPortState::Listening,
                                MicPortState::Muted => MicPortState::Listening,
                            }
                        };
                        rt.engine.set_mic_state(next);
                    }
                    "mic_set" => {
                        let listening = params
                            .get("listening")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(false);
                        rt.engine.set_mic_state(if listening {
                            MicPortState::Listening
                        } else {
                            MicPortState::Idle
                        });
                    }
                    "mic_transcribed" | "mic_transcribe" => {
                        let text = params
                            .get("text")
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .to_string();
                        rt.engine.set_mic_state(MicPortState::Transcribed { text });
                    }
                    "attach_file" => {
                        let fname = params
                            .get("filename")
                            .or_else(|| params.get("file_name"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("capture.png");
                        let mime = params
                            .get("mime_type")
                            .and_then(|v| v.as_str())
                            .unwrap_or("image/png");
                        let size = params
                            .get("byte_size")
                            .or_else(|| params.get("size_bytes"))
                            .and_then(|v| v.as_u64())
                            .unwrap_or(4096) as usize;
                        let preview = params
                            .get("preview_base64")
                            .or_else(|| params.get("base64"))
                            .and_then(|v| v.as_str())
                            .map(|s| sanitize_base64_payload(s, 1_048_576));
                        let att_id =
                            format!("att_{}", rt.engine.multimodal_hub.attachments.len() + 1);
                        rt.engine.multimodal_hub.add_attachment(AttachmentPort {
                            file_id: att_id,
                            filename: fname.to_string(),
                            mime_type: mime.to_string(),
                            byte_size: size,
                            data_preview: preview,
                        });
                    }
                    "screenshot" | "capture_screenshot" => {
                        let next_id = (rt.engine.multimodal_hub.screenshots.len() + 1) as u64;
                        let w = params
                            .get("width")
                            .and_then(|v| v.as_u64())
                            .unwrap_or(rt.engine.width as u64)
                            as u32;
                        let h = params
                            .get("height")
                            .and_then(|v| v.as_u64())
                            .unwrap_or(rt.engine.height as u64)
                            as u32;
                        let b64 = params
                            .get("base64_jpeg")
                            .or_else(|| params.get("data_url"))
                            .and_then(|v| v.as_str())
                            .map(|s| sanitize_base64_payload(s, 1_048_576));
                        rt.engine.multimodal_hub.record_screenshot(
                            next_id,
                            now_secs,
                            w,
                            h,
                            [0.0, 0.0, w as f32, h as f32],
                            b64,
                        );
                    }
                    "screen_recording" | "record_screen" => {
                        let next_id = (rt.engine.multimodal_hub.recordings.len() + 1) as u64;
                        let dur = params
                            .get("duration_secs")
                            .and_then(|v| v.as_f64())
                            .unwrap_or(5.0) as f32;
                        let bytes_len = params
                            .get("byte_size")
                            .or_else(|| params.get("bytes_len"))
                            .and_then(|v| v.as_u64())
                            .unwrap_or(192_000) as usize;
                        rt.engine
                            .multimodal_hub
                            .record_audio(next_id, dur, 48_000, 2, bytes_len);
                    }
                    "live_screenshare" | "screenshare_frame" => {
                        let active = params
                            .get("active")
                            .and_then(|v| v.as_bool())
                            .unwrap_or(true);
                        let stream_id = params
                            .get("stream_id")
                            .and_then(|v| v.as_str())
                            .unwrap_or("display_primary");
                        let fps = params.get("fps").and_then(|v| v.as_u64()).unwrap_or(30) as u32;
                        rt.engine
                            .multimodal_hub
                            .set_screenshare(stream_id, 0, fps, active);
                        if let Some(frame_b64) = params
                            .get("base64_jpeg")
                            .or_else(|| params.get("frame_base64"))
                            .and_then(|v| v.as_str())
                            .filter(|s| !s.is_empty())
                        {
                            let next_id = (rt.engine.multimodal_hub.screenshots.len() + 1) as u64;
                            let w = params
                                .get("width")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(rt.engine.width as u64)
                                as u32;
                            let h = params
                                .get("height")
                                .and_then(|v| v.as_u64())
                                .unwrap_or(rt.engine.height as u64)
                                as u32;
                            rt.engine.multimodal_hub.record_screenshot(
                                next_id,
                                now_secs,
                                w,
                                h,
                                [0.0, 0.0, w as f32, h as f32],
                                Some(sanitize_base64_payload(frame_b64, 1_048_576)),
                            );
                        }
                    }
                    _ => {}
                }
                rpc_ok(
                    id,
                    json!({
                        "mic_state": rt.engine.get_mic_state(),
                        "attachments_count": rt.engine.multimodal_hub.attachments.len(),
                        "screenshots_count": rt.engine.multimodal_hub.screenshots.len(),
                        "recordings_count": rt.engine.multimodal_hub.recordings.len(),
                        "screenshare": rt.engine.multimodal_hub.screenshare,
                    }),
                )
            }

            _ => return None,
        };
        Some(resp)
    }
}
