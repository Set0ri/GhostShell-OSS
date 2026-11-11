use ghostnshell_ui::{
    BubbleClickResult, ControlLeaseManager, ControlPriority, NotificationBubbleManager,
    ShellUiEvent, ShellUiStateMachine,
};
use parking_lot::Mutex;
use std::sync::atomic::{AtomicBool, AtomicUsize, Ordering};
use std::sync::Arc;
use std::thread;
use std::time::{Duration, Instant};

// ============================================================================
// 1. SHELL GRAB VS CLICK THRESHOLD (4.9px vs 5.1px) & TRAY TOGGLING INVARIANTS
// ============================================================================

#[test]
fn test_empirical_shell_grab_threshold_boundary_4_9px_vs_5_1px() {
    let mut sm = ShellUiStateMachine::new(100.0, 500.0);

    // Sub-threshold test: 0.0px displacement (pure click)
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(100.0, 500.0);
    assert!(!sm.is_dragging, "0px move must NOT enter dragging");
    let ev_click_0 = sm.on_pointer_up(1.0);
    assert_eq!(
        ev_click_0,
        ShellUiEvent::ButtonTrayOpened,
        "0px move must register as click opening tray"
    );
    assert!(sm.button_tray_open);

    // Sub-threshold test: 4.9px displacement along X-axis
    // Tray is currently OPEN; clicking it must close it!
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(104.9, 500.0);
    assert!(
        !sm.is_dragging,
        "4.9px move must NOT enter dragging (threshold is 5.0px)"
    );
    let ev_click_49 = sm.on_pointer_up(2.0);
    assert_eq!(
        ev_click_49,
        ShellUiEvent::UiClosed,
        "4.9px move on open tray must register as click closing tray"
    );
    assert!(!sm.button_tray_open);

    // Sub-threshold test: 4.99px displacement
    // Tray is currently CLOSED; clicking it must open it!
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(104.99, 500.0);
    assert!(!sm.is_dragging, "4.99px move must NOT enter dragging");
    let ev_click_499 = sm.on_pointer_up(3.0);
    assert_eq!(ev_click_499, ShellUiEvent::ButtonTrayOpened);
    assert!(sm.button_tray_open);

    // Super-threshold test: 5.0px exact threshold (tucks open UI during grab while preserving draft & unread without snooze penalty)
    sm.draft_text = "keep-me".to_string();
    sm.bubble.push_incoming_message();
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(105.0, 500.0);
    assert!(sm.is_dragging, "5.0px move MUST enter dragging");
    let ev_drag_50 = sm.on_pointer_up(4.0);
    assert_eq!(
        ev_drag_50,
        ShellUiEvent::DragCompleted,
        "5.0px move must complete as drag"
    );
    assert!(
        !sm.button_tray_open,
        "Drag >= 5.0px must tuck open UI cleanly"
    );
    assert_eq!(
        sm.draft_text, "keep-me",
        "Drag tuck must preserve draft_text"
    );
    assert_eq!(
        sm.bubble.unread_message_count, 1,
        "Drag tuck must preserve unread count"
    );
    assert_eq!(sm.bubble.k, 0, "Drag tuck must NOT penalize unread snooze");

    // Re-open tray via click, then super-threshold 5.1px displacement along X-axis
    sm.on_pointer_down(105.0, 500.0);
    assert_eq!(sm.on_pointer_up(4.5), ShellUiEvent::TrayOpened);
    assert!(sm.button_tray_open);
    sm.on_pointer_down(105.0, 500.0);
    sm.on_pointer_move(110.1, 500.0);
    assert!(sm.is_dragging, "5.1px move MUST enter dragging");
    let ev_drag_51 = sm.on_pointer_up(5.0);
    assert_eq!(
        ev_drag_51,
        ShellUiEvent::DragCompleted,
        "5.1px move must complete as drag"
    );
    assert!(
        !sm.button_tray_open,
        "Drag >= 5.1px must tuck open tray cleanly"
    );
    assert_eq!(sm.shell_x, 110.1);

    // Drag 5.1px while closed -> must NOT open tray
    sm.on_pointer_down(110.1, 500.0);
    sm.on_pointer_move(115.2, 500.0);
    assert!(sm.is_dragging);
    let ev_drag_closed = sm.on_pointer_up(7.0);
    assert_eq!(ev_drag_closed, ShellUiEvent::DragCompleted);
    assert!(
        !sm.button_tray_open,
        "Drag must NEVER open or expand a closed tray"
    );
}

