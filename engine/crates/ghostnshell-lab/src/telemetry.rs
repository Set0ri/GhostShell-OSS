use parking_lot::RwLock;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};

/// Error severity level.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum ErrorSeverity {
    Trace,
    Debug,
    Info,
    Warning,
    Error,
    Critical,
}

/// Structured error record captured by the engine subsystem.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct StructuredError {
    pub timestamp_ms: u64,
    pub subsystem: String,
    pub code: i32,
    pub message: String,
    pub severity: ErrorSeverity,
    pub context_map: HashMap<String, String>,
}

/// Thread-safe ring buffer for structured errors.
pub struct StructuredErrorRingBuffer {
    buffer: Vec<RwLock<Option<StructuredError>>>,
    head: AtomicUsize,
    capacity: usize,
}

impl StructuredErrorRingBuffer {
    pub fn new(capacity: usize) -> Self {
        let cap = capacity.max(16);
        let mut buffer = Vec::with_capacity(cap);
        for _ in 0..cap {
            buffer.push(RwLock::new(None));
        }
        Self {
            buffer,
            head: AtomicUsize::new(0),
            capacity: cap,
        }
    }

    pub fn push(&self, error: StructuredError) {
        let idx = self.head.fetch_add(1, Ordering::SeqCst) % self.capacity;
        let mut slot = self.buffer[idx].write();
        *slot = Some(error);
    }

    pub fn count(&self) -> usize {
        let h = self.head.load(Ordering::SeqCst);
        h.min(self.capacity)
    }

    pub fn get_recent(&self, max_count: usize) -> Vec<StructuredError> {
        let current_head = self.head.load(Ordering::SeqCst);
        let total_available = current_head.min(self.capacity);
        let count_to_return = max_count.min(total_available);

        let mut errors = Vec::with_capacity(count_to_return);
        for i in 0..count_to_return {
            let offset = (current_head + self.capacity - 1 - i) % self.capacity;
            let slot = self.buffer[offset].read();
            if let Some(ref err) = *slot {
                errors.push(err.clone());
            }
        }
        errors
    }
}

/// Bounding-box and spatial visualization toggles.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize, Default)]
pub struct BoundingBoxToggles {
    pub show_shell_hitbox: bool,
    pub show_contact_circle: bool,
    pub show_near_circle: bool,
    pub show_social_circle: bool,
    pub show_peripheral_circle: bool,
    pub show_collision_hull: bool,
}

impl BoundingBoxToggles {
    pub fn all_enabled() -> Self {
        Self {
            show_shell_hitbox: true,
            show_contact_circle: true,
            show_near_circle: true,
            show_social_circle: true,
            show_peripheral_circle: true,
            show_collision_hull: true,
        }
    }

    pub fn any_enabled(&self) -> bool {
        self.show_shell_hitbox
            || self.show_contact_circle
            || self.show_near_circle
            || self.show_social_circle
            || self.show_peripheral_circle
            || self.show_collision_hull
    }

    pub fn toggle_all(&mut self) -> bool {
        let new_state = !self.any_enabled();
        self.show_shell_hitbox = new_state;
        self.show_contact_circle = new_state;
        self.show_near_circle = new_state;
        self.show_social_circle = new_state;
        self.show_peripheral_circle = new_state;
        self.show_collision_hull = new_state;
        new_state
    }
}

/// Real-time OS-measured and estimated companion resource usage metrics.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ResourceTelemetry {
    pub cpu_usage_pct: f32,
    pub estimated_cpu_pct: f32,
    pub gpu_memory_mb: f32,
    pub gpu_compute_pct: f32,
    pub ram_rss_bytes: u64,
    pub ram_usage_mb: f32,
    #[serde(default)]
    pub measured_process_rss_bytes: u64,
    #[serde(default)]
    pub measured_process_ram_mb: f32,
    #[serde(default)]
    pub measured_process_cpu_pct: f32,
    #[serde(default)]
    pub estimated_ram_mb: f32,
}

impl Default for ResourceTelemetry {
    fn default() -> Self {
        Self {
            cpu_usage_pct: 2.4,
            estimated_cpu_pct: 2.7,
            gpu_memory_mb: 48.0,
            gpu_compute_pct: 4.1,
            ram_rss_bytes: 134_217_728, // 128 MB composite envelope default
            ram_usage_mb: 128.0,
            measured_process_rss_bytes: 0,
            measured_process_ram_mb: 0.0,
            measured_process_cpu_pct: 0.0,
            estimated_ram_mb: 128.0,
        }
    }
}

