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
    #[serde(default)]
    pub epoch: u64,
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
            epoch: 0,
            timestamp_utc: "2026-10-26T22:50:00Z".to_string(),
            latest_git_commit_sha: "0000000000000000000000000000000000000000".to_string(),
            completed_milestones: Vec::new(),
            active_tasks: Vec::new(),
            budget_escrow_ledger: Vec::new(),
            companion_snapshots_bytes: Vec::new(),
        }
    }
}

/// Header magic for append-only WAL binary frame.
/// Magic: 'G', 'W', 'A', 'L' (0x4C415747 in Little-Endian)
pub const WAL_MAGIC: u32 = 0x4C41_5747;

/// Legacy header magic for backwards-compatible rehydration.
/// Magic: 'G', 'N', 'S', 'W' (0x57534E47 in Little-Endian)
pub const LEGACY_WAL_MAGIC: u32 = 0x5753_4E47;

/// Compaction invalidation sentinel written to alternate WAL during atomic switch.
/// Magic: 'G', 'I', 'N', 'V' (0x564E4947 in Little-Endian)
pub const WAL_INVALIDATION_SENTINEL: u32 = 0x564E_4947;

/// Header for 24+len dual-CRC32 WAL binary frame (20 bytes).
/// Layout: [magic 4B][seq 8B][len 4B][header_crc32 4B]
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct WalFrameHeader {
    pub magic: u32,
    pub seq: u64,
    pub length: u32,
    pub header_crc32: u32,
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

    /// Append a checkpoint payload to the append-only WAL with 24+len dual-CRC32 framing.
    pub fn append_wal(&mut self, payload: &CheckpointPayload) -> std::io::Result<u64> {
        let serialized = serde_json::to_vec(payload)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        let seq = self.current_seq + 1;
        let len = serialized.len() as u32;

        // 16-byte pre-header: magic (4B) + seq (8B) + len (4B)
        let mut pre_header = [0u8; 16];
        pre_header[0..4].copy_from_slice(&WAL_MAGIC.to_le_bytes());
        pre_header[4..12].copy_from_slice(&seq.to_le_bytes());
        pre_header[12..16].copy_from_slice(&len.to_le_bytes());

        let header_crc = calculate_crc32(&pre_header);
        let payload_crc = calculate_crc32(&serialized);

        let mut file = OpenOptions::new()
            .create(true)
            .append(true)
            .open(&self.wal_path)?;

        // Write 20-byte header: pre_header (16B) + header_crc (4B)
        file.write_all(&pre_header)?;
        file.write_all(&header_crc.to_le_bytes())?;

        // Write payload: len bytes
        file.write_all(&serialized)?;

        // Write 4-byte trailer: payload_crc (4B)
        file.write_all(&payload_crc.to_le_bytes())?;
        file.flush()?;

        self.current_seq = seq;
        Ok(seq)
    }

    /// Atomically write the latest checkpoint to PROGRESS_CHECKPOINT.json via temp-file replacement.
    pub fn write_atomic_checkpoint_json(&self, payload: &CheckpointPayload) -> std::io::Result<()> {
        let temp_path = self
            .checkpoint_json_path
            .with_extension(format!("tmp.{}", std::process::id()));
        let serialized = serde_json::to_string_pretty(payload)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;

        {
            let mut temp_file = File::create(&temp_path)?;
            temp_file.write_all(serialized.as_bytes())?;
            temp_file.sync_all()?;
        }

        std::fs::rename(&temp_path, &self.checkpoint_json_path)?;
        Ok(())
    }

    /// Recover state from WAL by replaying frames in sequence.
    /// Supports both new 24+len dual-CRC32 framing (b"GWAL") and transparent legacy (b"GNSW") rehydration.
    pub fn rehydrate_from_wal(&mut self) -> std::io::Result<Option<CheckpointPayload>> {
        if !self.wal_path.exists() {
            return Ok(None);
        }

        let mut file = File::open(&self.wal_path)?;
        let mut last_valid_payload: Option<CheckpointPayload> = None;

        let mut header_buf = [0u8; 20];
        while file.read_exact(&mut header_buf).is_ok() {
            let magic =
                u32::from_le_bytes([header_buf[0], header_buf[1], header_buf[2], header_buf[3]]);

            if magic == WAL_INVALIDATION_SENTINEL {
                break; // Compaction invalidation sentinel encountered
            } else if magic == WAL_MAGIC {
                // Dual-CRC32 Frame: [magic 4B][seq 8B][len 4B][header_crc 4B]
                let seq = u64::from_le_bytes([
                    header_buf[4],
                    header_buf[5],
                    header_buf[6],
                    header_buf[7],
                    header_buf[8],
                    header_buf[9],
                    header_buf[10],
                    header_buf[11],
                ]);
                let length = u32::from_le_bytes([
                    header_buf[12],
                    header_buf[13],
                    header_buf[14],
                    header_buf[15],
                ]) as usize;
                let expected_header_crc = u32::from_le_bytes([
                    header_buf[16],
                    header_buf[17],
                    header_buf[18],
                    header_buf[19],
                ]);

                // Verify header CRC before allocating memory
                let actual_header_crc = calculate_crc32(&header_buf[0..16]);
                if actual_header_crc != expected_header_crc || length > 32 * 1024 * 1024 {
                    break; // Corrupted header or oversized length
                }

                let mut body = vec![0u8; length];
                if file.read_exact(&mut body).is_err() {
                    break; // Truncated body write
                }

                let mut trailer_buf = [0u8; 4];
                if file.read_exact(&mut trailer_buf).is_err() {
                    break; // Truncated trailer
                }
                let expected_payload_crc = u32::from_le_bytes(trailer_buf);
                let actual_payload_crc = calculate_crc32(&body);
                if actual_payload_crc != expected_payload_crc {
                    break; // Corrupted payload detected via CRC32
                }

                if let Ok(payload) = serde_json::from_slice::<CheckpointPayload>(&body) {
                    self.current_seq = seq;
                    last_valid_payload = Some(payload);
                }
            } else if magic == LEGACY_WAL_MAGIC {
                // Legacy frame: [magic 4B][len 4B][crc 4B][seq 8B]
                let length = u32::from_le_bytes([
                    header_buf[4],
                    header_buf[5],
                    header_buf[6],
                    header_buf[7],
                ]) as usize;
                let expected_crc = u32::from_le_bytes([
                    header_buf[8],
                    header_buf[9],
                    header_buf[10],
                    header_buf[11],
                ]);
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

                if length > 32 * 1024 * 1024 {
                    break;
                }

                let mut body = vec![0u8; length];
                if file.read_exact(&mut body).is_err() {
                    break;
                }

                let actual_crc = calculate_crc32(&body);
                if actual_crc != expected_crc {
                    break;
                }

                if let Ok(payload) = serde_json::from_slice::<CheckpointPayload>(&body) {
                    self.current_seq = seq;
                    last_valid_payload = Some(payload);
                }
            } else {
                break; // Unknown magic or corruption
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

/// Ping-Pong WAL Manager with Parity Epochs, Atomic Compaction Switching, and Genesis Bootstrap.
///
/// Parity Epochs:
/// - Even epochs (epoch % 2 == 0): `ckpt_0.json` (checkpoint snapshot) + `wal_0.wal` (append log)
/// - Odd epochs  (epoch % 2 == 1): `ckpt_1.json` (checkpoint snapshot) + `wal_1.wal` (append log)
pub struct PingPongWalManager {
    pub base_dir: PathBuf,
    pub current_epoch: u64,
    pub current_seq: u64,
    pub current_checkpoint: CheckpointPayload,
}

impl PingPongWalManager {
    /// Initialize or rehydrate PingPongWalManager with Genesis Bootstrap.
    ///
    /// If neither checkpoint exists, initializes genesis state (epoch 0, seq 0).
    /// If checkpoints exist, selects the newest valid parity epoch and rehydrates WAL.
    pub fn new(base_dir: impl Into<PathBuf>) -> std::io::Result<Self> {
        let base_dir = base_dir.into();
        std::fs::create_dir_all(&base_dir)?;

        let ckpt_0_path = base_dir.join("ckpt_0.json");
        let ckpt_1_path = base_dir.join("ckpt_1.json");

        let p0: Option<CheckpointPayload> = if ckpt_0_path.exists() {
            std::fs::read_to_string(&ckpt_0_path)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
        } else {
            None
        };

        let p1: Option<CheckpointPayload> = if ckpt_1_path.exists() {
            std::fs::read_to_string(&ckpt_1_path)
                .ok()
                .and_then(|s| serde_json::from_str(&s).ok())
        } else {
            None
        };

        // Determine active parity epoch based on sequence
        let (active_epoch, mut active_payload) = match (p0, p1) {
            (Some(c0), Some(c1)) => {
                let c1_is_newer = if c0.epoch > 0 || c1.epoch > 0 {
                    if c1.epoch != c0.epoch {
                        c1.epoch > c0.epoch
                    } else {
                        c1.checkpoint_seq >= c0.checkpoint_seq
                    }
                } else {
                    c1.checkpoint_seq >= c0.checkpoint_seq
                };

                if c1_is_newer {
                    let ep = if c1.epoch > 0 { c1.epoch } else { 1 };
                    (ep, c1)
                } else {
                    let ep = c0.epoch;
                    (ep, c0)
                }
            }
            (Some(c0), None) => (c0.epoch, c0),
            (None, Some(c1)) => {
                let ep = if c1.epoch > 0 { c1.epoch } else { 1 };
                (ep, c1)
            }
            (None, None) => (0u64, CheckpointPayload::default()),
        };

        let active_wal_path = if active_epoch % 2 == 0 {
            base_dir.join("wal_0.wal")
        } else {
            base_dir.join("wal_1.wal")
        };

        let active_ckpt_path = if active_epoch % 2 == 0 {
            ckpt_0_path
        } else {
            ckpt_1_path
        };

        let mut current_seq = active_payload.checkpoint_seq;

        // Rehydrate from active WAL if present
        if active_wal_path.exists() {
            let should_truncate = if let Ok(mut f) = File::open(&active_wal_path) {
                let mut magic_buf = [0u8; 4];
                if f.read_exact(&mut magic_buf).is_ok() {
                    u32::from_le_bytes(magic_buf) == WAL_INVALIDATION_SENTINEL
                } else {
                    false
                }
            } else {
                false
            };

            if should_truncate {
                let _ = OpenOptions::new()
                    .write(true)
                    .truncate(true)
                    .open(&active_wal_path);
            } else {
                let mut wal_reader = CheckpointWal::new(&active_wal_path, &active_ckpt_path);
                wal_reader.current_seq = current_seq;
                if let Ok(Some(latest_frame)) = wal_reader.rehydrate_from_wal() {
                    current_seq = wal_reader.current_seq;
                    active_payload = latest_frame;
                    if active_payload.epoch == 0 && active_epoch > 0 {
                        active_payload.epoch = active_epoch;
                    }
                }
            }
        }

        Ok(Self {
            base_dir,
            current_epoch: active_epoch,
            current_seq,
            current_checkpoint: active_payload,
        })
    }

    /// Paths for given epoch (ckpt_json, wal_path).
    pub fn paths_for_epoch(&self, epoch: u64) -> (PathBuf, PathBuf) {
        if epoch.is_multiple_of(2) {
            (
                self.base_dir.join("ckpt_0.json"),
                self.base_dir.join("wal_0.wal"),
            )
        } else {
            (
                self.base_dir.join("ckpt_1.json"),
                self.base_dir.join("wal_1.wal"),
            )
        }
    }

    /// Active checkpoint JSON and active WAL paths.
    pub fn active_paths(&self) -> (PathBuf, PathBuf) {
        self.paths_for_epoch(self.current_epoch)
    }

    pub fn active_checkpoint_path(&self) -> PathBuf {
        self.active_paths().0
    }

    pub fn active_wal_path(&self) -> PathBuf {
        self.active_paths().1
    }

    /// Append a checkpoint payload to the active parity WAL using 24+len framing.
    pub fn append(&mut self, payload: &CheckpointPayload) -> std::io::Result<u64> {
        let (active_ckpt, active_wal) = self.active_paths();
        let mut wal = CheckpointWal::new(&active_wal, &active_ckpt);
        wal.current_seq = self.current_seq;

        let mut to_append = payload.clone();
        to_append.epoch = self.current_epoch;

        let seq = wal.append_wal(&to_append)?;
        self.current_seq = seq;
        self.current_checkpoint = to_append;
        self.current_checkpoint.checkpoint_seq = seq;
        Ok(seq)
    }

    /// Compaction and atomic parity switch:
    /// 1. Write `b"GINV"` invalidation sentinel to alternate WAL + `sync_all()`.
    /// 2. Write current checkpoint payload atomically to alternate checkpoint JSON + `sync_all()`.
    /// 3. Truncate alternate WAL to 0 bytes + `sync_all()`.
    /// 4. Switch active parity epoch (`current_epoch += 1`).
    pub fn checkpoint_and_compact(&mut self) -> std::io::Result<()> {
        let next_epoch = self.current_epoch + 1;
        let (alt_ckpt, alt_wal) = self.paths_for_epoch(next_epoch);

        // Step 1: Invalidate alternate WAL with sentinel before touching data
        {
            let mut file = OpenOptions::new()
                .create(true)
                .write(true)
                .truncate(true)
                .open(&alt_wal)?;
            file.write_all(&WAL_INVALIDATION_SENTINEL.to_le_bytes())?;
            file.sync_all()?;
        }

        // Step 2: Write checkpoint JSON atomically via temp file replacement
        self.current_checkpoint.epoch = next_epoch;
        let tmp_path = alt_ckpt.with_extension(format!("tmp.{}", std::process::id()));
        let serialized = serde_json::to_string_pretty(&self.current_checkpoint)
            .map_err(|e| std::io::Error::new(std::io::ErrorKind::InvalidData, e))?;
        {
            let mut file = File::create(&tmp_path)?;
            file.write_all(serialized.as_bytes())?;
            file.sync_all()?;
        }
        std::fs::rename(&tmp_path, &alt_ckpt)?;

        // Step 3: Truncate alternate WAL to 0 bytes and sync
        {
            let file = OpenOptions::new()
                .write(true)
                .truncate(true)
                .open(&alt_wal)?;
            file.sync_all()?;
        }

        // Step 4: Advance active epoch
        self.current_epoch = next_epoch;
        Ok(())
    }
}