#[test]
fn test_empirical_shell_grab_omnidirectional_threshold_sweep() {
    let mut sm = ShellUiStateMachine::new(200.0, 200.0);

    // Test 72 discrete angles around 360 degrees
    for step in 0..72 {
        let angle = (step as f32) * (std::f32::consts::PI * 2.0 / 72.0);

        // 1. Sub-threshold: r = 4.9px
        let sub_dx = 4.9 * angle.cos();
        let sub_dy = 4.9 * angle.sin();
        let initial_tray = sm.button_tray_open;

        sm.on_pointer_down(sm.shell_x, sm.shell_y);
        sm.on_pointer_move(sm.shell_x + sub_dx, sm.shell_y + sub_dy);
        assert!(
            !sm.is_dragging,
            "Displacement 4.9px at angle {:.2} must NOT drag",
            angle
        );
        let ev = sm.on_pointer_up(step as f64);
        assert_ne!(ev, ShellUiEvent::DragCompleted);
        assert_eq!(
            sm.button_tray_open, !initial_tray,
            "Sub-5px movement MUST toggle tray"
        );

        // 2. Super-threshold: r = 5.1px
        let super_dx = 5.1 * angle.cos();
        let super_dy = 5.1 * angle.sin();

        sm.on_pointer_down(sm.shell_x, sm.shell_y);
        sm.on_pointer_move(sm.shell_x + super_dx, sm.shell_y + super_dy);
        assert!(
            sm.is_dragging,
            "Displacement 5.1px at angle {:.2} MUST drag",
            angle
        );
        let ev2 = sm.on_pointer_up(step as f64 + 0.5);
        assert_eq!(ev2, ShellUiEvent::DragCompleted);
        assert!(
            !sm.button_tray_open,
            "Super-5px drag MUST tuck open UI cleanly and never open closed UI"
        );
    }
}

#[test]
fn test_empirical_micro_movements_cumulative_invariance() {
    let mut sm = ShellUiStateMachine::new(0.0, 0.0);

    // Micro-movements summing to 4.9px: 49 steps of 0.1px
    sm.on_pointer_down(0.0, 0.0);
    for i in 1..=49 {
        let x = (i as f32) * 0.1;
        sm.on_pointer_move(x, 0.0);
        assert!(
            !sm.is_dragging,
            "Micro-movement at step {} (dist={:.1}px) must not drag",
            i, x
        );
    }
    let ev = sm.on_pointer_up(1.0);
    assert_eq!(
        ev,
        ShellUiEvent::ButtonTrayOpened,
        "49 steps of 0.1px = 4.9px must resolve as click"
    );
    assert!(sm.button_tray_open);

    // Micro-movements crossing 5.0px: 51 steps of 0.1px
    sm.on_pointer_down(0.0, 0.0);
    for i in 1..=51 {
        let x = (i as f32) * 0.1;
        sm.on_pointer_move(x, 0.0);
        if i >= 50 {
            assert!(
                sm.is_dragging,
                "Step {} (dist={:.1}px >= 5.0px) must be dragging",
                i, x
            );
        } else {
            assert!(!sm.is_dragging);
        }
    }
    let ev2 = sm.on_pointer_up(2.0);
    assert_eq!(ev2, ShellUiEvent::DragCompleted);
    assert!(
        !sm.button_tray_open,
        "Drag crossing 5.0px must tuck open tray cleanly"
    );
}

// ============================================================================
// 2. NOTIFICATION BUBBLE EXPONENTIAL BACKOFF & DIRECT CLICK INVARIANTS
// ============================================================================

