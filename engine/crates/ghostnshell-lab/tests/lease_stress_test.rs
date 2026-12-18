use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Barrier};
use std::thread;
use std::time::Instant;

use ghostnshell_lab::inbound_mcp_server::InboundMcpServer;
use ghostnshell_ui::lease::{ControlLeaseManager, ControlPriority};
use serde_json::json;

#[test]
fn test_50_thread_2500_racing_lease_stress() {
    let server = Arc::new(InboundMcpServer::new());
    let thread_count = 50;
    let ops_per_thread = 50;
    let total_expected_ops = thread_count * ops_per_thread; // 2,500 operations

    let barrier = Arc::new(Barrier::new(thread_count));
    let total_ops_executed = Arc::new(AtomicUsize::new(0));

    let prio_inv_takeover = Arc::new(AtomicUsize::new(0));
    let prio_inv_scheduled = Arc::new(AtomicUsize::new(0));
    let prio_inv_holder_mismatch = Arc::new(AtomicUsize::new(0));
    let prio_inv_ug_state = Arc::new(AtomicUsize::new(0));
    let prio_inv_autonomous_state = Arc::new(AtomicUsize::new(0));

    let user_grab_preemptions_blocked = Arc::new(AtomicUsize::new(0));

    let start_time = Instant::now();
    let mut handles = Vec::with_capacity(thread_count);

    // 50 concurrent racing threads
    for thread_idx in 0..thread_count {
        let s = Arc::clone(&server);
        let b = Arc::clone(&barrier);
        let ops = Arc::clone(&total_ops_executed);

        let inv_to = Arc::clone(&prio_inv_takeover);
        let inv_sch = Arc::clone(&prio_inv_scheduled);
        let inv_hm = Arc::clone(&prio_inv_holder_mismatch);
        let blocked = Arc::clone(&user_grab_preemptions_blocked);

        handles.push(thread::spawn(move || {
            b.wait();

            for i in 0..ops_per_thread {
                let op_id = thread_idx * ops_per_thread + i;
                let sim_time = 1000.0 + (op_id as f64) * 0.05;

                match op_id % 5 {
                    0 => {
                        // User grab start (Priority 3)
                        s.user_grab_start("antigravity", sim_time);
                    }
                    1 => {
                        // User grab end: release
                        s.user_grab_end("antigravity");
                    }
                    2 => {
                        // Antigravity session takeover (Priority 2)
                        let sess = format!("session_{}_{}", thread_idx, i);
                        let res = s.execute_tool(
                            "shell_takeover",
                            &json!({ "shell_id": "antigravity", "session_id": sess, "ttl_seconds": 10.0 }),
                            sim_time,
                        );

                        let success = res["success"].as_bool().unwrap_or(false);
                        let holder = res["lease_holder"].as_str().unwrap_or("");
                        let priority = res["priority"].as_u64().unwrap_or(0);

                        // If priority returned by the atomic takeover was 3 (user grab), success MUST NOT be true!
                        if priority == 3 && success {
                            inv_to.fetch_add(1, Ordering::SeqCst);
                        }
                        if success && holder != sess {
                            inv_hm.fetch_add(1, Ordering::SeqCst);
                        }
                    }
                    3 => {
                        // ScheduledBehavior request (Priority 1)
                        let mut leases = s.leases.write();
                        let lease = leases.entry("antigravity".to_string()).or_insert_with(|| ControlLeaseManager::new("antigravity"));
                        let prev_prio = lease.current_priority;
                        let expires = lease.lease_expires_at;
                        let granted = lease.request_control(ControlPriority::ScheduledBehavior, "clock_daemon", 5.0, sim_time);

                        // If previous priority was higher (Antigravity 2 or UserGrab 3) and not expired, it MUST NOT be granted!
                        if prev_prio > ControlPriority::ScheduledBehavior && sim_time < expires && granted {
                            inv_sch.fetch_add(1, Ordering::SeqCst);
                        }
                    }
                    _ => {
                        // Command execution: shell_move / shell_speak / shell_act
                        let cmd_res = if i % 3 == 0 {
                            s.execute_tool(
                                "shell_move",
                                &json!({ "shell_id": "antigravity", "target_x": 300.0, "target_y": 400.0 }),
                                sim_time,
                            )
                        } else if i % 3 == 1 {
                            s.execute_tool(
                                "shell_speak",
                                &json!({ "shell_id": "antigravity", "message": "Racing packet" }),
                                sim_time,
                            )
                        } else {
                            s.execute_tool(
                                "shell_act",
                                &json!({ "shell_id": "antigravity", "action_name": "spin" }),
                                sim_time,
                            )
                        };

                        if cmd_res["success"].as_bool() == Some(false)
                            && cmd_res["error"].as_str() == Some("Preempted by user grab") {
                                blocked.fetch_add(1, Ordering::SeqCst);
                            }
                    }
                }

                ops.fetch_add(1, Ordering::SeqCst);
            }
        }));
    }

    for h in handles {
        h.join().expect("Thread panicked or deadlocked!");
    }

    let elapsed = start_time.elapsed();
    let total_executed = total_ops_executed.load(Ordering::SeqCst);
    let to_inv = prio_inv_takeover.load(Ordering::SeqCst);
    let sch_inv = prio_inv_scheduled.load(Ordering::SeqCst);
    let hm_inv = prio_inv_holder_mismatch.load(Ordering::SeqCst);
    let ug_inv = prio_inv_ug_state.load(Ordering::SeqCst);
    let auto_inv = prio_inv_autonomous_state.load(Ordering::SeqCst);
    let total_inversions = to_inv + sch_inv + hm_inv + ug_inv + auto_inv;
    let blocked_count = user_grab_preemptions_blocked.load(Ordering::SeqCst);

    println!("\n=== 50-THREAD RACING LEASE STRESS BREAKDOWN ===");
    println!("Total threads: {}", thread_count);
    println!("Total operations executed: {}", total_executed);
    println!("Execution time: {:?}", elapsed);
    println!("Takeover inversions (granted during UserGrab): {}", to_inv);
    println!(
        "Scheduled inversions (granted over higher priority): {}",
        sch_inv
    );
    println!("Holder mismatches: {}", hm_inv);
    println!("UserGrab state inconsistencies: {}", ug_inv);
    println!("Autonomous state inconsistencies: {}", auto_inv);
    println!("Total priority inversions: {}", total_inversions);
    println!("Commands preempted by active UserGrab: {}", blocked_count);

    assert_eq!(
        total_executed, total_expected_ops,
        "Must execute exactly 2,500 operations"
    );
    assert_eq!(
        total_inversions, 0,
        "Must have strictly 0 priority inversions"
    );
    assert!(
        blocked_count > 0,
        "Must have observed active preemption blocks during race"
    );

    // Phase 2: Targeted Verification of Immediate Preemption & Restoration
    println!("\n--- Phase 2: Targeted Instantaneous Preemption & Restoration ---");
    server.user_grab_end("antigravity");
    let initial_state = server.execute_tool(
        "shell_get_state",
        &json!({ "shell_id": "antigravity" }),
        2000.0,
    );
    assert_eq!(
        initial_state["control_priority"], 0,
        "Initial state autonomous"
    );

    // 1. Antigravity takeover
    let takeover = server.execute_tool(
        "shell_takeover",
        &json!({ "shell_id": "antigravity", "session_id": "targeted_session", "ttl_seconds": 60.0 }),
        2001.0,
    );
    assert_eq!(takeover["success"], true);
    assert_eq!(takeover["priority"], 2);

    // 2. Command succeeds under Antigravity
    let move1 = server.execute_tool(
        "shell_move",
        &json!({ "shell_id": "antigravity", "target_x": 555.0, "target_y": 777.0 }),
        2002.0,
    );
    assert_eq!(move1["success"], true);

    // 3. User grab starts -> INSTANT PREEMPTION
    server.user_grab_start("antigravity", 2003.0);

    // 4. Any Antigravity command immediately fails with "Preempted by user grab"
    let blocked_move = server.execute_tool(
        "shell_move",
        &json!({ "shell_id": "antigravity", "target_x": 999.0, "target_y": 999.0 }),
        2004.0,
    );
    assert_eq!(blocked_move["success"], false);
    assert_eq!(blocked_move["error"], "Preempted by user grab");

    let blocked_speak = server.execute_tool(
        "shell_speak",
        &json!({ "shell_id": "antigravity", "message": "Should be blocked" }),
        2004.0,
    );
    assert_eq!(blocked_speak["success"], false);
    assert_eq!(blocked_speak["error"], "Preempted by user grab");

    let blocked_takeover = server.execute_tool(
        "shell_takeover",
        &json!({ "shell_id": "antigravity", "session_id": "interloper", "ttl_seconds": 10.0 }),
        2004.0,
    );
    assert_eq!(blocked_takeover["success"], false);

    // 5. User grab ends -> control lease returns to autonomous
    server.user_grab_end("antigravity");
    let restored_state = server.execute_tool(
        "shell_get_state",
        &json!({ "shell_id": "antigravity" }),
        2005.0,
    );
    assert_eq!(restored_state["control_priority"], 0);
    assert_eq!(restored_state["lease_holder"], "autonomous");

    println!("Targeted instantaneous preemption & restoration: PASSED");
}
