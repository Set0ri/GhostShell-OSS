#[cfg(feature = "node_bindings")]
use crate::engine::SharedGhostEngine;
#[cfg(feature = "node_bindings")]
use napi::bindgen_prelude::*;
#[cfg(feature = "node_bindings")]
use napi_derive::napi;

#[cfg(feature = "node_bindings")]
#[napi]
pub struct NodeGhostEngine {
    inner: SharedGhostEngine,
}

#[cfg(feature = "node_bindings")]
#[napi]
impl NodeGhostEngine {
    #[napi(constructor)]
    pub fn new(width: u32, height: u32) -> Self {
        Self {
            inner: SharedGhostEngine::new(width, height),
        }
    }

    #[napi]
    pub fn tick(&mut self, dt_seconds: f64) {
        self.inner.tick(dt_seconds as f32);
    }

    #[napi]
    pub fn spawn_companion(&mut self, id: u32, x: f64, y: f64) {
        self.inner.spawn_companion(id, x as f32, y as f32);
    }

    #[napi]
    pub fn handle_drag(&mut self, id: u32, x: f64, y: f64) {
        self.inner.handle_drag(id, x as f32, y as f32);
    }

    #[napi]
    pub fn release_drag(&mut self, id: u32, vx: f64, vy: f64) {
        self.inner.release_drag(id, vx as f32, vy as f32);
    }

    /// Expose zero-copy typed buffer directly referencing Rust memory heap.
    #[napi]
    pub unsafe fn get_snapshot_buffer(&self, _env: Env) -> Result<Uint8Array> {
        let ptr = self.inner.get_snapshot_buffer_ptr() as *mut u8;
        let len = self.inner.get_snapshot_buffer_len();
        if ptr.is_null() || len == 0 {
            Ok(Uint8Array::new(vec![]))
        } else {
            let slice = std::slice::from_raw_parts(ptr, len);
            Ok(Uint8Array::new(slice.to_vec()))
        }
    }

    #[napi]
    pub fn search_shells(&self, query: String) -> Result<String> {
        let results = self.inner.search_shells(&query);
        serde_json::to_string(&results).map_err(|e| napi::Error::from_reason(e.to_string()))
    }

    #[napi]
    pub fn sort_shells(&self, field_u32: u32, order_u32: u32) -> Result<String> {
        let field = match field_u32 {
            0 => ghostnshell_catalog::SortField::Date,
            1 => ghostnshell_catalog::SortField::DownloadCount,
            2 => ghostnshell_catalog::SortField::Theme,
            _ => ghostnshell_catalog::SortField::Name,
        };
        let order = if order_u32 == 1 {
            ghostnshell_catalog::SortOrder::Descending
        } else {
            ghostnshell_catalog::SortOrder::Ascending
        };
        let results = self.inner.sort_shells(field, order);
        serde_json::to_string(&results).map_err(|e| napi::Error::from_reason(e.to_string()))
    }

    #[napi]
    pub fn set_aura_state(&mut self, companion_id: u32, aura_u32: u32) {
        let aura = match aura_u32 {
            1 => ghostnshell_anim::AuraState::Glow,
            2 => ghostnshell_anim::AuraState::Charged,
            3 => ghostnshell_anim::AuraState::Supercharged,
            _ => ghostnshell_anim::AuraState::None,
        };
        self.inner.set_aura_state(companion_id, aura);
    }

    #[napi]
    pub fn apply_squash_impulse(&mut self, companion_id: u32, impulse: f64) {
        self.inner
            .apply_squash_impulse(companion_id, impulse as f32);
    }

    #[napi]
    pub fn trigger_action_hook(
        &mut self,
        companion_id: u32,
        event_type_u32: u32,
        intensity: f64,
        tag: String,
    ) {
        let event_type = match event_type_u32 {
            0 => ghostnshell_anim::HookEventType::Footstep,
            1 => ghostnshell_anim::HookEventType::Jump,
            2 => ghostnshell_anim::HookEventType::Land,
            3 => ghostnshell_anim::HookEventType::CastSpell,
            4 => ghostnshell_anim::HookEventType::Cheer,
            5 => ghostnshell_anim::HookEventType::Clash,
            _ => ghostnshell_anim::HookEventType::Custom(tag.clone()),
        };
        self.inner
            .trigger_action_hook(companion_id, event_type, intensity as f32, &tag);
    }

    #[napi]
    pub fn apply_generic_action(&mut self, shell_id: String, action_id: String) -> Result<bool> {
        self.inner
            .apply_generic_action(&shell_id, &action_id)
            .map(|_| true)
            .map_err(|e| napi::Error::from_reason(e))
    }

    #[napi]
    pub fn set_api_key(&self, provider: String, key: String) -> Result<bool> {
        self.inner
            .set_api_key(&provider, &key)
            .map(|_| true)
            .map_err(|e| napi::Error::from_reason(e))
    }

    #[napi]
    pub fn has_api_key(&self, provider: String) -> bool {
        self.inner.has_api_key(&provider)
    }