#[test]
fn test_empirical_notification_bubble_backoff_exact_progression() {
    // Exact specification test:
    // T_k = min(300s, 5s * 2^k)
    // k=0 -> 5s
    // k=1 -> 10s
    // k=2 -> 20s
    // k=3 -> 40s
    // k=4 -> 80s
    // k=5 -> 160s
    // k=6 -> 300s (clamped)
    // k=100 -> 300s (safety, no overflow)

    let expected_schedule = [
        (0, 5.0),
        (1, 10.0),
        (2, 20.0),
        (3, 40.0),
        (4, 80.0),
        (5, 160.0),
        (6, 300.0),
        (7, 300.0),
        (10, 300.0),
        (50, 300.0),
        (100, 300.0),
        (1_000, 300.0),
        (u32::MAX, 300.0),
    ];

    for &(k, expected) in &expected_schedule {
        let dur = NotificationBubbleManager::calculate_snooze_duration(k);
        assert_eq!(
            dur, expected,
            "Snooze duration mismatch for k={}: expected {:.1}s, got {:.1}s",
            k, expected, dur
        );
    }
}

#[test]
fn test_empirical_notification_bubble_zero_messages_immediate_disappearance() {
    let mgr = NotificationBubbleManager::new();

    // Invariant: At 0 unread messages, bubble MUST NEVER be visible regardless of timestamp
    let timestamps = [0.0, 1.0, 100.0, 10_000.0, 1_000_000.0];
    for &t in &timestamps {
        assert!(
            !mgr.is_visible(t),
            "Bubble must be immediately invisible when unread_message_count is 0 at t={}",
            t
        );
    }

    // Direct click when unread count is 0 returns NoMessages and does not open chat
    let mut mgr2 = NotificationBubbleManager::new();
    let res = mgr2.on_bubble_click();
    assert_eq!(res, BubbleClickResult::NoMessages);
    assert!(!mgr2.chat_dialog_open);
}

#[test]
fn test_empirical_notification_bubble_full_snooze_cycle_and_reset() {
    let mut mgr = NotificationBubbleManager::new();

    // 1. Initial state
    assert!(!mgr.is_visible(0.0));

    // 2. Message arrives at t=100.0
    mgr.push_incoming_message();
    assert_eq!(mgr.unread_message_count, 1);
    assert!(mgr.is_visible(100.0));

    // 3. Cycle k=0: Snooze triggered at t=100.0 (duration 5s -> until 105.0)
    let d0 = mgr.trigger_unaddressed_snooze(100.0);
    assert_eq!(d0, 5.0);
    assert_eq!(mgr.k, 1);
    assert_eq!(mgr.snooze_until, 105.0);
    assert!(!mgr.is_visible(100.0));
    assert!(!mgr.is_visible(104.99));
    assert!(mgr.is_visible(105.0));
    assert!(mgr.is_visible(106.0));

    // 4. Cycle k=1: Snooze triggered at t=110.0 (duration 10s -> until 120.0)
    let d1 = mgr.trigger_unaddressed_snooze(110.0);
    assert_eq!(d1, 10.0);
    assert_eq!(mgr.k, 2);
    assert_eq!(mgr.snooze_until, 120.0);
    assert!(!mgr.is_visible(115.0));
    assert!(!mgr.is_visible(119.99));
    assert!(mgr.is_visible(120.0));

    // 5. Cycles k=2 through k=5: 20s, 40s, 80s, 160s
    let expected_steps = [(2, 20.0), (3, 40.0), (4, 80.0), (5, 160.0)];
    let mut current_t = 200.0;
    for (step_k, step_dur) in expected_steps {
        let dur = mgr.trigger_unaddressed_snooze(current_t);
        assert_eq!(dur, step_dur);
        assert_eq!(mgr.k, step_k + 1);
        let expected_until = current_t + step_dur;
        assert_eq!(mgr.snooze_until, expected_until);
        assert!(!mgr.is_visible(expected_until - 0.01));
        assert!(mgr.is_visible(expected_until));
        current_t = expected_until + 10.0;
    }

    // 6. Cycle k=6: Clamped at 300s
    let d6 = mgr.trigger_unaddressed_snooze(current_t);
    assert_eq!(d6, 300.0);
    assert_eq!(mgr.k, 7);
    assert_eq!(mgr.snooze_until, current_t + 300.0);
    assert!(!mgr.is_visible(current_t + 299.9));
    assert!(mgr.is_visible(current_t + 300.0));

    // 7. Direct Click on Bubble opens standalone message modal (Message-First) and resets backoff completely
    let click_res = mgr.on_bubble_click();
    assert_eq!(click_res, BubbleClickResult::MessageOpenedAndAddressed);
    assert!(mgr.message_modal_open);
    assert!(!mgr.chat_dialog_open);
    assert_eq!(mgr.unread_message_count, 0);
    assert_eq!(mgr.k, 0, "Counter k MUST reset to 0 upon addressing");
    assert_eq!(
        mgr.snooze_until, 0.0,
        "Snooze timer MUST clear to 0 upon addressing"
    );
    assert!(
        !mgr.is_visible(current_t + 301.0),
        "Bubble must disappear once addressed"
    );
}

