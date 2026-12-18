//! High-Frequency SPSC Triple-Buffer Datapath (Approved Protocol).
//!
//! Provides a lock-free, zero-copy, wait-free frame transfer pipeline
//! between the 120Hz physics simulation thread and the Android UI rendering thread.

use ghostnshell_core::snapshot::CompanionStateSnapshot;
use parking_lot::Mutex;
use std::cell::UnsafeCell;
use std::sync::atomic::{AtomicBool, AtomicU64, AtomicU8, Ordering};
use std::sync::Arc;

pub const LIFECYCLE_OPEN: u8 = 0;
pub const LIFECYCLE_CLOSING: u8 = 1;
pub const LIFECYCLE_CLOSED: u8 = 2;

pub const SNAPSHOT_BUFFER_CAPACITY: usize = 256;
pub const SNAPSHOT_STRIDE_BYTES: usize = std::mem::size_of::<CompanionStateSnapshot>(); // 64
pub const BUFFER_SIZE_BYTES: usize = SNAPSHOT_BUFFER_CAPACITY * SNAPSHOT_STRIDE_BYTES; // 16,384 bytes (16 KiB)
pub const TOTAL_POOL_SIZE_BYTES: usize = BUFFER_SIZE_BYTES * 3; // 49,152 bytes (48 KiB)

pub const DIRTY_FLAG: u8 = 0x80;
pub const BUFFER_INDEX_MASK: u8 = 0x03;

/// Three contiguous 16,384-byte buffers (Buffer[0], Buffer[1], Buffer[2], total 48 KiB)
/// heap-pinned in `Arc<PinnedBufferPool>`.
#[repr(C, align(64))]
pub struct PinnedBufferPool {
    /// 3 contiguous 16,384-byte buffers (total 49,152 bytes = 48 KiB)
    pub buffers: [UnsafeCell<[CompanionStateSnapshot; SNAPSHOT_BUFFER_CAPACITY]>; 3],
    /// Coupled Atomic State Word: DIRTY_FLAG (0x80) | buffer_index (0..2)
    pub shared_state: AtomicU8,
}

unsafe impl Sync for PinnedBufferPool {}
unsafe impl Send for PinnedBufferPool {}

const _: () = {
    assert!(std::mem::size_of::<PinnedBufferPool>() >= TOTAL_POOL_SIZE_BYTES);
    assert!(std::mem::align_of::<PinnedBufferPool>() >= 64);
};

impl Default for PinnedBufferPool {
    fn default() -> Self {
        Self {
            buffers: [
                UnsafeCell::new([CompanionStateSnapshot::default(); SNAPSHOT_BUFFER_CAPACITY]),
                UnsafeCell::new([CompanionStateSnapshot::default(); SNAPSHOT_BUFFER_CAPACITY]),
                UnsafeCell::new([CompanionStateSnapshot::default(); SNAPSHOT_BUFFER_CAPACITY]),
            ],
            // Initial state: buffer 0 in shared_state (clean, 0x00).
            // Producer starts at 1, Consumer starts at 2.
            shared_state: AtomicU8::new(0),
        }
    }
}

impl PinnedBufferPool {
    /// Allocates and initializes an `Arc<PinnedBufferPool>`.
    pub fn new() -> Arc<Self> {
        Arc::new(Self::default())
    }

    /// Producer Protocol (120Hz Physics Loop):
    /// 1. Writes snapshots exclusively into Buffer[producer_idx].
    /// 2. Publishes and reclaims in a single atomic swap operation:
    ///    let prev = shared_state.swap(0x80 | (producer_idx as u8), Ordering::AcqRel);
    ///    producer_idx = (prev & 0x03) as usize;
    #[inline]
    pub fn produce(&self, producer_idx: &mut usize, snapshots: &[CompanionStateSnapshot]) {
        let count = snapshots.len().min(SNAPSHOT_BUFFER_CAPACITY);
        let idx = *producer_idx % 3;
        unsafe {
            let buf_ptr = (*self.buffers[idx].get()).as_mut_ptr();
            if count > 0 {
                std::ptr::copy_nonoverlapping(snapshots.as_ptr(), buf_ptr, count);
            }
            if count < SNAPSHOT_BUFFER_CAPACITY {
                for i in count..SNAPSHOT_BUFFER_CAPACITY {
                    *buf_ptr.add(i) = CompanionStateSnapshot::default();
                }
            }
        }
        let prev = self
            .shared_state
            .swap(DIRTY_FLAG | (idx as u8), Ordering::AcqRel);
        *producer_idx = (prev & BUFFER_INDEX_MASK) as usize;
    }

