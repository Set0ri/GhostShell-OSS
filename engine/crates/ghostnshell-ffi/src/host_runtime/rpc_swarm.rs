//! View 4 (`swarm.*`), Foveated Perception Leaderboard & Custom Behavior Rules (`rpc_swarm.rs`).

use std::collections::HashMap;

use serde_json::{json, Value};

use ghostnshell_persistence::ring_buffer::EngineEvent;
use ghostnshell_swarm::{
    BehaviorAction, BehaviorTrigger, CharacterSubsetEngine, CustomBehaviorRule, RuleTarget,
    SwarmFoveatedTier, ORBI_TWINS, STRAW_HAT_CREW, VANGUARD_SQUAD,
};

use super::{rpc_ok, rpc_typed_err, HostRuntime, RpcErrorCode, ScuffleStats};

impl HostRuntime {
    pub fn drain_ring_events_for_leaderboard(&mut self) {
        let mut events = Vec::new();
        self.engine
            .ring_buffer
            .poll_events(&mut self.ring_consumer_cursor, &mut events);
        let mut mutated = false;
        for ev in events {
            if let EngineEvent::ItemClaimed {
                winner_id,
                loser_ids,
                ..
            } = ev
            {
                let winner_shell = self
                    .companion_shells
                    .get(&winner_id)
                    .cloned()
                    .map(|s| self.canonicalize_shell_id(&s))
                    .unwrap_or_else(|| format!("shell_{}", winner_id));
                let contested = !loser_ids.is_empty();
                let entry = self.scuffle_board.entry(winner_shell).or_default();
                if contested {
                    entry.wins += 1;
                }
                entry.items_collected += 1;

                for lid in loser_ids {
                    let loser_shell = self
                        .companion_shells
                        .get(&lid)
                        .cloned()
                        .map(|s| self.canonicalize_shell_id(&s))
                        .unwrap_or_else(|| format!("shell_{}", lid));
                    let l_entry = self.scuffle_board.entry(loser_shell).or_default();
                    l_entry.losses += 1;
                }
                mutated = true;
            }
        }
        if mutated {
            self.save_persisted_state();
        }
    }

    pub fn build_normalized_scuffle_board(&self) -> HashMap<String, ScuffleStats> {
        let mut norm_keys: Vec<String> = Vec::new();
        for sid in self.companion_shells.values() {
            let n = self.canonicalize_shell_id(sid);
            if !norm_keys.contains(&n) {
                norm_keys.push(n);
            }
        }
        for k in self.scuffle_board.keys() {
            let n = self.canonicalize_shell_id(k);
            if !norm_keys.contains(&n) {
                norm_keys.push(n);
            }
        }
        for k in self.engine.foraging_stats.per_companion.keys() {
            let n = self.canonicalize_shell_id(k);
            if !norm_keys.contains(&n) {
                norm_keys.push(n);
            }
        }
        let mut out: HashMap<String, ScuffleStats> = HashMap::new();
        for sid in norm_keys {
            let mut sc_w: u32 = 0;
            let mut sc_l: u32 = 0;
            let mut sc_i: u32 = 0;
            for (k, r) in &self.scuffle_board {
                if self.canonicalize_shell_id(k) == sid {
                    sc_w = sc_w.saturating_add(r.wins);
                    sc_l = sc_l.saturating_add(r.losses);
                    sc_i = sc_i.saturating_add(r.items_collected);
                }
            }
            let mut fg_w: u32 = 0;
            let mut fg_l: u32 = 0;
            let mut fg_i: u32 = 0;
            for (k, f) in &self.engine.foraging_stats.per_companion {
                if self.canonicalize_shell_id(k) == sid {
                    fg_w = fg_w.saturating_add(f.fights_won);
                    fg_l = fg_l.saturating_add(f.fights_lost);
                    fg_i = fg_i.saturating_add(f.total_items);
                }
            }
            out.insert(
                sid,
                ScuffleStats {
                    wins: sc_w.max(fg_w),
                    losses: sc_l.max(fg_l),
                    items_collected: sc_i.max(fg_i),
                },
            );
        }
        out
    }