#[test]
fn test_empirical_ui_state_machine_snooze_integration() {
    let mut sm = ShellUiStateMachine::new(100.0, 500.0);

    // Push an unaddressed message
    sm.bubble.push_incoming_message();
    assert!(sm.bubble.is_visible(10.0));

    // User clicks shell: opens tray
    let ev1 = sm.handle_shell_click(10.0);
    assert_eq!(ev1, ShellUiEvent::ButtonTrayOpened);
    assert!(sm.button_tray_open);

    // User clicks shell again without addressing bubble: closes tray and triggers snooze!
    let ev2 = sm.handle_shell_click(12.0);
    assert_eq!(ev2, ShellUiEvent::UiClosed);
    assert!(!sm.button_tray_open);
    assert_eq!(sm.bubble.k, 1);
    assert_eq!(sm.bubble.snooze_until, 17.0); // 12.0 + 5.0s
    assert!(!sm.bubble.is_visible(15.0));
    assert!(sm.bubble.is_visible(17.1));
}

// ============================================================================
// 3. CONTROL LEASE PREEMPTION HIERARCHY & ORDERING
// ============================================================================

#[test]
fn test_empirical_control_lease_strict_ordering_invariants() {
    let mut mgr = ControlLeaseManager::new("strawhat_luffy");
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);
    assert_eq!(mgr.lease_holder, "autonomous");

    // Autonomous (0) < Scheduled (1)
    assert!(mgr.request_control(
        ControlPriority::ScheduledBehavior,
        "routine_patrol",
        10.0,
        0.0
    ));
    assert_eq!(mgr.current_priority, ControlPriority::ScheduledBehavior);
    assert_eq!(mgr.lease_holder, "routine_patrol");

    // Scheduled (1) CANNOT be preempted by Autonomous (0)
    assert!(!mgr.request_control(ControlPriority::Autonomous, "idle_agent", 10.0, 1.0));
    assert_eq!(mgr.current_priority, ControlPriority::ScheduledBehavior);
    assert_eq!(mgr.lease_holder, "routine_patrol");

    // Scheduled (1) < AntigravitySession (2)
    assert!(mgr.request_control(
        ControlPriority::AntigravitySession,
        "agy_session_42",
        20.0,
        2.0
    ));
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);
    assert_eq!(mgr.lease_holder, "agy_session_42");

    // AntigravitySession (2) CANNOT be preempted by Scheduled (1)
    assert!(!mgr.request_control(ControlPriority::ScheduledBehavior, "clock_tick", 10.0, 3.0));
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);
    assert_eq!(mgr.lease_holder, "agy_session_42");

    // AntigravitySession (2) < UserGrab (3)
    mgr.user_grab_start(4.0);
    assert_eq!(mgr.current_priority, ControlPriority::UserGrab);
    assert_eq!(mgr.lease_holder, "user_grab");

    // While UserGrab is active: NO other priority can preempt (0, 1, or 2)
    assert!(!mgr.request_control(ControlPriority::Autonomous, "auto", 10.0, 5.0));
    assert!(!mgr.request_control(ControlPriority::ScheduledBehavior, "sched", 10.0, 5.0));
    assert!(!mgr.request_control(ControlPriority::AntigravitySession, "agy", 10.0, 5.0));
    assert_eq!(mgr.current_priority, ControlPriority::UserGrab);

    // While UserGrab is active: try_move, try_act, try_speak MUST fail
    assert_eq!(
        mgr.try_move(300.0, 400.0, 5.0),
        Err("Preempted by user grab")
    );
    assert_eq!(
        mgr.try_act("special_move", 5.0),
        Err("Preempted by user grab")
    );
    assert_eq!(
        mgr.try_speak("Hello world", 5.0),
        Err("Preempted by user grab")
    );

    // UserGrab releases: restores Autonomous
    mgr.user_grab_end();
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);
    assert_eq!(mgr.lease_holder, "autonomous");

    // Movement and speech now succeed
    assert!(mgr.try_move(300.0, 400.0, 6.0).is_ok());
    assert_eq!(mgr.x, 300.0);
    assert_eq!(mgr.y, 400.0);
    assert!(mgr.try_speak("Free again!", 6.0).is_ok());
    assert_eq!(mgr.active_speech.as_deref(), Some("Free again!"));
}