    #[napi]
    pub fn fetch_models(&self, provider: String, current_time_secs: i64) -> Result<String> {
        let ts = current_time_secs.max(0) as u64;
        self.inner
            .fetch_models_json(&provider, ts)
            .map_err(|e| napi::Error::from_reason(e))
    }

    #[napi]
    pub fn get_onboarding_gemma_state(&self) -> String {
        self.inner.get_onboarding_gemma_state_json()
    }

    #[napi]
    pub fn set_gemma_download_checked(&self, checked: bool) {
        self.inner.set_gemma_download_checked(checked);
    }

    #[napi]
    pub fn set_hard_budget_cap(&self, cap_usd: f64) {
        self.inner.set_hard_budget_cap(cap_usd);
    }

    #[napi]
    pub fn get_hard_budget_cap(&self) -> f64 {
        self.inner.get_hard_budget_cap()
    }

    #[napi]
    pub fn get_current_budget_spend(&self) -> f64 {
        self.inner.get_current_budget_spend()
    }

    #[napi]
    pub fn reserve_budget_spend(
        &self,
        estimated_usd: f64,
        provider: String,
        model: String,
        timestamp_secs: i64,
    ) -> Result<i64> {
        let ts = timestamp_secs.max(0) as u64;
        self.inner
            .reserve_budget_spend(estimated_usd, &provider, &model, ts)
            .map(|id| id as i64)
            .map_err(|e| napi::Error::from_reason(e))
    }

    #[napi]
    pub fn commit_budget_spend(&self, reservation_id: i64, actual_usd: f64) -> Result<bool> {
        self.inner
            .commit_budget_spend(reservation_id as u64, actual_usd)
            .map(|_| true)
            .map_err(|e| napi::Error::from_reason(e))
    }

    #[napi]
    pub fn refund_budget_reservation(&self, reservation_id: i64) -> bool {
        self.inner.refund_budget_reservation(reservation_id as u64)
    }

    #[napi]
    pub fn execute_ai_query(
        &self,
        estimated_usd: f64,
        actual_usd: f64,
        provider: String,
        model: String,
        prompt: String,
        fallback_phrase: String,
    ) -> String {
        let (_is_api, response) = self.inner.execute_ai_query_with_budget(
            estimated_usd,
            actual_usd,
            &provider,
            &model,
            0,
            &prompt,
            &fallback_phrase,
        );
        response
    }

    // =========================================================================
    // Milestone M4: Swarm Behaviors N-API
    // =========================================================================

    #[napi]
    pub fn trigger_wand_duel(
        &mut self,
        actor_id: u32,
        partner_id: u32,
        action: String,
    ) -> Option<String> {
        let res = self
            .inner
            .trigger_wand_duel(actor_id, partner_id, &action)?;
        serde_json::to_string(&res).ok()
    }

    #[napi]
    pub fn trigger_harry_draco_duel(
        &mut self,
        actor_id: u32,
        partner_id: u32,
        action: String,
    ) -> Option<String> {
        self.trigger_wand_duel(actor_id, partner_id, action)
    }

    #[napi]
    pub fn advance_rival_couple_stage(&mut self, actor_id: u32, partner_id: u32) -> u32 {
        let (idx, _) = self.inner.advance_rival_couple_stage(actor_id, partner_id);
        idx as u32
    }

    #[napi]
    pub fn advance_harry_draco_couple_stage(&mut self, actor_id: u32, partner_id: u32) -> u32 {
        self.advance_rival_couple_stage(actor_id, partner_id)
    }

    #[napi]
    pub fn set_ai_character_name(&self, ai_id: String, human_user_id: String, nickname: String) {
        self.inner
            .set_ai_character_name(&ai_id, &human_user_id, &nickname);
    }

    #[napi]
    pub fn get_ai_character_name(
        &self,
        ai_id: String,
        human_user_id: String,
        default_name: String,
    ) -> String {
        self.inner
            .get_ai_character_name(&ai_id, &human_user_id, &default_name)
    }

    #[napi]
    pub fn substitute_macro(&self, template: String, context_json: String) -> String {
        let map: std::collections::HashMap<String, String> =
            serde_json::from_str(&context_json).unwrap_or_default();
        let ref_map: std::collections::HashMap<&str, &str> =
            map.iter().map(|(k, v)| (k.as_str(), v.as_str())).collect();
        self.inner.substitute_macro(&template, &ref_map)
    }

    // =========================================================================
    // Milestone M4: Floating UI UX & Control Lease N-API
    // =========================================================================

    #[napi]
    pub fn handle_pointer_down(&mut self, companion_id: u32, x: f64, y: f64) {
        self.inner
            .handle_shell_pointer_down(companion_id, x as f32, y as f32);
    }

    #[napi]
    pub fn handle_pointer_move(&mut self, companion_id: u32, x: f64, y: f64) {
        self.inner
            .handle_shell_pointer_move(companion_id, x as f32, y as f32);
    }