    /// Consumer Protocol (Android JNI via MainLooper) — `nativeBeginSnapshotRead(handle)`:
    /// ```text
    /// let curr = shared_state.load(Ordering::Acquire);
    /// if (curr & 0x80) != 0 {
    ///     let prev = shared_state.swap(consumer_idx as u8, Ordering::AcqRel);
    ///     if (prev & 0x80) != 0 {
    ///         consumer_idx = (prev & 0x03) as usize;
    ///     }
    /// }
    /// return consumer_idx;
    /// ```
    #[inline]
    pub fn begin_snapshot_read(&self, consumer_idx: &mut usize) -> usize {
        let curr = self.shared_state.load(Ordering::Acquire);
        if (curr & DIRTY_FLAG) != 0 {
            let prev = self
                .shared_state
                .swap(*consumer_idx as u8, Ordering::AcqRel);
            if (prev & DIRTY_FLAG) != 0 {
                *consumer_idx = (prev & BUFFER_INDEX_MASK) as usize;
            }
        }
        *consumer_idx
    }

    /// Pointer to the beginning of the contiguous 48 KiB pinned pool.
    #[inline]
    pub fn as_ptr(&self) -> *const u8 {
        self.buffers.as_ptr() as *const u8
    }

    /// Pointer to buffer `index` (0..2).
    #[inline]
    pub fn buffer_ptr(&self, index: usize) -> *const CompanionStateSnapshot {
        let idx = index % 3;
        unsafe { (*self.buffers[idx].get()).as_ptr() }
    }
}

/// Producer state protected by `producer_lock` so teardown can clear `pool = None`
/// deterministically while 120Hz producer ticks are in flight.
pub struct ProducerState {
    pub pool: Option<Arc<PinnedBufferPool>>,
    pub prod_idx: usize,
    pub seq: u64,
}

impl ProducerState {
    pub fn new(pool: Arc<PinnedBufferPool>) -> Self {
        Self {
            pool: Some(pool),
            prod_idx: 1,
            seq: 0,
        }
    }
}

/// Fail-closed SPSC triple-buffer consumer lease controller.
/// Enforces single consumer thread affinity, RAII poison-before-release on lease faults,
/// lifecycle re-checks after acquire, and deterministic `producer_lock` teardown barrier.
pub struct GuardedSpscConsumer {
    pub pool: Arc<PinnedBufferPool>,
    pub producer_lock: Arc<Mutex<ProducerState>>,
    pub consumer_idx: AtomicU8,
    pub consumer_leased: AtomicBool,
    pub consumer_tid: AtomicU64,
    pub lifecycle: AtomicU8,
    pub poisoned: AtomicBool,
}

struct LeaseAcquireGuard<'a> {
    state: &'a GuardedSpscConsumer,
    disarmed: bool,
}

impl LeaseAcquireGuard<'_> {
    #[inline]
    fn disarm(&mut self) {
        self.disarmed = true;
    }
}

impl Drop for LeaseAcquireGuard<'_> {
    fn drop(&mut self) {
        if !self.disarmed {
            // Invariant: poison BEFORE releasing consumer lease so no concurrent reader observes
            // a dirty/torn slot after an exception, nested lease, or mid-acquire teardown.
            self.state.poisoned.store(true, Ordering::SeqCst);
            self.state.consumer_leased.store(false, Ordering::Release);
        }
    }
}