// ============================================================================
// 4. CONCURRENCY STRESS: 50 CONCURRENT RACING THREADS
// ============================================================================

#[test]
fn test_empirical_50_concurrent_racing_threads_preemption_stress() {
    let lease = Arc::new(Mutex::new(ControlLeaseManager::new("shared_shell")));
    let barrier_start = Arc::new(std::sync::Barrier::new(50));
    let mut handles = Vec::with_capacity(50);

    let user_grab_held = Arc::new(AtomicBool::new(false));
    let violations = Arc::new(AtomicUsize::new(0));

    // Spawn 50 threads:
    // - 10 threads trying Autonomous (priority 0)
    // - 15 threads trying ScheduledBehavior (priority 1)
    // - 15 threads trying AntigravitySession (priority 2)
    // - 10 threads operating UserGrab (priority 3)
    for thread_idx in 0..50 {
        let lease_clone = Arc::clone(&lease);
        let barrier = Arc::clone(&barrier_start);
        let user_grab_held_clone = Arc::clone(&user_grab_held);
        let violations_clone = Arc::clone(&violations);

        let priority = match thread_idx {
            0..=9 => ControlPriority::Autonomous,
            10..=24 => ControlPriority::ScheduledBehavior,
            25..=39 => ControlPriority::AntigravitySession,
            _ => ControlPriority::UserGrab,
        };

        handles.push(thread::spawn(move || {
            barrier.wait();

            for iter in 0..100 {
                let current_time = 1000.0 + (iter as f64) * 0.1;
                let holder = format!("thread_{}_{}", thread_idx, iter);

                if priority == ControlPriority::UserGrab {
                    // Test UserGrab start & end
                    let mut lock = lease_clone.lock();
                    user_grab_held_clone.store(true, Ordering::SeqCst);
                    lock.user_grab_start(current_time);
                    assert_eq!(lock.current_priority, ControlPriority::UserGrab);

                    // During UserGrab, any try_move must fail
                    let move_res = lock.try_move(10.0, 20.0, current_time);
                    if move_res != Err("Preempted by user grab") {
                        violations_clone.fetch_add(1, Ordering::SeqCst);
                    }

                    // Release UserGrab
                    lock.user_grab_end();
                    user_grab_held_clone.store(false, Ordering::SeqCst);
                } else {
                    let mut lock = lease_clone.lock();
                    let success = lock.request_control(priority, &holder, 5.0, current_time);

                    if success {
                        if lock.current_priority != priority {
                            eprintln!(
                                "Violation: granted but prio {} != expected {}",
                                lock.current_priority.to_u8(),
                                priority.to_u8()
                            );
                            violations_clone.fetch_add(1, Ordering::SeqCst);
                        }
                    } else {
                        // If rejected, existing lease MUST be higher priority than requested!
                        if lock.current_priority <= priority {
                            eprintln!(
                                "Violation: rejected but prio {} <= requested {}",
                                lock.current_priority.to_u8(),
                                priority.to_u8()
                            );
                            violations_clone.fetch_add(1, Ordering::SeqCst);
                        }
                    }
                }
            }
        }));
    }

    for h in handles {
        h.join().expect("Thread joined successfully");
    }

    assert_eq!(
        violations.load(Ordering::SeqCst),
        0,
        "Found priority violations under 50 concurrent racing threads!"
    );
}

