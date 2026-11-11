use ghostnshell_ui::{
    ControlLeaseManager, ControlPriority, NotificationBubbleManager, ShellUiEvent,
    ShellUiStateMachine, UiStyleCompliance,
};

#[test]
fn test_adversarial_ui_state_machine_1000_pointer_events() {
    let mut sm = ShellUiStateMachine::new(100.0, 500.0);

    // Sequence of 500 drags and 500 clicks
    for i in 0..500 {
        // Drag: 20px displacement
        sm.on_pointer_down(100.0, 500.0);
        sm.on_pointer_move(120.0, 500.0);
        let ev = sm.on_pointer_up(i as f64);
        assert_eq!(ev, ShellUiEvent::DragCompleted);
        assert!(!sm.button_tray_open, "Drag must never open button tray");

        // Click: 1px displacement
        sm.on_pointer_down(100.0, 500.0);
        sm.on_pointer_move(101.0, 500.0);
        let ev2 = sm.on_pointer_up(i as f64);
        assert_eq!(ev2, ShellUiEvent::ButtonTrayOpened);
        assert!(sm.button_tray_open);

        // Click again: closes
        sm.on_pointer_down(100.0, 500.0);
        let ev3 = sm.on_pointer_up(i as f64);
        assert_eq!(ev3, ShellUiEvent::UiClosed);
        assert!(!sm.button_tray_open);
    }
}

#[test]
fn test_adversarial_exponential_backoff_clamp_at_k100() {
    let dur_k0 = NotificationBubbleManager::calculate_snooze_duration(0);
    assert_eq!(dur_k0, 5.0);

    let dur_k1 = NotificationBubbleManager::calculate_snooze_duration(1);
    assert_eq!(dur_k1, 10.0);

    let dur_k5 = NotificationBubbleManager::calculate_snooze_duration(5);
    assert_eq!(dur_k5, 160.0);

    let dur_k6 = NotificationBubbleManager::calculate_snooze_duration(6);
    assert_eq!(dur_k6, 300.0);

    // Extreme k = 100 clamped safely at 300.0 without numerical overflow
    let dur_k100 = NotificationBubbleManager::calculate_snooze_duration(100);
    assert_eq!(dur_k100, 300.0);
}

#[test]
fn test_adversarial_control_lease_preemption_cascade() {
    let mut mgr = ControlLeaseManager::new("antigravity");

    // Autonomous -> Scheduled (allowed)
    assert!(mgr.request_control(ControlPriority::ScheduledBehavior, "sched_1", 10.0, 0.0));
    assert_eq!(mgr.lease_holder, "sched_1");

    // Scheduled -> AntigravitySession (allowed)
    assert!(mgr.request_control(ControlPriority::AntigravitySession, "agent_1", 20.0, 1.0));
    assert_eq!(mgr.lease_holder, "agent_1");

    // AntigravitySession -> Scheduled (rejected: lower priority)
    assert!(!mgr.request_control(ControlPriority::ScheduledBehavior, "sched_2", 10.0, 2.0));
    assert_eq!(mgr.lease_holder, "agent_1");

    // User Grab (preempts everything)
    mgr.user_grab_start(3.0);
    assert_eq!(mgr.current_priority, ControlPriority::UserGrab);

    // Antigravity cannot move while user grab is active
    let err = mgr.try_move(100.0, 100.0, 4.0);
    assert_eq!(err, Err("Preempted by user grab"));

    // Release user grab
    mgr.user_grab_end();
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);

    // Now moves succeed
    assert!(mgr.try_move(100.0, 100.0, 5.0).is_ok());
}

#[test]
fn test_adversarial_zero_border_policy_linter() {
    let valid_css_1 = ".card { border: none !important; backdrop-filter: blur(24px); }";
    assert!(UiStyleCompliance::validate_style_compliance(valid_css_1));

    let valid_css_2 = "div.tray { backdrop-filter: blur(24px); border: none !important; background: transparent; }";
    assert!(UiStyleCompliance::validate_style_compliance(valid_css_2));

    // Reject border violations
    let invalid_css_1 =
        ".card { border: 1px solid rgba(255,255,255,0.2); backdrop-filter: blur(24px); }";
    assert!(!UiStyleCompliance::validate_style_compliance(invalid_css_1));

    let invalid_css_2 = ".card { border: none !important; }"; // Missing blur
    assert!(!UiStyleCompliance::validate_style_compliance(invalid_css_2));
}