/// Fixed-timestep FPS counter and physics tick jitter.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TimingMetrics {
    pub fps: f32,
    pub target_fps: u32,
    pub frame_time_ms: f32,
    pub physics_tick_jitter_us: u64,
    pub physics_rate_hz: u32,
}

impl Default for TimingMetrics {
    fn default() -> Self {
        Self {
            fps: 120.0,
            target_fps: 120,
            frame_time_ms: 0.35,
            physics_tick_jitter_us: 12,
            physics_rate_hz: 120,
        }
    }
}

/// Combined Telemetry Lab HUD snapshot.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TelemetryHudSnapshot {
    pub resources: ResourceTelemetry,
    pub timing: TimingMetrics,
    pub bounding_boxes: BoundingBoxToggles,
    pub active_companions: usize,
    pub structured_error_count: usize,
}

#[derive(Debug, Clone, Copy)]
struct CpuSampleState {
    last_proc_100ns: u64,
    last_wall_instant: std::time::Instant,
}

/// Query real OS process RSS bytes and cumulative CPU time (in 100ns units).
pub fn sample_os_process_raw() -> (u64, u64) {
    #[cfg(target_os = "windows")]
    {
        #[repr(C)]
        struct ProcessMemoryCounters {
            cb: u32,
            page_fault_count: u32,
            peak_working_set_size: usize,
            working_set_size: usize,
            quota_peak_paged_pool_usage: usize,
            quota_paged_pool_usage: usize,
            quota_peak_non_paged_pool_usage: usize,
            quota_non_paged_pool_usage: usize,
            pagefile_usage: usize,
            peak_pagefile_usage: usize,
        }
        #[link(name = "kernel32")]
        extern "system" {
            fn GetCurrentProcess() -> isize;
            fn K32GetProcessMemoryInfo(
                process: isize,
                ppsmem_counters: *mut ProcessMemoryCounters,
                cb: u32,
            ) -> i32;
            fn GetProcessTimes(
                h_process: isize,
                lp_creation_time: *mut u64,
                lp_exit_time: *mut u64,
                lp_kernel_time: *mut u64,
                lp_user_time: *mut u64,
            ) -> i32;
        }
        unsafe {
            let proc_handle = GetCurrentProcess();
            let mut pmc = std::mem::zeroed::<ProcessMemoryCounters>();
            pmc.cb = std::mem::size_of::<ProcessMemoryCounters>() as u32;
            let rss = if K32GetProcessMemoryInfo(proc_handle, &mut pmc, pmc.cb) != 0 {
                pmc.working_set_size as u64
            } else {
                0
            };
            let (mut c_time, mut e_time, mut k_time, mut u_time) = (0u64, 0u64, 0u64, 0u64);
            let cpu_100ns = if GetProcessTimes(
                proc_handle,
                &mut c_time,
                &mut e_time,
                &mut k_time,
                &mut u_time,
            ) != 0
            {
                k_time.saturating_add(u_time)
            } else {
                0
            };
            (rss, cpu_100ns)
        }
    }
    #[cfg(any(target_os = "linux", target_os = "android"))]
    {
        let rss = std::fs::read_to_string("/proc/self/statm")
            .ok()
            .and_then(|s| s.split_whitespace().nth(1)?.parse::<u64>().ok())
            .map(|pages| pages.saturating_mul(4096))
            .unwrap_or(0);
        let cpu_100ns = std::fs::read_to_string("/proc/self/stat")
            .ok()
            .and_then(|s| {
                let after = s.rfind(')')?;
                let fields: Vec<&str> = s[after + 1..].split_whitespace().collect();
                let utime: u64 = fields.get(11)?.parse().ok()?;
                let stime: u64 = fields.get(12)?.parse().ok()?;
                // Assume standard 100 Hz USER_HZ -> 1 tick = 10ms = 100_000 * 100ns
                Some(utime.saturating_add(stime).saturating_mul(100_000))
            })
            .unwrap_or(0);
        (rss, cpu_100ns)
    }
    #[cfg(target_os = "macos")]
    {
        // Darwin's proc_taskinfo (sys/proc_info.h) starts with six u64
        // counters and ends with twelve i32 fields.
        #[repr(C)]
        #[derive(Default)]
        struct TaskInfo {
            virtual_bytes: u64,
            resident_bytes: u64,
            user_ns: u64,
            system_ns: u64,
            thread_times: [u64; 2],
            counters: [i32; 12],
        }
        unsafe extern "C" {
            fn proc_pidinfo(pid: i32, flavor: i32, arg: u64, buf: *mut TaskInfo, size: i32) -> i32;
        }
        const PROC_PIDTASKINFO: i32 = 4;
        let mut info = TaskInfo::default();
        let size = std::mem::size_of::<TaskInfo>() as i32;
        // SAFETY: the kernel writes at most size bytes into this initialized,
        // correctly aligned, integer-only buffer. Ignore incomplete samples.
        if unsafe {
            proc_pidinfo(
                std::process::id() as i32,
                PROC_PIDTASKINFO,
                0,
                &mut info,
                size,
            )
        } == size
        {
            (
                info.resident_bytes,
                info.user_ns.saturating_add(info.system_ns) / 100,
            )
        } else {
            (0, 0)
        }
    }
    #[cfg(not(any(
        target_os = "windows",
        target_os = "linux",
        target_os = "android",
        target_os = "macos"
    )))]
    {
        (0, 0)
    }
}