#[test]
fn test_empirical_50_threads_user_grab_exclusive_lockout() {
    let lease = Arc::new(Mutex::new(ControlLeaseManager::new("exclusive_shell")));
    let barrier = Arc::new(std::sync::Barrier::new(51));

    // Thread 0 acquires UserGrab and holds it
    let lease_t0 = Arc::clone(&lease);
    let barrier_t0 = Arc::clone(&barrier);
    let t0 = thread::spawn(move || {
        barrier_t0.wait();
        {
            let mut lock = lease_t0.lock();
            lock.user_grab_start(100.0);
        }
        // UserGrab is now active for 30ms while mutex is free for concurrent requests
        thread::sleep(Duration::from_millis(30));
        {
            let mut lock = lease_t0.lock();
            lock.user_grab_end();
        }
    });

    // 50 threads concurrently attempt lower priority leases while UserGrab is held
    let rejected_count = Arc::new(AtomicUsize::new(0));
    let mut worker_handles = Vec::with_capacity(50);

    for i in 0..50 {
        let lease_clone = Arc::clone(&lease);
        let barrier_clone = Arc::clone(&barrier);
        let rejected = Arc::clone(&rejected_count);

        worker_handles.push(thread::spawn(move || {
            barrier_clone.wait();
            // Stagger slightly within the 30ms window
            thread::sleep(Duration::from_millis((i % 15) as u64));

            let mut lock = lease_clone.lock();
            let prio = if i % 2 == 0 {
                ControlPriority::AntigravitySession
            } else {
                ControlPriority::ScheduledBehavior
            };

            let ok = lock.request_control(prio, format!("contender_{}", i), 10.0, 100.0);
            if !ok && lock.current_priority == ControlPriority::UserGrab {
                rejected.fetch_add(1, Ordering::SeqCst);
            }
        }));
    }

    t0.join().expect("UserGrab thread finished");
    for h in worker_handles {
        h.join().expect("Worker thread finished");
    }

    let final_lock = lease.lock();
    assert!(
        final_lock.current_priority == ControlPriority::Autonomous
            || final_lock.current_priority == ControlPriority::AntigravitySession
            || final_lock.current_priority == ControlPriority::ScheduledBehavior
    );
    assert!(
        rejected_count.load(Ordering::SeqCst) > 0,
        "At least some worker threads must have experienced UserGrab preemption lockout"
    );
}

// ============================================================================
// 5. TTL EXPIRATION OF ANTIGRAVITY SESSION LEASE
// ============================================================================

#[test]
fn test_empirical_ttl_expiration_deterministic_timeline() {
    let mut mgr = ControlLeaseManager::new("ttl_test_shell");

    // 1. Acquire AntigravitySession with TTL = 10.0s at t = 100.0s
    let ok = mgr.request_control(
        ControlPriority::AntigravitySession,
        "agy_worker",
        10.0,
        100.0,
    );
    assert!(ok);
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);
    assert_eq!(mgr.lease_holder, "agy_worker");
    assert_eq!(mgr.lease_expires_at, 110.0);

    // 2. At t = 105.0s (within TTL):
    // ScheduledBehavior attempt fails
    assert!(!mgr.request_control(ControlPriority::ScheduledBehavior, "routine", 5.0, 105.0));
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);

    // Movements succeed
    assert!(mgr.try_move(250.0, 350.0, 105.0).is_ok());

    // 3. At t = 109.99s (still within TTL):
    mgr.check_expiry(109.99);
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);
    assert_eq!(mgr.lease_holder, "agy_worker");

    // 4. At t = 110.0s (EXACT TTL EXPIRATION):
    // check_expiry MUST immediately reset priority to Autonomous
    mgr.check_expiry(110.0);
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);
    assert_eq!(mgr.lease_holder, "autonomous");
    assert_eq!(mgr.lease_expires_at, 0.0);

    // 5. Now ScheduledBehavior (priority 1) CAN acquire control because current priority is Autonomous (0)!
    let sched_ok = mgr.request_control(ControlPriority::ScheduledBehavior, "routine", 5.0, 110.0);
    assert!(
        sched_ok,
        "ScheduledBehavior must succeed after AntigravitySession TTL expiration"
    );
    assert_eq!(mgr.current_priority, ControlPriority::ScheduledBehavior);
    assert_eq!(mgr.lease_holder, "routine");
}

