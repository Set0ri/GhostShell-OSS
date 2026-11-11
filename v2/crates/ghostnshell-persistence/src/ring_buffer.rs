use serde::{Deserialize, Serialize};
use std::sync::atomic::{AtomicU64, Ordering};

/// Fixed-size payload for engine event streaming.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum EngineEvent {
    StateChange {
        companion_id: u32,
        old_state: u8,
        new_state: u8,
    },
    ItemSpawned {
        item_id: u32,
        item_type: u8,
        x: f32,
        y: f32,
    },
    ItemClaimed {
        item_id: u32,
        winner_id: u32,
        loser_ids: Vec<u32>,
    },
    ScuffleStarted {
        item_id: u32,
        contestant_ids: Vec<u32>,
    },
    PerformanceModeChanged {
        new_mode: u8,
    },
    TelemetryTick {
        tick_duration_us: u32,
        active_companions: u32,
    },
}

const RING_CAPACITY: usize = 1024;
const RING_MASK: usize = RING_CAPACITY - 1;

/// Lock-Free Single-Producer Multi-Consumer (SPMC) Ring Buffer.
///
/// Enables zero-mutex event broadcasting from the fixed-timestep engine loop
/// to host presentation layers.
pub struct SpmcRingBuffer {
    buffer: Vec<Option<EngineEvent>>,
    sequence_numbers: Vec<AtomicU64>,
    head: AtomicU64,
}

impl Default for SpmcRingBuffer {
    fn default() -> Self {
        Self::new()
    }
}

impl SpmcRingBuffer {
    pub fn new() -> Self {
        let mut buffer = Vec::with_capacity(RING_CAPACITY);
        let mut sequence_numbers = Vec::with_capacity(RING_CAPACITY);
        for i in 0..RING_CAPACITY {
            buffer.push(None);
            sequence_numbers.push(AtomicU64::new(i as u64));
        }
        Self {
            buffer,
            sequence_numbers,
            head: AtomicU64::new(0),
        }
    }

    /// Single Producer writes an event into the ring buffer.
    pub fn publish(&mut self, event: EngineEvent) -> u64 {
        let current_head = self.head.load(Ordering::Relaxed);
        let idx = (current_head as usize) & RING_MASK;

        self.buffer[idx] = Some(event);
        // Publish sequence release
        self.sequence_numbers[idx].store(current_head + 1, Ordering::Release);
        self.head.store(current_head + 1, Ordering::Release);

        current_head + 1
    }

    /// Consumer reads all available events after `last_seen_seq`.
    pub fn poll_events(&self, last_seen_seq: &mut u64, out_events: &mut Vec<EngineEvent>) {
        let current_head = self.head.load(Ordering::Acquire);
        if *last_seen_seq >= current_head {
            return;
        }

        // Clamp in case consumer lagged beyond buffer capacity
        let oldest_available = current_head.saturating_sub(RING_CAPACITY as u64);
        if *last_seen_seq < oldest_available {
            *last_seen_seq = oldest_available;
        }

        while *last_seen_seq < current_head {
            let idx = (*last_seen_seq as usize) & RING_MASK;
            let slot_seq = self.sequence_numbers[idx].load(Ordering::Acquire);
            if slot_seq == *last_seen_seq + 1 {
                if let Some(event) = &self.buffer[idx] {
                    out_events.push(event.clone());
                }
                *last_seen_seq += 1;
            } else {
                break;
            }
        }
    }
}
