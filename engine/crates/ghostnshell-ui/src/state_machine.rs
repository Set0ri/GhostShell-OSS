use crate::notification::NotificationBubbleManager;
use serde::{Deserialize, Serialize};

/// UI events emitted by shell pointer interaction state machine.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ShellUiEvent {
    DragCompleted,
    TrayOpened,
    SwitchedToTray,
    CompanionWoken,
    UiClosed,
}

impl ShellUiEvent {
    #[allow(non_upper_case_globals)]
    pub const ButtonTrayOpened: Self = Self::TrayOpened;

    pub fn as_str(self) -> &'static str {
        match self {
            Self::DragCompleted => "DragCompleted",
            Self::TrayOpened => "TrayOpened",
            Self::SwitchedToTray => "SwitchedToTray",
            Self::CompanionWoken => "CompanionWoken",
            Self::UiClosed => "UiClosed",
        }
    }
}

/// Deterministic Shell Grab vs Click Ordering State Machine (Canonical 2.0 Shell UI Rig).
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShellUiStateMachine {
    pub button_tray_open: bool,
    #[serde(default)]
    pub expanded_panel_open: bool,
    #[serde(default)]
    pub expanded_mode: Option<String>,
    #[serde(default)]
    pub draft_text: String,
    #[serde(default)]
    pub pending_unread_messages: Vec<String>,
    #[serde(default)]
    pub snooze_zzz_until: f64,
    #[serde(default)]
    pub auto_open_chat_on_unread: bool,
    #[serde(default)]
    pub is_hovered: bool,
    #[serde(default)]
    pub is_notif_hovered: bool,
    pub is_dragging: bool,
    pub drag_start_pos: Option<(f32, f32)>,
    pub shell_x: f32,
    pub shell_y: f32,
    pub bubble: NotificationBubbleManager,
}

impl Default for ShellUiStateMachine {
    fn default() -> Self {
        Self::new(100.0, 500.0)
    }
}

impl ShellUiStateMachine {
    pub const DRAG_THRESHOLD_PX: f32 = 5.0;
    pub const SNOOZE_ZZZ_DURATION_SECS: f64 = 4.8;

    pub fn new(initial_x: f32, initial_y: f32) -> Self {
        Self {
            button_tray_open: false,
            expanded_panel_open: false,
            expanded_mode: None,
            draft_text: String::new(),
            pending_unread_messages: Vec::new(),
            snooze_zzz_until: 0.0,
            auto_open_chat_on_unread: false,
            is_hovered: false,
            is_notif_hovered: false,
            is_dragging: false,
            drag_start_pos: None,
            shell_x: initial_x,
            shell_y: initial_y,
            bubble: NotificationBubbleManager::new(),
        }
    }

    /// Synchronize `expanded_mode` (`Some("vision") | Some("settings") | None`) and `expanded_panel_open`.
    pub fn set_expanded_mode(&mut self, mode: Option<&str>) {
        let normalized = mode.map(str::trim).filter(|s| !s.is_empty()).and_then(|s| {
            match s.to_ascii_lowercase().as_str() {
                "vision" => Some("vision".to_string()),
                "settings" | "controls" => Some("settings".to_string()),
                _ => None,
            }
        });
        self.expanded_panel_open = normalized.is_some();
        self.expanded_mode = normalized;
    }

    /// Tuck open UI chrome during physical drag (`>= 5.0px`) while preserving `draft_text`
    /// and `unread_message_count` without exponential snooze penalty.
    pub fn tuck_open_ui_for_drag(&mut self) {
        self.button_tray_open = false;
        self.expanded_panel_open = false;
        self.expanded_mode = None;
        self.bubble.chat_dialog_open = false;
        self.bubble.message_modal_open = false;
    }

    /// Close all interactive UI chrome without penalizing snooze (used on Snooze entry or Wake).
    pub fn close_all_ui_silent(&mut self) {
        self.button_tray_open = false;
        self.expanded_panel_open = false;
        self.expanded_mode = None;
        self.bubble.chat_dialog_open = false;
        self.bubble.message_modal_open = false;
    }

    /// Returns `true` when user attention (pointer hover, active pointer press before drag,
    /// or interactive Shell UI chrome: 3-Button Tray, Expanded Drawer, Talk Composer) holds
    /// an awake, non-dragged companion calmly in place so it stops running/walking/foraging.
    pub fn is_attentive_hold_active(&self, is_snoozed: bool) -> bool {
        !is_snoozed
            && !self.is_dragging
            && (self.is_hovered
                || self.is_notif_hovered
                || self.drag_start_pos.is_some()
                || self.button_tray_open
                || self.expanded_panel_open
                || self.expanded_mode.is_some()
                || self.bubble.chat_dialog_open)
    }

    /// Remaining milliseconds (`0..=4800`) of the initial `4.8s` snooze `Zzz` wave.
    pub fn snooze_zzz_remaining_ms(&self, current_time: f64, is_snoozed: bool) -> u32 {
        if !is_snoozed || current_time >= self.snooze_zzz_until {
            return 0;
        }
        let rem_ms = ((self.snooze_zzz_until - current_time) * 1000.0).round();
        if !rem_ms.is_finite() || rem_ms <= 0.0 {
            0
        } else {
            (rem_ms as u32).min(4800)
        }
    }