impl GuardedSpscConsumer {
    pub fn new(pool: Arc<PinnedBufferPool>, producer_lock: Arc<Mutex<ProducerState>>) -> Self {
        Self {
            pool,
            producer_lock,
            consumer_idx: AtomicU8::new(2),
            consumer_leased: AtomicBool::new(false),
            consumer_tid: AtomicU64::new(0),
            lifecycle: AtomicU8::new(LIFECYCLE_OPEN),
            poisoned: AtomicBool::new(false),
        }
    }

    /// Acquires exclusive consumer lease on the current slot (`0..=2`), running `post_check`
    /// while guarded. Any failure poisons before releasing and returns `-1`.
    pub fn begin_read_with_check<F: FnOnce() -> bool>(
        &self,
        caller_tid: u64,
        post_check: F,
    ) -> i32 {
        if caller_tid == 0 {
            self.poisoned.store(true, Ordering::SeqCst);
            return -1;
        }
        let tid = self.consumer_tid.load(Ordering::Acquire);
        if tid == 0 {
            if let Err(actual) = self.consumer_tid.compare_exchange(
                0,
                caller_tid,
                Ordering::AcqRel,
                Ordering::Acquire,
            ) {
                if actual != caller_tid {
                    self.poisoned.store(true, Ordering::SeqCst);
                    return -1;
                }
            }
        } else if tid != caller_tid {
            self.poisoned.store(true, Ordering::SeqCst);
            return -1;
        }

        // Reject re-entrant / double lease without releasing the outer active lease.
        if self
            .consumer_leased
            .compare_exchange(false, true, Ordering::SeqCst, Ordering::Relaxed)
            .is_err()
        {
            self.poisoned.store(true, Ordering::SeqCst);
            return -1;
        }

        let mut guard = LeaseAcquireGuard {
            state: self,
            disarmed: false,
        };

        // Re-check poison & lifecycle AFTER acquiring `consumer_leased` (SeqCst total order).
        if self.poisoned.load(Ordering::SeqCst)
            || self.lifecycle.load(Ordering::SeqCst) != LIFECYCLE_OPEN
        {
            return -1;
        }

        let mut c_idx = self.consumer_idx.load(Ordering::Relaxed) as usize;
        let slot = self.pool.begin_snapshot_read(&mut c_idx);
        self.consumer_idx.store(c_idx as u8, Ordering::Relaxed);
        if slot > 2 || !post_check() {
            return -1;
        }

        guard.disarm();
        slot as i32
    }

    #[inline]
    pub fn begin_read(&self, caller_tid: u64) -> i32 {
        self.begin_read_with_check(caller_tid, || true)
    }

    pub fn end_read(&self, caller_tid: u64) -> bool {
        if caller_tid == 0 || self.consumer_tid.load(Ordering::Acquire) != caller_tid {
            self.poisoned.store(true, Ordering::SeqCst);
            return false;
        }
        if self
            .consumer_leased
            .compare_exchange(true, false, Ordering::Release, Ordering::Relaxed)
            .is_err()
        {
            self.poisoned.store(true, Ordering::SeqCst);
            return false;
        }
        true
    }

    /// Transitions lifecycle to CLOSING/CLOSED and drops `producer_lock.pool` so any
    /// in-flight producer exits cleanly. Returns `false` if a consumer lease is still open
    /// (caller must poison & retain backing memory rather than freeing under DirectByteBuffer).
    pub fn teardown(&self) -> bool {
        self.lifecycle.store(LIFECYCLE_CLOSING, Ordering::SeqCst);
        let leased = self.consumer_leased.load(Ordering::SeqCst);
        if leased {
            self.poisoned.store(true, Ordering::SeqCst);
        }
        {
            let mut prod = self.producer_lock.lock();
            let _ = prod.pool.take();
        }
        if leased {
            return false;
        }
        self.lifecycle.store(LIFECYCLE_CLOSED, Ordering::Release);
        true
    }

    #[inline]
    pub fn is_poisoned(&self) -> bool {
        self.poisoned.load(Ordering::Acquire)
    }

    #[inline]
    pub fn is_leased(&self) -> bool {
        self.consumer_leased.load(Ordering::Acquire)
    }

    #[inline]
    pub fn lifecycle(&self) -> u8 {
        self.lifecycle.load(Ordering::Acquire)
    }
}
