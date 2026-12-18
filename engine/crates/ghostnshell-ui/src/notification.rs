use serde::{Deserialize, Serialize};

/// Chat Notification Bubble Click Result (Message-First L2 Modal).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum BubbleClickResult {
    MessageOpenedAndAddressed,
    NoMessages,
}

impl BubbleClickResult {
    #[allow(non_upper_case_globals)]
    pub const ChatOpenedAndAddressed: Self = Self::MessageOpenedAndAddressed;
}

/// Chat Notification Bubble State, Intermittent Peek/Rest Cadence, and Exponential Backoff Manager.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct NotificationBubbleManager {
    pub unread_message_count: u32,
    /// L5 Talk Composer open state (`chat_open`).
    pub chat_dialog_open: bool,
    /// L2 Standalone Companion Chat Message Modal open state (`message_modal_open`).
    #[serde(default)]
    pub message_modal_open: bool,
    pub k: u32,
    pub snooze_until: f64,
    #[serde(default)]
    pub ambient_peek_start: f64,
    #[serde(default)]
    pub ambient_peek_end: f64,
    #[serde(default)]
    pub ambient_cycle_idx: u32,
    #[serde(default)]
    pub ambient_needs_anchor: bool,
    #[serde(default)]
    pub hover_grace_applied: bool,
    /// Consecutive unacknowledged autonomous messages on this shell (drastic slowdown >= 2).
    #[serde(default)]
    pub ignored_autonomous_count: u32,
}

impl Default for NotificationBubbleManager {
    fn default() -> Self {
        Self::new()
    }
}

impl NotificationBubbleManager {
    pub const MAX_UNREAD_PER_SHELL: u32 = 2;
    pub const INITIAL_PEEK_SECS: f64 = 5.2;
    pub const REMINDER_PEEK_SECS: f64 = 3.8;
    pub const HOVER_GRACE_SECS: f64 = 3.2;

    pub fn new() -> Self {
        Self {
            unread_message_count: 0,
            chat_dialog_open: false,
            message_modal_open: false,
            k: 0,
            snooze_until: 0.0,
            ambient_peek_start: 0.0,
            ambient_peek_end: 0.0,
            ambient_cycle_idx: 0,
            ambient_needs_anchor: false,
            hover_grace_applied: false,
            ignored_autonomous_count: 0,
        }
    }

    /// Per-shell cooldown (in seconds) after `ignored_count` unacknowledged autonomous messages:
    /// `0 -> 0s`, `1 -> 15s`, `2 -> >= 300s (5m)`, `3 -> >= 900s (15m)`, `4+ -> >= 1800s (30m)`.
    #[inline]
    pub fn compute_ignored_cooldown_secs(ignored_count: u32, base_secs: u64) -> u64 {
        let base = base_secs.max(5);
        match ignored_count {
            0 => 0,
            1 => 15_u64.max(((base as f64) * 1.2).round() as u64),
            2 => 300_u64.max(base.saturating_mul(12)),
            3 => 900_u64.max(base.saturating_mul(36)),
            _ => 1800_u64.max(base.saturating_mul(72)),
        }
    }

    /// Calculate exponential backoff duration in seconds:
    /// $T_k = \min(300.0, 5.0 \cdot 2^k)$
    #[inline]
    pub fn calculate_snooze_duration(k: u32) -> f64 {
        if k >= 6 {
            300.0
        } else {
            5.0 * (2.0f64.powi(k as i32)).min(60.0)
        }
    }

    /// Progressive quiet-rest interval between intermittent ambient peeks:
    /// $\min(45.0, \text{round}(12.0 \cdot 1.65^{\text{cycle}}))$ -> `[12s, 20s, 33s, 45s]`.
    #[inline]
    pub fn calculate_ambient_rest_duration(cycle_idx: u32) -> f64 {
        let clamped_idx = cycle_idx.min(16) as i32;
        45.0_f64.min((12.0 * 1.65_f64.powi(clamped_idx)).round())
    }