    /// User presses pointer down on shell.
    pub fn on_pointer_down(&mut self, x: f32, y: f32) {
        if x.is_finite() && y.is_finite() {
            self.drag_start_pos = Some((x, y));
            self.is_dragging = false;
        }
    }

    /// User moves pointer on an unpinned shell.
    ///
    /// - Before drag mode is engaged, gates `is_dragging = true` on total displacement
    ///   `dist >= 5.0px` from initial `drag_start_pos`, tucking any open UI cleanly
    ///   while preserving `draft_text` and `unread_message_count` without snooze penalty.
    /// - Once `is_dragging == true`, updates shell coordinates smoothly 1:1 on every
    ///   finite move without 5px staircasing!
    pub fn on_pointer_move(&mut self, x: f32, y: f32) {
        if !x.is_finite() || !y.is_finite() {
            return;
        }
        if let Some((ref_x, ref_y)) = self.drag_start_pos {
            let dx = x - ref_x;
            let dy = y - ref_y;
            if !dx.is_finite() || !dy.is_finite() {
                return;
            }
            if self.is_dragging {
                self.shell_x += dx;
                self.shell_y += dy;
                self.drag_start_pos = Some((x, y));
            } else {
                let dist = (dx * dx + dy * dy).sqrt();
                if dist.is_finite() && dist >= Self::DRAG_THRESHOLD_PX {
                    self.is_dragging = true;
                    self.tuck_open_ui_for_drag();
                    self.shell_x += dx;
                    self.shell_y += dy;
                    self.drag_start_pos = Some((x, y));
                }
            }
        }
    }

    /// User releases pointer (awake companion).
    pub fn on_pointer_up(&mut self, current_time: f64) -> ShellUiEvent {
        self.on_pointer_up_with_snooze(current_time, false)
    }

    /// User releases pointer with companion `is_snoozed` flag:
    /// - If `is_dragging`: returns `DragCompleted`.
    /// - If `< 5.0px` click while `is_snoozed`: **1-Click Wake** (`CompanionWoken`, UI stays closed!).
    /// - Otherwise resolves canonical 3-Case Shell Click (`SwitchedToTray`, `UiClosed`, `TrayOpened`).
    pub fn on_pointer_up_with_snooze(
        &mut self,
        current_time: f64,
        is_snoozed: bool,
    ) -> ShellUiEvent {
        if self.is_dragging {
            self.is_dragging = false;
            self.drag_start_pos = None;
            return ShellUiEvent::DragCompleted;
        }

        self.drag_start_pos = None;
        if is_snoozed {
            self.snooze_zzz_until = 0.0;
            self.close_all_ui_silent();
            return ShellUiEvent::CompanionWoken;
        }
        self.handle_shell_click(current_time)
    }

    /// Core Shell Click Logic (Canonical 2.0 Specification):
    /// - **Case B (`button_tray_open || expanded_mode.is_some() || expanded_panel_open`)**:
    ///   Close everything (`button_tray_open = false, expanded_mode = None, chat_open = false,
    ///   message_modal_open = false`) to Pure Ambient Idle (`UiClosed`) + exponential snooze if unaddressed unread.
    /// - **Case A (`chat_open && !wing_open`) — Flow 1**:
    ///   Close BOTH `chat_open = false` & `message_modal_open = false` (preserving `draft_text`)
    ///   and immediately open `button_tray_open = true, expanded_mode = None` (`SwitchedToTray`).
    /// - **Case C (Idle or standalone `message_modal_open == true && !chat_open`) — Variant B**:
    ///   Open `button_tray_open = true` while **keeping standalone `message_modal_open` open** (`TrayOpened`).
    pub fn handle_shell_click(&mut self, current_time: f64) -> ShellUiEvent {
        let wing_open =
            self.button_tray_open || self.expanded_panel_open || self.expanded_mode.is_some();
        if wing_open {
            self.button_tray_open = false;
            self.expanded_panel_open = false;
            self.expanded_mode = None;
            self.bubble.chat_dialog_open = false;
            self.bubble.message_modal_open = false;
            self.bubble.trigger_unaddressed_snooze(current_time);
            ShellUiEvent::UiClosed
        } else if self.bubble.chat_dialog_open {
            self.bubble.chat_dialog_open = false;
            self.bubble.message_modal_open = false;
            self.button_tray_open = true;
            self.expanded_panel_open = false;
            self.expanded_mode = None;
            ShellUiEvent::SwitchedToTray
        } else {
            self.button_tray_open = true;
            self.expanded_panel_open = false;
            self.expanded_mode = None;
            if self.auto_open_chat_on_unread && self.bubble.unread_message_count > 0 {
                let _ = self.bubble.on_bubble_click();
            }
            ShellUiEvent::TrayOpened
        }
    }
}
