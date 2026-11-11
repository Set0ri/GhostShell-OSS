use ghostnshell_core::snapshot::CompanionStateSnapshot;
use serde::{Deserialize, Serialize};
use std::fs::{File, OpenOptions};
use std::io::{Read, Write};
use std::path::PathBuf;

/// Standard IEEE 802.3 CRC32 implementation from first principles.
pub fn calculate_crc32(bytes: &[u8]) -> u32 {
    let mut crc: u32 = 0xFFFF_FFFF;
    for &byte in bytes {
        crc ^= byte as u32;
        for _ in 0..8 {
            let mask = (crc & 1).wrapping_neg();
            crc = (crc >> 1) ^ (0xEDB8_8320 & mask);
        }
    }
    !crc
}

/// Budget escrow ledger entry for atomic spend reservation tracking.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BudgetEscrowEntry {
    pub reservation_id: u64,
    pub provider: String,
    pub model: String,
    pub reserved_usd: f64,
    pub committed_usd: f64,
    pub is_settled: bool,
}

/// Engine durable recovery checkpoint payload.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CheckpointPayload {
    pub checkpoint_seq: u64,
    pub timestamp_utc: String,
    pub latest_git_commit_sha: String,
    pub completed_milestones: Vec<String>,
    pub active_tasks: Vec<String>,
    pub budget_escrow_ledger: Vec<BudgetEscrowEntry>,
    pub companion_snapshots_bytes: Vec<u8>,
}

impl Default for CheckpointPayload {
    fn default() -> Self {
        Self {
            checkpoint_seq: 0,
            timestamp_utc: "2026-10-26T22:50:00Z".to_string(),
            latest_git_commit_sha: "0000000000000000000000000000000000000000".to_string(),
            completed_milestones: Vec::new(),
            active_tasks: Vec::new(),
            budget_escrow_ledger: Vec::new(),
            companion_snapshots_bytes: Vec::new(),
        }
    }
}

/// Header for append-only WAL binary frame.
/// Magic: 'G', 'N', 'S', 'W' (0x57534E47)
pub const WAL_MAGIC: u32 = 0x5753_4E47;

#[repr(C)]
#[derive(Debug, Clone, Copy)]
pub struct WalFrameHeader {
    pub magic: u32,
    pub length: u32,
    pub crc32: u32,
    pub seq: u64,
}

/// CheckpointWal engine for durable progress tracking and interrupt recovery.
pub struct CheckpointWal {
    pub wal_path: PathBuf,
    pub checkpoint_json_path: PathBuf,
    pub current_seq: u64,
}

impl CheckpointWal {
    pub fn new(wal_path: impl Into<PathBuf>, json_path: impl Into<PathBuf>) -> Self {
        Self {
            wal_path: wal_path.into(),
            checkpoint_json_path: json_path.into(),
            current_seq: 0,
        }
    }

    /// Append a checkpoint payload to the append-only WAL with CRC32 verification.
    pub fn append_wal(&mut self, payload: &CheckpointPayload) -> std::io::Result<u64> {
        let serialized = serde_json::to_vec(payload)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        let crc = calculate_crc32(&serialized);
        let seq = self.current_seq + 1;

        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.wal_path)?;

        // Write header
        file.write_all(&WAL_MAGIC.to_le_bytes())?;
        file.write_all(&(serialized.len() as u32).to_le_bytes())?;
        file.write_all(&crc.to_le_bytes())?;
        file.write_all(&seq.to_le_bytes())?;

        // Write body
        file.write_all(&serialized)?;
        file.flush()?;

        self.current_seq = seq;
        Ok(seq)
    }

    /// Atomically write the latest checkpoint to PROGRESS_CHECKPOINT.json via temp-file replacement.
    pub fn write_atomic_checkpoint_json(&self, payload: &CheckpointPayload) -> std::io::Result<()> {
        let temp_path = self.checkpoint_json_path.with_extension("tmp");
        let serialized = serde_json::to_string_pretty(payload)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        {
            let mut temp_file = File::create(&temp_path)?;
            temp_file.write_all(serialized.as_bytes())?;
            temp_file.flush()?;
        }

        std::fs::rename(&temp_path, &self.checkpoint_json_path)?;
        Ok(())
    }

    /// Recover state from WAL by replaying frames in sequence, validating CRC32 for each frame.
    pub fn rehydrate_from_wal(&mut self) -> std::io::Result<Option<CheckpointPayload>> {
        if !self.wal_path.exists() {
            return Ok(None);
        }

        let mut file = File::open(&self.wal_path)?;
        let mut last_valid_payload: Option<CheckpointPayload> = None;

        let mut header_buf = [0u8; 20]; // 4 + 4 + 4 + 8
        while file.read_exact(&mut header_buf).is_ok() {
            let magic =
                u32::from_le_bytes([header_buf[0], header_buf[1], header_buf[2], header_buf[3]]);
            if magic != WAL_MAGIC {
                break; // Corrupted or truncated frame
            }
            let length =
                u32::from_le_bytes([header_buf[4], header_buf[5], header_buf[6], header_buf[7]])
                    as usize;
            if length > 32 * 1024 * 1024 {
                break; // Corrupted length exceeding 32MB safety ceiling
            }
            let expected_crc =
                u32::from_le_bytes([header_buf[8], header_buf[9], header_buf[10], header_buf[11]]);
            let seq = u64::from_le_bytes([
                header_buf[12],
                header_buf[13],
                header_buf[14],
                header_buf[15],
                header_buf[16],
                header_buf[17],
                header_buf[18],
                header_buf[19],
            ]);

            let mut body = vec![0u8; length];
            if file.read_exact(&mut body).is_err() {
                break; // Truncated write
            }

            let actual_crc = calculate_crc32(&body);
            if actual_crc != expected_crc {
                break; // Corrupted write detected via CRC32
            }

            if let Ok(payload) = serde_json::from_slice::<CheckpointPayload>(&body) {
                self.current_seq = seq;
                last_valid_payload = Some(payload);
            }
        }

        Ok(last_valid_payload)
    }

    /// Rehydrate companion snapshots from byte buffer safely.
    pub fn unpack_snapshots(payload: &CheckpointPayload) -> Vec<CompanionStateSnapshot> {
        let bytes = &payload.companion_snapshots_bytes;
        let snap_size = std::mem::size_of::<CompanionStateSnapshot>();
        let mut list = Vec::new();
        for chunk in bytes.chunks_exact(snap_size) {
            let mut snap = CompanionStateSnapshot::default();
            unsafe {
                std::ptr::copy_nonoverlapping(
                    chunk.as_ptr(),
                    &mut snap as *mut CompanionStateSnapshot as *mut u8,
                    snap_size,
                );
            }
            list.push(snap);
        }
        list
    }
}
