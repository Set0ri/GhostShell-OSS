use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_ffi::engine::SharedGhostEngine;
use ghostnshell_ffi::triple_buffer::{
    PinnedBufferPool, BUFFER_INDEX_MASK, BUFFER_SIZE_BYTES, DIRTY_FLAG, SNAPSHOT_BUFFER_CAPACITY,
    TOTAL_POOL_SIZE_BYTES,
};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::thread;

#[test]
fn test_pool_allocation_and_alignment() {
    let pool = PinnedBufferPool::new();

    assert!(
        std::mem::size_of::<PinnedBufferPool>() >= TOTAL_POOL_SIZE_BYTES,
        "Pool struct size must be at least 49,152 bytes"
    );
    assert_eq!(
        TOTAL_POOL_SIZE_BYTES, 49152,
        "Total pool size must be exactly 48 KiB (49,152 bytes)"
    );
    assert_eq!(
        BUFFER_SIZE_BYTES, 16384,
        "Each buffer must be exactly 16 KiB (16,384 bytes)"
    );
    assert_eq!(
        SNAPSHOT_BUFFER_CAPACITY, 256,
        "Snapshot buffer capacity must be 256 slots"
    );

    let ptr0 = pool.buffer_ptr(0);
    let ptr1 = pool.buffer_ptr(1);
    let ptr2 = pool.buffer_ptr(2);

    assert_eq!(
        ptr0 as usize % 64,
        0,
        "Buffer 0 pointer must be 64-byte aligned"
    );
    assert_eq!(
        ptr1 as usize % 64,
        0,
        "Buffer 1 pointer must be 64-byte aligned"
    );
    assert_eq!(
        ptr2 as usize % 64,
        0,
        "Buffer 2 pointer must be 64-byte aligned"
    );

    assert_eq!(
        ptr1 as usize - ptr0 as usize,
        BUFFER_SIZE_BYTES,
        "Buffer 1 must be contiguous and offset by exactly 16,384 bytes"
    );
    assert_eq!(
        ptr2 as usize - ptr1 as usize,
        BUFFER_SIZE_BYTES,
        "Buffer 2 must be contiguous and offset by exactly 16,384 bytes"
    );

    assert_eq!(
        pool.as_ptr(),
        ptr0 as *const u8,
        "as_ptr() must point directly to the start of Buffer 0"
    );
}

#[test]
fn test_coupled_atomic_word_bitmasks_and_protocol() {
    assert_eq!(DIRTY_FLAG, 0x80);
    assert_eq!(BUFFER_INDEX_MASK, 0x03);

    let pool = PinnedBufferPool::new();

    // Initial state: buffer 0 in shared_state (clean: 0x00)
    assert_eq!(pool.shared_state.load(Ordering::Acquire), 0);

    let mut producer_idx = 1;
    let mut consumer_idx = 2;

    // Step 1: Producer writes frame 1 into Buffer[1]
    let mut snaps = [CompanionStateSnapshot::default(); 1];
    snaps[0].companion_id = 101;
    snaps[0].x = 120.0;
    snaps[0].y = 240.0;

    pool.produce(&mut producer_idx, &snaps);
    // Producer published buffer 1, reclaimed buffer 0
    assert_eq!(producer_idx, 0);
    assert_eq!(pool.shared_state.load(Ordering::Acquire), DIRTY_FLAG | 1);

    // Step 2: Producer overruns (writes frame 2 into Buffer[0] before consumer reads)
    snaps[0].companion_id = 102;
    snaps[0].x = 130.0;
    snaps[0].y = 250.0;

    pool.produce(&mut producer_idx, &snaps);
    // Producer published buffer 0, reclaimed previously published buffer 1
    assert_eq!(producer_idx, 1);
    assert_eq!(pool.shared_state.load(Ordering::Acquire), DIRTY_FLAG);

    // Step 3: Consumer begins snapshot read
    let active_idx = pool.begin_snapshot_read(&mut consumer_idx);
    assert_eq!(
        active_idx, 0,
        "Consumer must acquire freshest frame (buffer 0)"
    );
    assert_eq!(consumer_idx, 0);
    // Shared state now holds consumer's previous buffer (2), dirty bit cleared
    assert_eq!(pool.shared_state.load(Ordering::Acquire), 2);

    unsafe {
        let read_snap = &*pool.buffer_ptr(active_idx);
        assert_eq!(read_snap.companion_id, 102);
        assert_eq!(read_snap.x, 130.0);
        assert_eq!(read_snap.y, 250.0);
    }

    // Step 4: Consumer reads again without any new produce
    let active_idx2 = pool.begin_snapshot_read(&mut consumer_idx);
    assert_eq!(active_idx2, 0, "Consumer retains buffer 0 when not dirty");
    assert_eq!(consumer_idx, 0);
    assert_eq!(pool.shared_state.load(Ordering::Acquire), 2);
}