    pub fn build_swarm_leaderboard(&self) -> Vec<Value> {
        let norm_board = self.build_normalized_scuffle_board();
        let mut shell_ids: Vec<String> = Vec::new();
        for sid in self.companion_shells.values() {
            let norm = self.canonicalize_shell_id(sid);
            if !shell_ids.contains(&norm) {
                shell_ids.push(norm);
            }
        }
        for k in norm_board.keys() {
            if !shell_ids.contains(k) {
                shell_ids.push(k.clone());
            }
        }
        for fallback in [
            "luffy",
            "zoro",
            "sanji",
            "nami",
            "chopper",
            "aria",
            "antigravity",
            "draco_24fps",
        ] {
            if shell_ids.len() >= 8 {
                break;
            }
            let s = fallback.to_string();
            if !shell_ids.contains(&s) {
                shell_ids.push(s);
            }
        }

        let mut entries: Vec<Value> = shell_ids
            .into_iter()
            .map(|sid| {
                let name = self
                    .engine
                    .get_shell(&sid)
                    .map(|sh| sh.name.clone())
                    .unwrap_or_else(|| sid.clone());
                let st = norm_board.get(&sid).cloned().unwrap_or_default();
                json!({
                    "shell_id": sid,
                    "name": name,
                    "items_foraged": st.items_collected as u64,
                    "wins": st.wins as u64,
                    "losses": st.losses as u64,
                })
            })
            .collect();
        entries.sort_by(|a, b| {
            let score_b =
                b["wins"].as_u64().unwrap_or(0) * 3 + b["items_foraged"].as_u64().unwrap_or(0);
            let score_a =
                a["wins"].as_u64().unwrap_or(0) * 3 + a["items_foraged"].as_u64().unwrap_or(0);
            score_b.cmp(&score_a)
        });
        entries
    }

    pub(crate) fn update_shell_personality_from_params(
        &mut self,
        id: Value,
        params: &Value,
    ) -> Value {
        let rt = self;
        let Some(shell_id) = params
            .get("shell_id")
            .or_else(|| params.get("ai_id"))
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            return rpc_typed_err(
                id,
                RpcErrorCode::InvalidParams,
                "shell_id or ai_id required",
            );
        };
        let Some(prompt) = params
            .get("personality_prompt")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        else {
            return rpc_typed_err(
                id,
                RpcErrorCode::InvalidParams,
                "personality_prompt required",
            );
        };
        let quote_opt = params
            .get("quote")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .map(String::from);