    /// Returns: 0 = DragCompleted, 1 = TrayOpened/SwitchedToTray, 2 = UiClosed, 3 = CompanionWoken
    #[napi]
    pub fn handle_pointer_up(&mut self, companion_id: u32, current_time: f64) -> u32 {
        match self
            .inner
            .handle_shell_pointer_up(companion_id, current_time)
        {
            ghostnshell_ui::ShellUiEvent::DragCompleted => 0,
            ghostnshell_ui::ShellUiEvent::TrayOpened
            | ghostnshell_ui::ShellUiEvent::SwitchedToTray => 1,
            ghostnshell_ui::ShellUiEvent::UiClosed => 2,
            ghostnshell_ui::ShellUiEvent::CompanionWoken => 3,
        }
    }

    #[napi]
    pub fn handle_notification_bubble_click(&mut self, companion_id: u32) -> bool {
        match self.inner.handle_notification_bubble_click(companion_id) {
            ghostnshell_ui::BubbleClickResult::MessageOpenedAndAddressed => true,
            ghostnshell_ui::BubbleClickResult::NoMessages => false,
        }
    }

    #[napi]
    pub fn is_notification_bubble_visible(&self, companion_id: u32, current_time: f64) -> bool {
        self.inner
            .is_notification_bubble_visible(companion_id, current_time)
    }

    #[napi]
    pub fn request_control_lease(
        &mut self,
        companion_id: u32,
        priority: u32,
        holder: String,
        ttl_secs: f64,
        current_time: f64,
    ) -> bool {
        self.inner.request_control_lease(
            companion_id,
            priority as u8,
            &holder,
            ttl_secs,
            current_time,
        )
    }

    #[napi]
    pub fn release_control_lease(&mut self, companion_id: u32, holder: String) -> bool {
        self.inner.release_control_lease(companion_id, &holder)
    }

    #[napi]
    pub fn user_grab_start(&mut self, companion_id: u32, current_time: f64) {
        self.inner.user_grab_start(companion_id, current_time);
    }

    #[napi]
    pub fn user_grab_end(&mut self, companion_id: u32) {
        self.inner.user_grab_end(companion_id);
    }

    #[napi]
    pub fn get_control_priority(&self, companion_id: u32, current_time: f64) -> u32 {
        self.inner
            .get_control_lease_priority(companion_id, current_time) as u32
    }

    #[napi]
    pub fn get_control_holder(&self, companion_id: u32, current_time: f64) -> String {
        self.inner
            .get_control_lease_holder(companion_id, current_time)
    }

    // Milestone M5: Telemetry Lab, GenUI & MCP Bridge
    #[napi]
    pub fn lab_toggle_bounding_boxes(&mut self) -> bool {
        self.inner.toggle_telemetry_bounding_boxes()
    }

    #[napi]
    pub fn lab_get_telemetry_snapshot(&self) -> Result<String> {
        let snap = self.inner.get_telemetry_hud_snapshot();
        serde_json::to_string(&snap).map_err(|e| napi::Error::from_reason(e.to_string()))
    }

    #[napi]
    pub fn lab_log_error(&self, subsystem: String, code: i32, msg: String, severity: u32) {
        let sev = match severity {
            0 => ghostnshell_lab::ErrorSeverity::Trace,
            1 => ghostnshell_lab::ErrorSeverity::Debug,
            2 => ghostnshell_lab::ErrorSeverity::Info,
            3 => ghostnshell_lab::ErrorSeverity::Warning,
            4 => ghostnshell_lab::ErrorSeverity::Error,
            _ => ghostnshell_lab::ErrorSeverity::Critical,
        };
        self.inner.log_telemetry_error(&subsystem, code, &msg, sev);
    }

    #[napi]
    pub fn lab_mcp_client_request(&self, request_json: String) -> String {
        self.inner.handle_mcp_client_request(&request_json)
    }

    #[napi]
    pub fn lab_inbound_mcp_execute(
        &self,
        tool_name: String,
        params_json: String,
        current_time: f64,
    ) -> String {
        self.inner
            .execute_inbound_mcp_tool(&tool_name, &params_json, current_time)
    }

    #[napi]
    pub fn settings_resolve(&self, companion_id: String, is_main: bool) -> Result<String> {
        let eff = self
            .inner
            .resolve_companion_settings(&companion_id, is_main);
        serde_json::to_string(&eff).map_err(|e| napi::Error::from_reason(e.to_string()))
    }
}

#[cfg(feature = "node_bindings")]
#[napi]
pub struct CompanionSession {
    session: crate::session::Session,
}

#[cfg(feature = "node_bindings")]
#[napi]
impl CompanionSession {
    #[napi(constructor)]
    pub fn new() -> Self {
        Self {
            session: crate::session::Session::new(1, 1),
        }
    }

    #[napi]
    pub fn call(&mut self, request: String) -> Result<String> {
        self.session
            .call(&request)
            .ok_or_else(|| Error::from_reason("Missing runtime reply"))
    }
}