#[test]
fn test_empirical_ttl_expiration_real_wall_clock() {
    let mut mgr = ControlLeaseManager::new("wall_clock_shell");

    let t0 = 1000.0;
    let ttl_seconds = 0.040; // 40ms

    // Acquire AntigravitySession lease
    assert!(mgr.request_control(
        ControlPriority::AntigravitySession,
        "agy_fast",
        ttl_seconds,
        t0
    ));
    assert_eq!(mgr.current_priority, ControlPriority::AntigravitySession);

    let start_instant = Instant::now();
    // Sleep 60ms to guarantee wall-clock elapsed > 40ms
    thread::sleep(Duration::from_millis(60));
    let elapsed = start_instant.elapsed().as_secs_f64();
    let t_now = t0 + elapsed;

    // Direct check_expiry call
    mgr.check_expiry(t_now);
    assert_eq!(
        mgr.current_priority,
        ControlPriority::Autonomous,
        "Lease must automatically expire and revert to Autonomous after wall clock TTL"
    );
    assert_eq!(mgr.lease_holder, "autonomous");
}

// ============================================================================
// 6. ADVERSARIAL EDGE CASES: NAN/INF COORDINATES, ZERO TTL & RAPID GESTURES
// ============================================================================

#[test]
fn test_empirical_adversarial_nan_infinity_pointer_events() {
    let mut sm = ShellUiStateMachine::new(100.0, 500.0);

    // Pointer move with NaN coordinate should not panic or corrupt coordinates
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(f32::NAN, 500.0);
    assert!(!sm.is_dragging, "NaN move must not trigger dragging");
    assert_eq!(sm.shell_x, 100.0, "Shell x must remain uncorrupted");

    // Pointer move with Infinity coordinate
    sm.on_pointer_move(f32::INFINITY, 500.0);
    // Even if infinity is passed, subsequent normal down/up must recover cleanly
    sm.on_pointer_down(100.0, 500.0);
    sm.on_pointer_move(102.0, 500.0);
    let ev = sm.on_pointer_up(1.0);
    assert_eq!(ev, ShellUiEvent::ButtonTrayOpened);
}

#[test]
fn test_empirical_adversarial_zero_and_negative_ttl() {
    let mut mgr = ControlLeaseManager::new("zero_ttl_shell");

    // Zero TTL: expires immediately
    let ok = mgr.request_control(ControlPriority::AntigravitySession, "agy_zero", 0.0, 100.0);
    assert!(ok);
    // At same timestamp 100.0, current_time >= lease_expires_at (100.0 >= 100.0) -> expired!
    mgr.check_expiry(100.0);
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);
    assert_eq!(mgr.lease_holder, "autonomous");

    // Negative TTL: should expire immediately upon first check
    let ok2 = mgr.request_control(ControlPriority::AntigravitySession, "agy_neg", -10.0, 100.0);
    assert!(ok2);
    mgr.check_expiry(100.0);
    assert_eq!(mgr.current_priority, ControlPriority::Autonomous);
    assert_eq!(mgr.lease_holder, "autonomous");
}

#[test]
fn test_empirical_5000_rapid_alternating_grab_and_click_gestures() {
    let mut sm = ShellUiStateMachine::new(50.0, 50.0);

    for i in 0..5000 {
        let t = i as f64;
        if i % 2 == 0 {
            // Drag: 10px move
            sm.on_pointer_down(sm.shell_x, sm.shell_y);
            sm.on_pointer_move(sm.shell_x + 10.0, sm.shell_y);
            assert!(sm.is_dragging);
            let ev = sm.on_pointer_up(t);
            assert_eq!(ev, ShellUiEvent::DragCompleted);
        } else {
            // Click: 1px move
            let tray_before = sm.button_tray_open;
            sm.on_pointer_down(sm.shell_x, sm.shell_y);
            sm.on_pointer_move(sm.shell_x + 1.0, sm.shell_y);
            assert!(!sm.is_dragging);
            let ev = sm.on_pointer_up(t);
            assert_eq!(sm.button_tray_open, !tray_before);
            if tray_before {
                assert_eq!(ev, ShellUiEvent::UiClosed);
            } else {
                assert_eq!(ev, ShellUiEvent::ButtonTrayOpened);
            }
        }
    }
}