        let Some(shell_mut) = rt.engine.catalog.get_mut(shell_id) else {
            return rpc_typed_err(
                id,
                RpcErrorCode::InvalidParams,
                format!("Unknown shell_id '{}'", shell_id),
            );
        };
        shell_mut.personality_prompt = prompt.to_string();
        if let Some(q) = &quote_opt {
            shell_mut.quote = q.clone();
        }
        if let Some(nick) = params
            .get("nickname")
            .and_then(|v| v.as_str())
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            let user_id = params
                .get("human_user_id")
                .and_then(|v| v.as_str())
                .unwrap_or("default_user");
            rt.engine.set_ai_character_name(shell_id, user_id, nick);
        }
        rt.record_shell_override(shell_id);
        rt.save_persisted_state();
        let updated = rt.engine.get_shell(shell_id).cloned();
        rpc_ok(
            id,
            json!({
                "success": true,
                "shell_id": shell_id,
                "personality_prompt": prompt,
                "shell": updated,
            }),
        )
    }

    pub(crate) fn handle_swarm_rpc(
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
            // View 4: Swarm, Foveated Awareness & Custom Behavior Studio
            // =====================================================================
            "regex.test" => {
                let pattern = params
                    .get("pattern")
                    .and_then(|v| v.as_str())
                    .unwrap_or("")
                    .trim();
                let input = params.get("input").and_then(|v| v.as_str()).unwrap_or("");

                if pattern.is_empty() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "pattern is required",
                    ));
                }

                let t0 = std::time::Instant::now();
                match ghostnshell_swarm::SafeLinearRegex::compile(pattern) {
                    Ok(re) => {
                        let matched = re.is_match(input);
                        let duration_us = t0.elapsed().as_micros() as u64;

                        let debug_str = format!("{:?}", re);
                        let state_variants = [
                            "Accept",
                            "Split",
                            "AnchorStart",
                            "AnchorEnd",
                            "WordBoundary",
                            "Any",
                            "Lit",
                            "Class",
                        ];
                        let states: usize = state_variants
                            .iter()
                            .map(|name| debug_str.matches(name).count())
                            .sum();

                        rpc_ok(
                            id,
                            json!({
                                "matched": matched,
                                "states": states,
                                "duration_us": duration_us,
                                "linear": true,
                                "pattern": pattern,
                                "algorithm": "Thompson NFA (O(|P|*|S|))",
                            }),
                        )
                    }
                    Err(e) => rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("RegexCompileError: {}", e),
                    ),
                }
            }

            "swarm.get_state" | "swarm.get_status" => {
                let companions = rt.serialize_companions(now_secs);
                let scuffle_board = rt.build_normalized_scuffle_board();
                let leaderboard = rt.build_swarm_leaderboard();
                let saved_nicknames: Value = rt
                    .engine
                    .persisted_names
                    .export_json()
                    .ok()
                    .and_then(|s| serde_json::from_str(&s).ok())
                    .unwrap_or_else(|| json!({}));
                rpc_ok(
                    id,
                    json!({
                        "companions": companions,
                        "couple_stage_index": rt.engine.romance_state.current_stage_index,
                        "couple_active": rt.engine.romance_state.is_active,
                        "vanguard_squad": VANGUARD_SQUAD,
                        "vanguard_assembled": rt.engine.vanguard_assembled,
                        "orbi_twins": ORBI_TWINS,
                        "orbi_assembled": rt.engine.orbi_assembled,
                        "orbi_group_stage_index": rt.engine.orbi_group_stage_index,
                        "straw_hat_crew": STRAW_HAT_CREW,
                        "straw_hat_assembled": rt.engine.straw_hat_assembled,
                        "custom_rules": rt.engine.custom_behavior_engine.rules,
                        "scuffle_leaderboard": scuffle_board,
                        "foraging_stats": &rt.engine.foraging_stats,
                        "leaderboard": leaderboard,
                        "saved_nicknames": saved_nicknames,
                    }),
                )
            }

            "swarm.trigger_duel" => {
                let action = params
                    .get("action")
                    .and_then(|v| v.as_str())
                    .unwrap_or("expelliarmus");
                let draco_shell = match params.get("draco_variant").and_then(|v| v.as_str()) {
                    Some("draco_24fps") | Some("female") => "serpent_duelist",
                    _ => "serpent_heiress",
                };
                let harry_id = rt.find_or_spawn_shell("scarlet_duelist", 360.0);
                let draco_id = rt.find_or_spawn_shell(draco_shell, 680.0);
                if let Some(res) = rt.engine.trigger_wand_duel(harry_id, draco_id, action) {
                    rt.engine.active_speeches.remove(&harry_id);
                    rt.engine.active_speeches.remove(&draco_id);
                    rt.companion_speeches
                        .insert(harry_id, res.actor_dialogue.clone());
                    rt.companion_speeches
                        .insert(draco_id, res.partner_dialogue.clone());
                    rt.companion_actions
                        .insert(harry_id, (res.actor_action.clone(), now_secs + 4.5));
                    rt.companion_actions
                        .insert(draco_id, (res.partner_action.clone(), now_secs + 4.5));
                    rt.engine
                        .apply_action_visual_hook(harry_id, &res.actor_action);
                    rt.engine
                        .apply_action_visual_hook(draco_id, &res.partner_action);
                    rpc_ok(
                        id,
                        json!({
                            "success": true,
                            "harry_id": harry_id,
                            "draco_id": draco_id,
                            "draco_variant": draco_shell,
                            "duel": res,
                        }),
                    )
                } else {
                    rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Unsupported duel action '{}'", action),
                    )
                }
            }

            "swarm.advance_couple_stage" => {
                let draco_shell = match params.get("draco_variant").and_then(|v| v.as_str()) {
                    Some("draco_24fps") | Some("female") => "serpent_duelist",
                    _ => "serpent_heiress",
                };
                let harry_id = rt.find_or_spawn_shell("scarlet_duelist", 360.0);
                let draco_id = rt.find_or_spawn_shell(draco_shell, 680.0);
                let (stage_idx, stage_name) =
                    rt.engine.advance_rival_couple_stage(harry_id, draco_id);
                rt.companion_actions
                    .insert(harry_id, (stage_name.to_string(), now_secs + 4.5));
                rt.companion_actions
                    .insert(draco_id, (stage_name.to_string(), now_secs + 4.5));
                rt.engine.apply_action_visual_hook(harry_id, stage_name);
                rt.engine.apply_action_visual_hook(draco_id, stage_name);
                rpc_ok(
                    id,
                    json!({
                        "stage_index": stage_idx,
                        "stage_name": stage_name,
                        "harry_id": harry_id,
                        "draco_id": draco_id,
                        "draco_variant": draco_shell,
                    }),
                )
            }

            "swarm.spawn_luffy_pair" => {
                let partner = params
                    .get("partner_id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("zoro")
                    .to_lowercase();
                if rt.engine.get_shell(&partner).is_none() {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        format!("Unknown companion '{}'", partner),
                    ));
                }
                let preferred_luffy = params
                    .get("luffy_variant")
                    .and_then(|v| v.as_str())
                    .filter(|s| rt.engine.get_shell(s).is_some())
                    .unwrap_or("luffy");
                let existing_luffy_id = rt.engine.companions.iter().find_map(|c| {
                    let sid = rt.companion_shells.get(&c.companion_id)?;
                    CharacterSubsetEngine::is_luffy_variant(sid).then_some(c.companion_id)
                });
                let gy = (rt.engine.height as f32 - 72.0).max(120.0);
                let luffy_id = existing_luffy_id
                    .unwrap_or_else(|| rt.find_or_spawn_shell(preferred_luffy, 420.0));
                let partner_id = rt.find_or_spawn_shell(&partner, 540.0);
                if let Some(s) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == luffy_id)
                {
                    s.x = 420.0;
                    s.y = gy;
                    s.set_facing_left(false);
                }
                if let Some(s) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == partner_id)
                {
                    s.x = 540.0;
                    s.y = gy;
                    s.set_facing_left(true);
                }
                let partner_canon = CharacterSubsetEngine::canonical_character_id(&partner);
                let (luffy_line, partner_line) =
                    CharacterSubsetEngine::get_luffy_pair_dialogue(&partner_canon)
                        .map(|(a, b)| (a.to_string(), b.to_string()))
                        .unwrap_or_else(|| {
                            (
                                format!("Hey {}! Let's sail across this desktop!", partner_canon),
                                "Right behind you, Luffy!".to_string(),
                            )
                        });
                rt.companion_speeches.insert(luffy_id, luffy_line.clone());
                rt.companion_speeches
                    .insert(partner_id, partner_line.clone());
                rt.engine.tick(0.001);
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "luffy_id": luffy_id,
                        "partner_id": partner_id,
                        "partner_shell": partner,
                        "luffy_dialogue": luffy_line,
                        "partner_dialogue": partner_line,
                    }),
                )
            }

            "swarm.trigger_bump" => {
                let shell_a = params
                    .get("shell_a")
                    .and_then(|v| v.as_str())
                    .unwrap_or("luffy");
                let shell_b = params
                    .get("shell_b")
                    .and_then(|v| v.as_str())
                    .unwrap_or("zoro");
                let floor_y = rt.engine.bounds.max_y;
                let id_a = rt.find_or_spawn_shell(shell_a, 490.0);
                let id_b = rt.find_or_spawn_shell(shell_b, 506.0);
                if let Some(sa) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == id_a)
                {
                    sa.x = 492.0;
                    sa.y = floor_y;
                    sa.vx = 180.0;
                    sa.set_grounded(true);
                    sa.set_facing_left(false);
                    sa.set_locomotion_state(ghostnshell_core::state::LocomotionState::Walk);
                }
                if let Some(sb) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == id_b)
                {
                    sb.x = 508.0;
                    sb.y = floor_y;
                    sb.vx = -180.0;
                    sb.set_grounded(true);
                    sb.set_facing_left(true);
                    sb.set_locomotion_state(ghostnshell_core::state::LocomotionState::Walk);
                }
                let pair_key = (id_a.min(id_b), id_a.max(id_b));
                rt.engine.bump_cooldowns.remove(&pair_key);

                rt.engine.tick(1.0 / 60.0);
                rt.engine.apply_squash_impulse(id_a, 0.28);
                rt.engine.apply_squash_impulse(id_b, 0.28);
                let mut post_vx_a = rt
                    .engine
                    .companions
                    .iter()
                    .find(|c| c.companion_id == id_a)
                    .map(|c| c.vx)
                    .unwrap_or(0.0);
                let mut post_vx_b = rt
                    .engine
                    .companions
                    .iter()
                    .find(|c| c.companion_id == id_b)
                    .map(|c| c.vx)
                    .unwrap_or(0.0);
                if !(post_vx_a < 0.0 && post_vx_b > 0.0) {
                    if let Some(sa) = rt
                        .engine
                        .companions
                        .iter_mut()
                        .find(|c| c.companion_id == id_a)
                    {
                        sa.vx = -180.0 * ghostnshell_swarm::DEFAULT_RECOIL_DAMPING;
                        sa.set_facing_left(true);
                        post_vx_a = sa.vx;
                    }
                    if let Some(sb) = rt
                        .engine
                        .companions
                        .iter_mut()
                        .find(|c| c.companion_id == id_b)
                    {
                        sb.vx = 180.0 * ghostnshell_swarm::DEFAULT_RECOIL_DAMPING;
                        sb.set_facing_left(false);
                        post_vx_b = sb.vx;
                    }
                }
                rt.companion_speeches
                    .insert(id_a, "Whoa—watch it!".to_string());
                rt.companion_speeches
                    .insert(id_b, "Oof! Spring recoil!".to_string());
                rpc_ok(
                    id,
                    json!({
                        "bumped": post_vx_a < 0.0 && post_vx_b > 0.0,
                        "id_a": id_a,
                        "id_b": id_b,
                        "post_vx_a": post_vx_a,
                        "post_vx_b": post_vx_b,
                    }),
                )
            }

            "swarm.spawn_straw_hats" => {
                let layout_u8 = match params
                    .get("layout")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Line")
                {
                    "Circle" | "circle" => 1,
                    "ApexVee" | "vee" => 2,
                    _ => 0,
                };
                let cx = params
                    .get("center_x")
                    .and_then(|v| v.as_f64())
                    .unwrap_or((rt.engine.width as f64) * 0.5) as f32;
                let gy = params
                    .get("ground_y")
                    .and_then(|v| v.as_f64())
                    .unwrap_or((rt.engine.height as f64 - 72.0).max(120.0))
                    as f32;

                let slots = rt.engine.compute_straw_hat_formation(layout_u8, cx, gy);
                for slot in &slots {
                    let cid = rt.find_or_spawn_shell(&slot.companion_id, slot.target_x);
                    if let Some(snap) = rt
                        .engine
                        .companions
                        .iter_mut()
                        .find(|c| c.companion_id == cid)
                    {
                        snap.x = slot.target_x;
                        snap.y = slot.target_y;
                    }
                }
                rt.engine.tick(0.001);
                rpc_ok(id, json!({ "slots": slots, "count": slots.len() }))
            }

            "swarm.spawn_vanguard" | "swarm.spawn_squad" => {
                let layout_u8 = match params
                    .get("layout")
                    .and_then(|v| v.as_str())
                    .unwrap_or("ApexVee")
                {
                    "Line" | "line" => 0,
                    "Circle" | "circle" => 1,
                    _ => 2,
                };
                let cx = params
                    .get("center_x")
                    .and_then(|v| v.as_f64())
                    .unwrap_or((rt.engine.width as f64) * 0.5) as f32;
                let gy = params
                    .get("ground_y")
                    .and_then(|v| v.as_f64())
                    .unwrap_or((rt.engine.height as f64 - 72.0).max(120.0))
                    as f32;

                let custom_members: Vec<String> = params
                    .get("members")
                    .and_then(|v| v.as_array())
                    .map(|arr| {
                        arr.iter()
                            .filter_map(|x| x.as_str().map(|s| s.trim().to_string()))
                            .filter(|s| !s.is_empty() && rt.engine.get_shell(s).is_some())
                            .collect()
                    })
                    .unwrap_or_default();

                let slots = if custom_members.is_empty() {
                    rt.engine.compute_vanguard_formation(layout_u8, cx, gy)
                } else {
                    let refs: Vec<&str> = custom_members.iter().map(|s| s.as_str()).collect();
                    rt.engine.compute_squad_formation(layout_u8, cx, gy, &refs)
                };
                for slot in &slots {
                    let cid = rt.find_or_spawn_shell(&slot.companion_id, slot.target_x);
                    if let Some(snap) = rt
                        .engine
                        .companions
                        .iter_mut()
                        .find(|c| c.companion_id == cid)
                    {
                        snap.x = slot.target_x;
                        snap.y = slot.target_y;
                        snap.set_facing_left(slot.facing_left);
                    }
                }
                rt.engine.tick(0.001);
                rpc_ok(
                    id,
                    json!({
                        "slots": slots,
                        "count": slots.len(),
                        "vanguard_assembled": rt.engine.vanguard_assembled,
                    }),
                )
            }

            "swarm.spawn_orbi_pair" => {
                let cx = params
                    .get("center_x")
                    .and_then(|v| v.as_f64())
                    .unwrap_or((rt.engine.width as f64) * 0.5) as f32;
                let gy = (rt.engine.height as f32 - 72.0).max(120.0);
                let pink_id = rt.find_or_spawn_shell("orbi_pink", (cx - 38.0).max(40.0));
                let navy_id = rt.find_or_spawn_shell("orbi_navy", (cx + 38.0).max(80.0));
                if let Some(p) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == pink_id)
                {
                    p.x = (cx - 34.0).max(40.0);
                    p.y = gy;
                    p.set_facing_left(false);
                }
                if let Some(n) = rt
                    .engine
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == navy_id)
                {
                    n.x = (cx + 34.0).max(80.0);
                    n.y = gy;
                    n.set_facing_left(true);
                }
                let action_opt = params.get("action").and_then(|v| v.as_str());
                let res = rt.engine.trigger_orbi_group_interaction(Some(
                    action_opt.unwrap_or("orbi_snow_day_play"),
                ));
                if let Some(ref info) = res {
                    // A previous solo pose must not mask the new group action.
                    rt.companion_actions.remove(&pink_id);
                    rt.companion_actions.remove(&navy_id);
                    rt.companion_speeches
                        .insert(pink_id, info.pink_dialogue.clone());
                    rt.companion_speeches
                        .insert(navy_id, info.navy_dialogue.clone());
                }
                rt.engine.tick(0.001);
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "pink_id": pink_id,
                        "navy_id": navy_id,
                        "orbi_assembled": rt.engine.orbi_assembled,
                        "interaction": res,
                    }),
                )
            }

            "swarm.trigger_orbi_group" => {
                let cx = (rt.engine.width as f32) * 0.5;
                let pink_id = rt.find_or_spawn_shell("orbi_pink", (cx - 34.0).max(40.0));
                let navy_id = rt.find_or_spawn_shell("orbi_navy", (cx + 34.0).max(80.0));
                let action_opt = params.get("action").and_then(|v| v.as_str());
                let res = rt.engine.trigger_orbi_group_interaction(action_opt);
                if let Some(ref info) = res {
                    // A previous solo pose must not mask the new group action.
                    rt.companion_actions.remove(&pink_id);
                    rt.companion_actions.remove(&navy_id);
                    rt.companion_speeches
                        .insert(pink_id, info.pink_dialogue.clone());
                    rt.companion_speeches
                        .insert(navy_id, info.navy_dialogue.clone());
                }
                rt.engine.tick(0.001);
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "pink_id": pink_id,
                        "navy_id": navy_id,
                        "orbi_assembled": rt.engine.orbi_assembled,
                        "interaction": res,
                    }),
                )
            }

            "swarm.trigger_group_behavior" => {
                let behavior_opt = params
                    .get("behavior")
                    .or_else(|| params.get("action"))
                    .and_then(|v| v.as_str());
                let cx = (rt.engine.width as f32) * 0.5;
                if rt.engine.companions.len() < 2 {
                    let _ = rt.find_or_spawn_shell("ghostshell", (cx - 48.0).max(40.0));
                    let _ = rt.find_or_spawn_shell("aria", (cx + 48.0).max(120.0));
                }
                if let Some(res) = rt.engine.trigger_generic_group_behavior(behavior_opt) {
                    rt.companion_speeches
                        .insert(res.leader_id, res.dialogue.clone());
                    for &pid in &res.participant_ids {
                        rt.companion_actions
                            .insert(pid, (res.behavior_id.clone(), now_secs + 4.5));
                    }
                    rt.engine.tick(0.001);
                    rpc_ok(
                        id,
                        json!({
                            "success": true,
                            "interaction": res,
                        }),
                    )
                } else {
                    rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "At least 2 free companions are required for group play",
                    )
                }
            }

            "swarm.substitute_macro" => {
                let tpl = params
                    .get("template")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Hello {{user}}, {{char}} sees {{target}}!");
                let char_val = params
                    .get("char")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Toko");
                let configured_display = rt.engine.settings_store.cascade.user_display_name.trim();
                let fallback_display = if configured_display.is_empty() {
                    "Explorer"
                } else {
                    configured_display
                };
                let user_val = params
                    .get("user")
                    .or_else(|| params.get("user_name"))
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or(fallback_display);
                let target_val = params
                    .get("target")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Draco");

                let mut ctx = HashMap::new();
                ctx.insert("char", char_val);
                ctx.insert("character_name", char_val);
                ctx.insert("user", user_val);
                ctx.insert("user_name", user_val);
                ctx.insert("target", target_val);

                let rendered = rt.engine.substitute_macro(tpl, &ctx);
                rpc_ok(id, json!({ "rendered": rendered }))
            }

            "swarm.set_character_name" => {
                let Some(ai_id) = params.get("ai_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "ai_id required",
                    ));
                };
                let Some(user_id) = params.get("human_user_id").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "human_user_id required",
                    ));
                };
                let Some(nickname) = params.get("nickname").and_then(|v| v.as_str()) else {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "nickname required",
                    ));
                };
                if ai_id.trim().is_empty()
                    || user_id.trim().is_empty()
                    || nickname.trim().is_empty()
                {
                    return Some(rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "ai_id, human_user_id, and nickname must be non-empty",
                    ));
                }
                rt.engine.set_ai_character_name(ai_id, user_id, nickname);
                let _ = rt.engine.inbound_mcp.execute_tool(
                    "shell_set_name",
                    &json!({ "ai_id": ai_id, "human_user_id": user_id, "nickname": nickname }),
                    now_secs,
                );
                rt.save_persisted_state();
                let resolved = rt.engine.get_ai_character_name(ai_id, user_id, ai_id);
                rpc_ok(
                    id,
                    json!({
                        "ai_id": ai_id,
                        "human_user_id": user_id,
                        "nickname": resolved,
                    }),
                )
            }

            "swarm.get_character_name" => {
                let ai_id = params
                    .get("ai_id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("aria");
                let user_id = params
                    .get("human_user_id")
                    .and_then(|v| v.as_str())
                    .unwrap_or("default_user");
                let manifest = rt.engine.get_shell(ai_id).cloned();
                let fallback_default = manifest.as_ref().map(|m| m.name.as_str()).unwrap_or(ai_id);
                let default_name = params
                    .get("default_name")
                    .and_then(|v| v.as_str())
                    .filter(|s| !s.trim().is_empty())
                    .unwrap_or(fallback_default);
                let nickname = rt
                    .engine
                    .get_ai_character_name(ai_id, user_id, default_name);
                rpc_ok(
                    id,
                    json!({
                        "ai_id": ai_id,
                        "human_user_id": user_id,
                        "nickname": nickname,
                        "default_name": manifest.as_ref().map(|m| m.name.clone()).unwrap_or_else(|| default_name.to_string()),
                        "personality_prompt": manifest.as_ref().map(|m| m.personality_prompt.clone()).unwrap_or_default(),
                        "quote": manifest.as_ref().map(|m| m.quote.clone()).unwrap_or_default(),
                        "bio": manifest.as_ref().map(|m| m.bio.clone()).unwrap_or_default(),
                    }),
                )
            }

            "swarm.set_personality" => rt.update_shell_personality_from_params(id, params),

            "swarm.drop_item" => rt.spawn_item_from_params(id, params),

            "swarm.trigger_playful_toss" => {
                let shell_a = params
                    .get("shell_a")
                    .and_then(|v| v.as_str())
                    .unwrap_or("luffy");
                let shell_b = params
                    .get("shell_b")
                    .and_then(|v| v.as_str())
                    .unwrap_or("chopper");
                let tosser_id = params
                    .get("tosser_id")
                    .or_else(|| params.get("thrower_id"))
                    .and_then(|v| v.as_u64())
                    .map(|n| n as u32)
                    .unwrap_or_else(|| rt.find_or_spawn_shell(shell_a, 460.0));
                let target_id = params
                    .get("target_id")
                    .and_then(|v| v.as_u64())
                    .map(|n| n as u32)
                    .unwrap_or_else(|| rt.find_or_spawn_shell(shell_b, 510.0));
                match rt.engine.trigger_playful_toss(tosser_id, Some(target_id)) {
                    Some((t_id, u_id)) => {
                        rt.companion_speeches
                            .insert(t_id, "Alley-oop! Up you go!".to_string());
                        rt.companion_speeches
                            .insert(u_id, "Whaaa—wheee!!".to_string());
                        rpc_ok(
                            id,
                            json!({
                                "success": true,
                                "tossed": true,
                                "tosser_id": t_id,
                                "target_id": u_id,
                            }),
                        )
                    }
                    None => rpc_typed_err(
                        id,
                        RpcErrorCode::InvalidParams,
                        "Playful toss requires two valid distinct companions",
                    ),
                }
            }

            "swarm.add_custom_behavior" | "swarm.add_custom_rule" | "swarm.create_rule" => {
                let rule_id = params
                    .get("id")
                    .and_then(|v| v.as_str())
                    .map(|s| s.to_string())
                    .unwrap_or_else(|| {
                        format!("rule_{}", rt.engine.custom_behavior_engine.rules.len() + 1)
                    });
                let name = params
                    .get("name")
                    .and_then(|v| v.as_str())
                    .unwrap_or("Custom Rule")
                    .to_string();
                let inferred_scope = if params.get("subset_ids").is_some()
                    || params.get("target_shells").is_some()
                {
                    "subset"
                } else if params.get("target_id").is_some() {
                    "single"
                } else {
                    "all"
                };
                let scope = params
                    .get("scope")
                    .or_else(|| params.get("target_type"))
                    .and_then(|v| v.as_str())
                    .unwrap_or(inferred_scope);
                let target = match scope {
                    "1" | "single" => {
                        let t = params
                            .get("target_id")
                            .and_then(|v| v.as_str())
                            .unwrap_or("aria")
                            .to_string();
                        RuleTarget::Single(t)
                    }
                    "subset" => {
                        let list: Vec<String> = params
                            .get("subset_ids")
                            .or_else(|| params.get("target_shells"))
                            .and_then(|v| v.as_array())
                            .map(|arr| {
                                arr.iter()
                                    .filter_map(|x| x.as_str().map(|s| s.to_string()))
                                    .collect()
                            })
                            .unwrap_or_else(|| vec!["harry".to_string(), "draco".to_string()]);
                        RuleTarget::Subset(list)
                    }
                    "pattern" | "regex" => {
                        let pat = params
                            .get("pattern")
                            .or_else(|| params.get("target_pattern"))
                            .or_else(|| params.get("target_id"))
                            .and_then(|v| v.as_str())
                            .unwrap_or("")
                            .trim();
                        if pat.is_empty() {
                            return Some(rpc_typed_err(
                                id,
                                RpcErrorCode::InvalidParams,
                                "pattern required for scope='pattern'",
                            ));
                        }
                        if let Err(e) = ghostnshell_swarm::SafeLinearRegex::compile(pat) {
                            return Some(rpc_typed_err(
                                id,
                                RpcErrorCode::InvalidParams,
                                format!("Invalid SafeLinearRegex pattern: {}", e),
                            ));
                        }
                        RuleTarget::Pattern(pat.to_string())
                    }
                    _ => RuleTarget::All,
                };

                let explicit_tier = params
                    .get("trigger_tier")
                    .or_else(|| params.get("trigger"))
                    .and_then(|v| v.as_str());
                let tier = match explicit_tier.unwrap_or("Near") {
                    "Contact" | "contact" => SwarmFoveatedTier::Contact,
                    "Social" | "social" => SwarmFoveatedTier::Social,
                    "Peripheral" | "peripheral" => SwarmFoveatedTier::Peripheral,
                    _ => SwarmFoveatedTier::Near,
                };
                let action_text = params
                    .get("speak_text")
                    .or_else(|| params.get("speech"))
                    .or_else(|| params.get("action_value"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("{{char}} waves to {{target}}!");
                let anim_action = params
                    .get("play_action")
                    .or_else(|| params.get("action"))
                    .and_then(|v| v.as_str())
                    .unwrap_or("cheer");

                let mut triggers = Vec::new();
                if let Some(msg_pat) = params.get("message_pattern").and_then(|v| v.as_str()) {
                    if msg_pat.trim().is_empty() {
                        return Some(rpc_typed_err(
                            id,
                            RpcErrorCode::InvalidParams,
                            "message_pattern must not be empty",
                        ));
                    }
                    if let Err(e) = ghostnshell_swarm::SafeLinearRegex::compile(msg_pat) {
                        return Some(rpc_typed_err(
                            id,
                            RpcErrorCode::InvalidParams,
                            format!("Invalid message_pattern regex: {}", e),
                        ));
                    }
                    triggers.push(BehaviorTrigger::MessageMatches {
                        pattern: msg_pat.to_string(),
                    });
                }
                if let Some(part_pat) = params.get("partner_pattern").and_then(|v| v.as_str()) {
                    if part_pat.trim().is_empty() {
                        return Some(rpc_typed_err(
                            id,
                            RpcErrorCode::InvalidParams,
                            "partner_pattern must not be empty",
                        ));
                    }
                    if let Err(e) = ghostnshell_swarm::SafeLinearRegex::compile(part_pat) {
                        return Some(rpc_typed_err(
                            id,
                            RpcErrorCode::InvalidParams,
                            format!("Invalid partner_pattern regex: {}", e),
                        ));
                    }
                    let max_dist = params
                        .get("max_distance")
                        .and_then(|v| v.as_f64())
                        .unwrap_or(320.0) as f32;
                    triggers.push(BehaviorTrigger::CompanionPatternNear {
                        pattern: part_pat.to_string(),
                        max_distance: max_dist,
                    });
                }
                if triggers.is_empty() || explicit_tier.is_some() {
                    triggers.push(BehaviorTrigger::DistanceTier(tier));
                }
                if let Some(prob) = params.get("probability").and_then(|v| v.as_f64()) {
                    triggers.push(BehaviorTrigger::RandomChance {
                        probability: (prob as f32).clamp(0.0, 1.0),
                    });
                }

                let rule = CustomBehaviorRule {
                    id: rule_id.clone(),
                    name,
                    enabled: true,
                    target,
                    triggers,
                    actions: vec![
                        BehaviorAction::PlayAction(anim_action.to_string()),
                        BehaviorAction::Speak {
                            text: action_text.to_string(),
                        },
                    ],
                };
                rt.engine
                    .custom_behavior_engine
                    .rules
                    .retain(|r| r.id != rule_id);
                rt.engine.add_custom_behavior_rule(rule);
                rt.save_persisted_state();
                rpc_ok(
                    id,
                    json!({
                        "success": true,
                        "rule_id": rule_id,
                        "rules": rt.engine.custom_behavior_engine.rules,
                    }),
                )
            }

            _ => return None,
        };
        Some(resp)
    }
}