    /// Pure deterministic cadence evaluator returning `(visible, peek_start, peek_end, cycle_idx, hover_grace_applied)`.
    fn evaluate_cadence(&self, current_time: f64, is_snoozed: bool) -> (bool, f64, f64, u32, bool) {
        if self.unread_message_count == 0
            || is_snoozed
            || self.chat_dialog_open
            || self.message_modal_open
            || current_time < self.snooze_until
        {
            return (
                false,
                self.ambient_peek_start,
                self.ambient_peek_end,
                self.ambient_cycle_idx,
                self.hover_grace_applied,
            );
        }

        let mut start = self.ambient_peek_start;
        let mut end = self.ambient_peek_end;
        let mut cycle = self.ambient_cycle_idx;
        let mut grace = self.hover_grace_applied;

        if self.ambient_needs_anchor || end <= start || current_time < start {
            start = self.snooze_until.max(current_time);
            end = start + Self::INITIAL_PEEK_SECS;
            cycle = 0;
            grace = false;
        }

        let mut safety = 0u32;
        while current_time >= end && safety < 2048 {
            let rest = Self::calculate_ambient_rest_duration(cycle);
            let next_start = end + rest;
            let next_end = next_start + Self::REMINDER_PEEK_SECS;
            if current_time < next_start {
                return (false, start, end, cycle, grace);
            }
            cycle = cycle.saturating_add(1);
            start = next_start;
            end = next_end;
            grace = false;
            safety += 1;
        }

        // If `current_time` jumped far into the future past 2048 cycles, compute modulo steady-state 45s+3.8s period
        if current_time >= end {
            let period = 45.0 + Self::REMINDER_PEEK_SECS;
            let rem = (current_time - end) % period;
            if rem < 45.0 {
                return (false, start, end, cycle, false);
            }
            let steady_start = current_time - (rem - 45.0);
            let steady_end = steady_start + Self::REMINDER_PEEK_SECS;
            return (true, steady_start, steady_end, cycle.max(4), false);
        }

        let visible = current_time >= start && current_time < end;
        (visible, start, end, cycle, grace)
    }

    /// Mutably advance and persist the intermittent peek/rest cadence state at `current_time`.
    pub fn advance_cadence(&mut self, current_time: f64, is_snoozed: bool) -> bool {
        if self.unread_message_count == 0 {
            return false;
        }
        if self.ambient_needs_anchor && current_time >= self.snooze_until && !is_snoozed {
            self.ambient_peek_start = self.snooze_until.max(current_time);
            self.ambient_peek_end = self.ambient_peek_start + Self::INITIAL_PEEK_SECS;
            self.ambient_cycle_idx = 0;
            self.ambient_needs_anchor = false;
            self.hover_grace_applied = false;
        }
        let (vis, start, end, cycle, grace) = self.evaluate_cadence(current_time, is_snoozed);
        if !self.ambient_needs_anchor && current_time >= self.snooze_until && !is_snoozed {
            self.ambient_peek_start = start;
            self.ambient_peek_end = end;
            self.ambient_cycle_idx = cycle;
            self.hover_grace_applied = grace;
        }
        vis
    }

    /// Apply `+3.2s` hover grace once per active L1a peek (`"hover_notif"`).
    pub fn apply_hover_grace(&mut self, hovered: bool, current_time: f64, is_snoozed: bool) {
        let vis = self.advance_cadence(current_time, is_snoozed);
        if hovered && vis && !self.hover_grace_applied {
            self.ambient_peek_end += Self::HOVER_GRACE_SECS;
            self.hover_grace_applied = true;
        }
    }

    /// Check if notification bubble is visible at `current_time` with companion snooze flag.
    #[inline]
    pub fn is_visible_with_snooze(&self, current_time: f64, is_snoozed: bool) -> bool {
        self.evaluate_cadence(current_time, is_snoozed).0
    }

    /// Check if notification bubble is visible at `current_time` (awake companion).
    #[inline]
    pub fn is_visible(&self, current_time: f64) -> bool {
        self.evaluate_cadence(current_time, false).0
    }