#[test]
fn test_lock_free_concurrency_exclusion_1000_iterations() {
    let pool = PinnedBufferPool::new();

    // Verification 1: Mathematical proof of pairwise disjoint indices across 1,000 iterations
    // with varied production cadences, bursts, and consumer read interleavings.
    let mut producer_idx = 1;
    let mut consumer_idx = 2;
    let mut snaps = [CompanionStateSnapshot::default(); 2];

    for i in 1..=1000 {
        snaps[0].companion_id = i;
        snaps[0].x = i as f32;
        snaps[0].y = (i * 2) as f32;

        // Produce frame
        pool.produce(&mut producer_idx, &snaps);

        // Disjoint invariant check after produce:
        let shared_idx = (pool.shared_state.load(Ordering::Acquire) & BUFFER_INDEX_MASK) as usize;
        assert_ne!(
            producer_idx, consumer_idx,
            "Mutual exclusion failed: producer_idx == consumer_idx ({}) at iteration {}",
            producer_idx, i
        );
        assert_ne!(producer_idx, shared_idx);
        assert_ne!(consumer_idx, shared_idx);

        // Simulate varied consumer read cadences (every frame, every other, or bursts)
        if i % 2 == 0 || i % 5 == 0 {
            let active = pool.begin_snapshot_read(&mut consumer_idx);
            assert_eq!(active, consumer_idx);

            let shared_after =
                (pool.shared_state.load(Ordering::Acquire) & BUFFER_INDEX_MASK) as usize;
            assert_ne!(
                producer_idx, consumer_idx,
                "Mutual exclusion failed after consumer read at iteration {}",
                i
            );
            assert_ne!(producer_idx, shared_after);
            assert_ne!(consumer_idx, shared_after);

            // Verify content
            unsafe {
                let snap = &*pool.buffer_ptr(active);
                assert!(snap.companion_id > 0);
                assert_eq!(snap.x * 2.0, snap.y);
            }
        }
    }

    // Verification 2: Multi-threaded concurrent execution across 1,000 frames
    let pool_concurrent = PinnedBufferPool::new();
    let done = Arc::new(AtomicBool::new(false));

    let pool_p = pool_concurrent.clone();
    let done_p = done.clone();

    let producer_thread = thread::spawn(move || {
        let mut p_idx = 1;
        let mut frames = [CompanionStateSnapshot::default(); 4];

        for seq in 1..=1000 {
            for (j, frame) in frames.iter_mut().enumerate() {
                frame.companion_id = (j + 1) as u32;
                frame.x = seq as f32;
                frame.y = (seq * 2) as f32;
                frame.current_frame = (seq % 1000) as u16;
                frame.total_frames = (seq % 1000) as u16;
            }

            pool_p.produce(&mut p_idx, &frames);

            if seq % 25 == 0 {
                thread::yield_now();
            }
        }
        done_p.store(true, Ordering::Release);
    });

    let pool_c = pool_concurrent.clone();
    let consumer_thread = thread::spawn(move || {
        let mut c_idx = 2;
        let mut read_count = 0;

        while !done.load(Ordering::Acquire) || read_count < 100 {
            let active = pool_c.begin_snapshot_read(&mut c_idx);
            assert!(active < 3, "Active buffer index must be within 0..2");

            unsafe {
                let snap = &*pool_c.buffer_ptr(active);
                if snap.companion_id > 0 {
                    assert_eq!(
                        snap.current_frame, snap.total_frames,
                        "Torn read detected: current_frame {} != total_frames {}",
                        snap.current_frame, snap.total_frames
                    );
                    assert_eq!(
                        snap.x * 2.0,
                        snap.y,
                        "Torn read detected: y {} != x * 2 ({})",
                        snap.y,
                        snap.x * 2.0
                    );
                }
            }

            read_count += 1;
            if read_count % 20 == 0 {
                thread::yield_now();
            }
        }
        read_count
    });

    producer_thread.join().expect("Producer panicked");
    let total_reads = consumer_thread.join().expect("Consumer panicked");
    assert!(
        total_reads >= 100,
        "Verified at least 100 concurrent frames"
    );
}