/// Telemetry Lab manager service.
pub struct TelemetryLab {
    pub bounding_boxes: RwLock<BoundingBoxToggles>,
    pub errors: StructuredErrorRingBuffer,
    pub timing: RwLock<TimingMetrics>,
    pub resources: RwLock<ResourceTelemetry>,
    has_manual_override: std::sync::atomic::AtomicBool,
    cpu_sampler: RwLock<Option<CpuSampleState>>,
}

impl Default for TelemetryLab {
    fn default() -> Self {
        Self::new()
    }
}

impl TelemetryLab {
    pub fn new() -> Self {
        let (_, proc_100ns) = sample_os_process_raw();
        Self {
            bounding_boxes: RwLock::new(BoundingBoxToggles::default()),
            errors: StructuredErrorRingBuffer::new(128),
            timing: RwLock::new(TimingMetrics::default()),
            resources: RwLock::new(ResourceTelemetry::default()),
            has_manual_override: std::sync::atomic::AtomicBool::new(false),
            cpu_sampler: RwLock::new(Some(CpuSampleState {
                last_proc_100ns: proc_100ns,
                last_wall_instant: std::time::Instant::now(),
            })),
        }
    }

    pub fn toggle_bounding_boxes(&self) -> bool {
        let mut bb = self.bounding_boxes.write();
        bb.toggle_all()
    }

    pub fn set_bounding_boxes(&self, toggles: BoundingBoxToggles) {
        let mut bb = self.bounding_boxes.write();
        *bb = toggles;
    }