    /// Record unaddressed open/close cycle on shell UI.
    ///
    /// Triggers exponential snooze backoff $T_k$, increments $k$, and hides bubble until `snooze_until`,
    /// after which a fresh `5.2s` peek begins.
    pub fn trigger_unaddressed_snooze(&mut self, current_time: f64) -> f64 {
        if self.unread_message_count > 0 {
            let duration = Self::calculate_snooze_duration(self.k);
            self.snooze_until = current_time + duration;
            self.k = self.k.saturating_add(1);
            self.ambient_peek_start = self.snooze_until;
            self.ambient_peek_end = self.snooze_until + Self::INITIAL_PEEK_SECS;
            self.ambient_cycle_idx = 0;
            self.ambient_needs_anchor = false;
            self.hover_grace_applied = false;
            duration
        } else {
            0.0
        }
    }

    /// Direct click on notification bubble (Message-First!):
    ///
    /// - Opens standalone L2 Message Modal (`message_modal_open = true`).
    /// - Keeps L5 Talk Composer closed (`chat_dialog_open = false`).
    /// - Resets unread message count to 0 and backoff counter $k = 0$.
    /// - Clears snooze and ambient peek timers.
    pub fn on_bubble_click(&mut self) -> BubbleClickResult {
        if self.unread_message_count > 0 {
            self.message_modal_open = true;
            self.chat_dialog_open = false;
            self.unread_message_count = 0;
            self.ignored_autonomous_count = 0;
            self.k = 0;
            self.snooze_until = 0.0;
            self.ambient_peek_start = 0.0;
            self.ambient_peek_end = 0.0;
            self.ambient_cycle_idx = 0;
            self.ambient_needs_anchor = false;
            self.hover_grace_applied = false;
            BubbleClickResult::MessageOpenedAndAddressed
        } else {
            BubbleClickResult::NoMessages
        }
    }

    /// Push an incoming unread message anchored at `current_time` (`5.2s` initial peek, capped at `MAX_UNREAD_PER_SHELL = 2`).
    pub fn push_incoming_message_at(&mut self, current_time: f64) {
        let was_at_cap = self.unread_message_count >= Self::MAX_UNREAD_PER_SHELL;
        self.unread_message_count = self
            .unread_message_count
            .saturating_add(1)
            .min(Self::MAX_UNREAD_PER_SHELL);
        self.ignored_autonomous_count = self.ignored_autonomous_count.saturating_add(1);
        if !was_at_cap {
            let start = self.snooze_until.max(current_time);
            self.ambient_peek_start = start;
            self.ambient_peek_end = start + Self::INITIAL_PEEK_SECS;
            self.ambient_cycle_idx = 0;
            self.ambient_needs_anchor = false;
            self.hover_grace_applied = false;
        }
    }

    /// Push an incoming unread message (anchors initial `5.2s` peek on next timestamp evaluation, capped at `MAX_UNREAD_PER_SHELL = 2`).
    pub fn push_incoming_message(&mut self) {
        let was_at_cap = self.unread_message_count >= Self::MAX_UNREAD_PER_SHELL;
        self.unread_message_count = self
            .unread_message_count
            .saturating_add(1)
            .min(Self::MAX_UNREAD_PER_SHELL);
        self.ignored_autonomous_count = self.ignored_autonomous_count.saturating_add(1);
        if !was_at_cap {
            self.ambient_needs_anchor = true;
            self.ambient_cycle_idx = 0;
            self.hover_grace_applied = false;
        }
    }

    /// Clear all unread state and reset timers (e.g. when entering Snooze or acknowledging).
    pub fn clear_all(&mut self) {
        self.unread_message_count = 0;
        self.ignored_autonomous_count = 0;
        self.k = 0;
        self.snooze_until = 0.0;
        self.ambient_peek_start = 0.0;
        self.ambient_peek_end = 0.0;
        self.ambient_cycle_idx = 0;
        self.ambient_needs_anchor = false;
        self.hover_grace_applied = false;
    }
}