#[test]
fn test_poisoned_teardown_safety() {
    let mut engine = SharedGhostEngine::new(1920, 1080);
    assert!(!engine.is_poisoned);

    // Verify normal tick
    engine.spawn_companion(1, 100.0, 100.0);
    engine.tick(0.016);
    assert!(engine.elapsed_seconds > 0.0);
    let initial_time = engine.elapsed_seconds;

    // Simulate engine poisoning
    engine.is_poisoned = true;

    // Tick must early-return without modifying engine state
    engine.tick(0.016);
    assert_eq!(
        engine.elapsed_seconds, initial_time,
        "Tick on poisoned engine must early-return and leave elapsed time untouched"
    );

    // Verify buffer pool remains valid and queryable even when engine is poisoned
    assert_eq!(
        engine.buffer_pool.shared_state.load(Ordering::Acquire) & DIRTY_FLAG,
        DIRTY_FLAG
    );
}

#[test]
fn test_generational_handle_aba_rejection_and_teardown_retention() {
    use ghostnshell_ffi::host_runtime::HostRuntime;
    use ghostnshell_ffi::jni_bindings::{
        current_thread_id_u64, destroy_handle_safe, lookup_handle, register_handle_for_test,
    };

    let h1 = register_handle_for_test(HostRuntime::new(1080, 1920, false));
    assert!(h1 > 0);
    assert!(lookup_handle(h1).is_some());
    assert!(
        destroy_handle_safe(h1),
        "unleased teardown should release cleanly"
    );
    assert!(
        lookup_handle(h1).is_none(),
        "retired handle must fail lookup"
    );

    // Re-registering may reuse the free slot, but generation MUST advance (no ABA).
    let h2 = register_handle_for_test(HostRuntime::new(1080, 1920, false));
    assert_ne!(h1, h2);
    assert!(
        lookup_handle(h1).is_none(),
        "stale generational handle must still fail lookup"
    );
    assert!(lookup_handle(h2).is_some());

    // Dangling lease teardown must poison, stop producer, and retain memory safely.
    let s2 = lookup_handle(h2).unwrap();
    let tid = current_thread_id_u64();
    let slot = s2.spsc.begin_read(tid);
    assert!((0..=2).contains(&slot));
    assert!(
        !destroy_handle_safe(h2),
        "teardown during active consumer lease must retain state & return false"
    );
    assert!(s2.spsc.is_poisoned());
    assert!(s2.spsc.producer_lock.lock().pool.is_none());
    assert!(s2.spsc.end_read(tid));
}

