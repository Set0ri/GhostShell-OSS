pub mod lease;
pub mod multimodal;
pub mod notification;
pub mod state_machine;
pub mod style;

pub use lease::{ControlLeaseManager, ControlPriority};
pub use multimodal::{
    AttachmentPort, AudioRecordingPort, MicPortState, MultimodalSensoryHub, ScreensharePort,
    ScreenshotPort,
};
pub use notification::{BubbleClickResult, NotificationBubbleManager};
pub use state_machine::{ShellUiEvent, ShellUiStateMachine};
pub use style::{
    LiquidGlassSurfaceTokens, UiStyleCompliance, AMBIENT_SHADOW, LIQUID_GLASS_BLUR,
    TRANSLUCENT_PAPER_BG, ZERO_BORDER_CSS,
};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_zero_border_and_liquid_glass_style_compliance() {
        assert_eq!(ZERO_BORDER_CSS, "border: none !important;");
        assert_eq!(LIQUID_GLASS_BLUR, "backdrop-filter: blur(24px);");

        let generated_css = UiStyleCompliance::generate_card_css(".ghost-tray-card", 16);
        assert!(UiStyleCompliance::validate_style_compliance(&generated_css));
        assert!(generated_css.contains("border: none !important;"));
        assert!(generated_css.contains("backdrop-filter: blur(24px);"));

        // Reject styles with border
        let bad_css = ".card { border: 1px solid #ccc; backdrop-filter: blur(24px); }";
        assert!(!UiStyleCompliance::validate_style_compliance(bad_css));
    }

    #[test]
    fn test_shell_grab_vs_click_ordering_state_machine() {
        let mut sm = ShellUiStateMachine::new(100.0, 500.0);
        assert!(!sm.button_tray_open);

        // 1. Drag move >= 5px
        sm.on_pointer_down(100.0, 500.0);
        sm.on_pointer_move(120.0, 510.0);
        assert!(sm.is_dragging);
        let ev = sm.on_pointer_up(1.0);
        assert_eq!(ev, ShellUiEvent::DragCompleted);
        assert!(!sm.button_tray_open, "Drag must NOT open tray");
        assert_eq!(sm.shell_x, 120.0);

        // 2. Click (< 5px move) opens collapsed tray
        sm.on_pointer_down(120.0, 510.0);
        sm.on_pointer_move(121.0, 510.5);
        let ev2 = sm.on_pointer_up(2.0);
        assert_eq!(ev2, ShellUiEvent::ButtonTrayOpened);
        assert!(sm.button_tray_open);

        // 3. Click when tray is open closes it
        sm.on_pointer_down(120.0, 510.0);
        let ev3 = sm.on_pointer_up(3.0);
        assert_eq!(ev3, ShellUiEvent::UiClosed);
        assert!(!sm.button_tray_open);

        // 4. Smooth sub-pixel updates once drag threshold (>= 5px) is crossed (no 5px staircasing)
        sm.on_pointer_down(120.0, 510.0);
        sm.on_pointer_move(125.0, 510.0); // crosses 5px -> shell_x = 125.0
        sm.on_pointer_move(126.5, 511.25); // 1.5px move -> must update smoothly!
        assert!((sm.shell_x - 126.5).abs() < 1e-4);
        assert!((sm.shell_y - 511.25).abs() < 1e-4);
        assert_eq!(sm.on_pointer_up(4.0), ShellUiEvent::DragCompleted);

        // 5. Message-First Bubble Click + Variant B & Flow 1 Shell Click Ordering:
        //    Clicking bubble opens standalone message_modal_open (chat_dialog_open stays false).
        //    Clicking shell while standalone message_modal_open is open enters Variant B (TrayOpened, keeping message_modal_open).
        //    Clicking shell again closes everything (UiClosed).
        //    When chat_dialog_open (Talk Composer) is open and tray is closed, clicking shell switches 1-click to Tray (SwitchedToTray), preserving draft_text!
        sm.bubble.push_incoming_message();
        assert_eq!(
            sm.bubble.on_bubble_click(),
            BubbleClickResult::MessageOpenedAndAddressed
        );
        assert!(sm.bubble.message_modal_open);
        assert!(!sm.bubble.chat_dialog_open);
        assert!(!sm.button_tray_open);
        assert_eq!(sm.handle_shell_click(5.0), ShellUiEvent::TrayOpened);
        assert!(sm.button_tray_open && sm.bubble.message_modal_open && !sm.bubble.chat_dialog_open);
        assert_eq!(sm.handle_shell_click(6.0), ShellUiEvent::UiClosed);
        assert!(
            !sm.button_tray_open && !sm.bubble.message_modal_open && !sm.bubble.chat_dialog_open
        );

        sm.draft_text = "unsent draft".to_string();
        sm.bubble.chat_dialog_open = true;
        sm.bubble.message_modal_open = true;
        assert_eq!(sm.handle_shell_click(7.0), ShellUiEvent::SwitchedToTray);
        assert!(
            sm.button_tray_open && !sm.bubble.chat_dialog_open && !sm.bubble.message_modal_open
        );
        assert_eq!(sm.draft_text, "unsent draft");
    }

    #[test]
    fn test_notification_bubble_backoff_and_direct_click() {
        let mut mgr = NotificationBubbleManager::new();

        // Disappears immediately at 0 messages
        assert_eq!(mgr.unread_message_count, 0);
        assert!(!mgr.is_visible(10.0));

        // Message arrives
        mgr.push_incoming_message();
        assert!(mgr.is_visible(10.0));

        // Unaddressed snooze backoff calculation: T_k = min(300, 5 * 2^k)
        let expected_durations = [5.0, 10.0, 20.0, 40.0, 80.0, 160.0, 300.0, 300.0];
        for (k, &expected) in expected_durations.iter().enumerate() {
            let dur = NotificationBubbleManager::calculate_snooze_duration(k as u32);
            assert_eq!(dur, expected, "Duration mismatch at k={}", k);
        }

        // Cycle 1: trigger snooze at t=10.0
        let dur1 = mgr.trigger_unaddressed_snooze(10.0);
        assert_eq!(dur1, 5.0);
        assert_eq!(mgr.k, 1);
        assert_eq!(mgr.snooze_until, 15.0);
        assert!(!mgr.is_visible(12.0));
        assert!(mgr.is_visible(15.5));

        // Direct click on bubble opens standalone message modal (Message-First) and resets backoff
        let click_res = mgr.on_bubble_click();
        assert_eq!(click_res, BubbleClickResult::MessageOpenedAndAddressed);
        assert!(mgr.message_modal_open);
        assert!(!mgr.chat_dialog_open);
        assert_eq!(mgr.unread_message_count, 0);
        assert_eq!(mgr.k, 0);
        assert_eq!(mgr.snooze_until, 0.0);
    }

    #[test]
    fn test_multimodal_sensory_port_hub() {
        let mut hub = MultimodalSensoryHub::new();
        assert_eq!(hub.mic_state, MicPortState::Idle);

        hub.set_mic_state(MicPortState::Listening);
        assert_eq!(hub.mic_state, MicPortState::Listening);

        hub.add_attachment(AttachmentPort {
            file_id: "att_1".to_string(),
            filename: "photo.jpg".to_string(),
            mime_type: "image/jpeg".to_string(),
            byte_size: 2048,
            data_preview: None,
        });
        assert_eq!(hub.attachments.len(), 1);

        hub.record_screenshot(1, 100.0, 1920, 1080, [0.0, 0.0, 1920.0, 1080.0], None);
        assert_eq!(hub.screenshots.len(), 1);

        hub.record_audio(1, 2.5, 44100, 2, 44100 * 4);
        assert_eq!(hub.recordings.len(), 1);

        hub.set_screenshare("disp_main", 0, 60, true);
        assert!(hub.screenshare.as_ref().unwrap().is_active);
    }

    #[test]
    fn test_deterministic_control_lease_preemption_hierarchy() {
        let mut lease = ControlLeaseManager::new("antigravity");
        assert_eq!(lease.current_priority, ControlPriority::Autonomous);

        // Scheduled takes over from Autonomous
        let ok1 = lease.request_control(ControlPriority::ScheduledBehavior, "clock", 10.0, 0.0);
        assert!(ok1);
        assert_eq!(lease.lease_holder, "clock");

        // Antigravity takes over from Scheduled
        let ok2 =
            lease.request_control(ControlPriority::AntigravitySession, "agy_agent", 30.0, 1.0);
        assert!(ok2);
        assert_eq!(lease.lease_holder, "agy_agent");

        // Lower priority rejected
        let ok3 =
            lease.request_control(ControlPriority::ScheduledBehavior, "other_clock", 10.0, 2.0);
        assert!(!ok3);
        assert_eq!(lease.lease_holder, "agy_agent");

        // User Grab immediately preempts Antigravity
        lease.user_grab_start(3.0);
        assert_eq!(lease.current_priority, ControlPriority::UserGrab);
        assert_eq!(lease.lease_holder, "user_grab");

        // Agent commands are preempted and rejected while user is grabbing
        let move_res = lease.try_move(300.0, 400.0, 4.0);
        assert!(move_res.is_err());
        assert_eq!(move_res.unwrap_err(), "Preempted by user grab");

        // Releasing user grab restores autonomous
        lease.user_grab_end();
        assert_eq!(lease.current_priority, ControlPriority::Autonomous);
        assert_eq!(lease.lease_holder, "autonomous");

        // Commands now succeed
        let move_ok = lease.try_move(300.0, 400.0, 5.0);
        assert!(move_ok.is_ok());
        assert_eq!(lease.x, 300.0);
    }
}