    pub fn log_error(
        &self,
        subsystem: impl Into<String>,
        code: i32,
        message: impl Into<String>,
        severity: ErrorSeverity,
        context: HashMap<String, String>,
    ) {
        let now_ms = match std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH) {
            Ok(d) => d.as_millis() as u64,
            Err(_) => 0,
        };
        self.errors.push(StructuredError {
            timestamp_ms: now_ms,
            subsystem: subsystem.into(),
            code,
            message: message.into(),
            severity,
            context_map: context,
        });
    }

    pub fn update_timing(&self, fps: f32, frame_time_ms: f32, jitter_us: u64) {
        let mut t = self.timing.write();
        t.fps = fps;
        t.frame_time_ms = frame_time_ms;
        t.physics_tick_jitter_us = jitter_us;
    }

    pub fn update_resources(&self, cpu_pct: f32, gpu_mem_mb: f32, gpu_pct: f32, ram_bytes: u64) {
        let mut r = self.resources.write();
        r.cpu_usage_pct = cpu_pct;
        r.estimated_cpu_pct = cpu_pct * 1.12;
        r.gpu_memory_mb = gpu_mem_mb;
        r.gpu_compute_pct = gpu_pct;
        r.ram_rss_bytes = ram_bytes;
        r.ram_usage_mb = (ram_bytes as f32) / (1024.0 * 1024.0);
        self.has_manual_override
            .store(true, std::sync::atomic::Ordering::SeqCst);
    }

    fn sample_measured_process(&self) -> (u64, f32, f32) {
        let (rss_bytes, proc_100ns) = sample_os_process_raw();
        let ram_mb = (rss_bytes as f32) / (1024.0 * 1024.0);
        let now = std::time::Instant::now();
        let cores = std::thread::available_parallelism()
            .map(|n| n.get() as f64)
            .unwrap_or(1.0);
        let mut guard = self.cpu_sampler.write();
        let cpu_pct = if let Some(prev) = *guard {
            let wall_ns = now.duration_since(prev.last_wall_instant).as_nanos() as f64;
            if wall_ns >= 5_000_000.0 {
                let proc_ns = proc_100ns.saturating_sub(prev.last_proc_100ns) as f64 * 100.0;
                *guard = Some(CpuSampleState {
                    last_proc_100ns: proc_100ns,
                    last_wall_instant: now,
                });
                ((proc_ns / (wall_ns * cores)) * 100.0).clamp(0.0, 100.0) as f32
            } else {
                0.0
            }
        } else {
            *guard = Some(CpuSampleState {
                last_proc_100ns: proc_100ns,
                last_wall_instant: now,
            });
            0.0
        };
        (rss_bytes, ram_mb, cpu_pct)
    }

    pub fn get_hud_snapshot(&self, active_companions: usize) -> TelemetryHudSnapshot {
        let mut res = self.resources.read().clone();
        let (measured_rss, measured_mb, measured_cpu) = self.sample_measured_process();
        res.measured_process_rss_bytes = measured_rss;
        res.measured_process_ram_mb = measured_mb;
        res.measured_process_cpu_pct = measured_cpu;

        let est_ram_bytes = 134_217_728u64 + ((active_companions as u64) * 12_582_912);
        res.estimated_ram_mb = (est_ram_bytes as f32) / (1024.0 * 1024.0);

        if !self
            .has_manual_override
            .load(std::sync::atomic::Ordering::SeqCst)
        {
            let base_cpu = (2.4 + (active_companions as f32 * 0.32)).max(measured_cpu);
            res.cpu_usage_pct = base_cpu;
            res.estimated_cpu_pct = base_cpu * 1.15;
            res.gpu_compute_pct = 4.1 + (active_companions as f32 * 0.48);
            res.gpu_memory_mb = 48.0 + (active_companions as f32 * 6.0);
            res.ram_rss_bytes = est_ram_bytes.max(measured_rss);
            res.ram_usage_mb = (res.ram_rss_bytes as f32) / (1024.0 * 1024.0);
        }

        TelemetryHudSnapshot {
            resources: res,
            timing: self.timing.read().clone(),
            bounding_boxes: *self.bounding_boxes.read(),
            active_companions,
            structured_error_count: self.errors.count(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_telemetry_hud_and_bounding_boxes() {
        let lab = TelemetryLab::new();
        assert!(!lab.bounding_boxes.read().any_enabled());

        let toggled = lab.toggle_bounding_boxes();
        assert!(toggled);
        assert!(lab.bounding_boxes.read().show_shell_hitbox);
        assert!(lab.bounding_boxes.read().show_contact_circle);
        assert!(lab.bounding_boxes.read().show_collision_hull);

        let snap = lab.get_hud_snapshot(3);
        assert_eq!(snap.active_companions, 3);
        assert!(snap.resources.cpu_usage_pct > 2.0);
        assert!(snap.resources.ram_usage_mb > 100.0);
        assert!(snap.bounding_boxes.show_shell_hitbox);
    }

    #[test]
    fn test_structured_error_ring_buffer() {
        let lab = TelemetryLab::new();
        let mut ctx = HashMap::new();
        ctx.insert("shell_id".to_string(), "draco".to_string());

        lab.log_error(
            "ghostnshell-spatial",
            1004,
            "Density threshold exceeded",
            ErrorSeverity::Warning,
            ctx,
        );
        assert_eq!(lab.errors.count(), 1);

        let recent = lab.errors.get_recent(5);
        assert_eq!(recent.len(), 1);
        assert_eq!(recent[0].subsystem, "ghostnshell-spatial");
        assert_eq!(recent[0].code, 1004);
        assert_eq!(recent[0].severity, ErrorSeverity::Warning);
    }
}