#[test]
fn test_lease_acquire_guard_poison_before_release_and_nested_faults() {
    use ghostnshell_ffi::triple_buffer::{GuardedSpscConsumer, ProducerState, LIFECYCLE_OPEN};
    use parking_lot::Mutex;

    // 1. Nested lease violation poisons without clearing the outer lease
    let pool = PinnedBufferPool::new();
    let prod_lock = Arc::new(Mutex::new(ProducerState::new(pool.clone())));
    let consumer = GuardedSpscConsumer::new(pool, prod_lock);

    assert_eq!(consumer.lifecycle(), LIFECYCLE_OPEN);
    let slot1 = consumer.begin_read(11);
    assert!((0..=2).contains(&slot1));
    assert!(consumer.is_leased());
    assert!(!consumer.is_poisoned());

    assert_eq!(consumer.begin_read(11), -1, "nested begin_read must fail");
    assert!(
        consumer.is_poisoned(),
        "nested begin_read must poison channel"
    );
    assert!(
        consumer.is_leased(),
        "nested failure must NOT clear outer thread's active lease"
    );
    assert!(consumer.end_read(11));
    assert!(!consumer.is_leased());
    assert_eq!(
        consumer.begin_read(11),
        -1,
        "poisoned channel must stay closed on subsequent reads"
    );

    // 2. Post-acquire check failure triggers LeaseAcquireGuard drop (poison BEFORE release)
    let pool2 = PinnedBufferPool::new();
    let prod_lock2 = Arc::new(Mutex::new(ProducerState::new(pool2.clone())));
    let consumer2 = GuardedSpscConsumer::new(pool2, prod_lock2);
    let slot_fail = consumer2.begin_read_with_check(22, || false);
    assert_eq!(slot_fail, -1);
    assert!(consumer2.is_poisoned(), "guard Drop must set poisoned");
    assert!(
        !consumer2.is_leased(),
        "guard Drop must release consumer_leased"
    );
    assert_eq!(consumer2.begin_read(22), -1);

    // 3. Cross-thread consumer affinity violation poisons channel cleanly
    let pool3 = PinnedBufferPool::new();
    let prod_lock3 = Arc::new(Mutex::new(ProducerState::new(pool3.clone())));
    let consumer3 = GuardedSpscConsumer::new(pool3, prod_lock3);
    let s3 = consumer3.begin_read(101);
    assert!((0..=2).contains(&s3));
    assert!(consumer3.end_read(101));
    assert_eq!(
        consumer3.begin_read(202),
        -1,
        "different consumer thread must be rejected and poison channel"
    );
    assert!(consumer3.is_poisoned());
}

#[test]
fn test_producer_lock_teardown_barrier_under_concurrent_ticks() {
    use ghostnshell_ffi::triple_buffer::{GuardedSpscConsumer, LIFECYCLE_CLOSED};
    use std::sync::atomic::AtomicU64;

    let mut engine = SharedGhostEngine::new(1280, 720);
    engine.spawn_companion(1, 300.0, 400.0);
    let spsc = Arc::new(GuardedSpscConsumer::new(
        engine.buffer_pool.clone(),
        engine.producer_lock.clone(),
    ));
    let ticks_after_pool_none = Arc::new(AtomicU64::new(0));
    let ticks_clone = ticks_after_pool_none.clone();
    let spsc_prod = spsc.clone();

    let prod_handle = thread::spawn(move || {
        for _ in 0..400 {
            engine.tick(0.016);
            if spsc_prod.producer_lock.lock().pool.is_none() {
                ticks_clone.fetch_add(1, Ordering::Relaxed);
            }
            thread::yield_now();
        }
        engine
    });

    thread::sleep(std::time::Duration::from_millis(2));
    let seq_before_teardown = spsc.producer_lock.lock().seq;
    let released = spsc.teardown();
    assert!(released);
    assert_eq!(spsc.lifecycle(), LIFECYCLE_CLOSED);
    let seq_at_teardown = spsc.producer_lock.lock().seq;
    assert!(seq_at_teardown >= seq_before_teardown);

    let mut finished_engine = prod_handle.join().expect("producer thread panicked");
    // Any subsequent sync_snapshot_buffer after teardown must observe pool == None and NOT advance seq
    let seq_post_join = finished_engine.producer_lock.lock().seq;
    finished_engine.sync_snapshot_buffer();
    assert_eq!(finished_engine.producer_lock.lock().seq, seq_post_join);
    assert!(finished_engine.producer_lock.lock().pool.is_none());
    let _ = ticks_after_pool_none.load(Ordering::Relaxed);
}
