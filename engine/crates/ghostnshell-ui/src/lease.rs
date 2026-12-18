use serde::{Deserialize, Serialize};

/// Deterministic Control Priority Hierarchy:
/// Autonomous (0) < Scheduled (1) < AntigravitySession(TTL) (2) < UserGrab (3).
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum ControlPriority {
    Autonomous = 0,
    ScheduledBehavior = 1,
    AntigravitySession = 2,
    UserGrab = 3,
}

impl ControlPriority {
    pub const fn to_u8(self) -> u8 {
        self as u8
    }

    pub const fn from_u8(val: u8) -> Self {
        match val {
            0 => Self::Autonomous,
            1 => Self::ScheduledBehavior,
            2 => Self::AntigravitySession,
            _ => Self::UserGrab,
        }
    }
}

/// Control Lease Manager with Deterministic Preemption.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ControlLeaseManager {
    pub companion_id: String,
    pub current_priority: ControlPriority,
    pub lease_holder: String,
    pub lease_expires_at: f64,
    pub x: f32,
    pub y: f32,
    pub current_action: String,
    pub active_speech: Option<String>,
}

impl Default for ControlLeaseManager {
    fn default() -> Self {
        Self::new("default")
    }
}

impl ControlLeaseManager {
    pub fn new(companion_id: impl Into<String>) -> Self {
        Self {
            companion_id: companion_id.into(),
            current_priority: ControlPriority::Autonomous,
            lease_holder: "autonomous".to_string(),
            lease_expires_at: 0.0,
            x: 200.0,
            y: 500.0,
            current_action: "idle".to_string(),
            active_speech: None,
        }
    }

    /// Check TTL expiry and revert to autonomous if expired.
    pub fn check_expiry(&mut self, current_time: f64) {
        if current_time >= self.lease_expires_at
            && self.current_priority != ControlPriority::Autonomous
        {
            self.current_priority = ControlPriority::Autonomous;
            self.lease_holder = "autonomous".to_string();
            self.lease_expires_at = 0.0;
        }
    }

    /// Request a control lease with specified priority.
    ///
    /// Higher or equal priority immediately preempts lower priority leases.
    pub fn request_control(
        &mut self,
        priority: ControlPriority,
        holder: impl Into<String>,
        ttl_seconds: f64,
        current_time: f64,
    ) -> bool {
        self.check_expiry(current_time);

        if priority >= self.current_priority {
            self.current_priority = priority;
            self.lease_holder = holder.into();
            self.lease_expires_at = current_time + ttl_seconds;
            true
        } else {
            false
        }
    }

    /// Explicitly release control back to autonomous if matching holder.
    pub fn release_control(&mut self, holder: &str) -> bool {
        if self.lease_holder == holder {
            self.current_priority = ControlPriority::Autonomous;
            self.lease_holder = "autonomous".to_string();
            self.lease_expires_at = 0.0;
            true
        } else {
            false
        }
    }

    /// User grab has highest priority (3) and immediately preempts any active session.
    pub fn user_grab_start(&mut self, current_time: f64) {
        self.request_control(
            ControlPriority::UserGrab,
            "user_grab",
            99999.0,
            current_time,
        );
    }

    /// User grab ends, restoring control back to autonomous.
    pub fn user_grab_end(&mut self) {
        self.release_control("user_grab");
    }

    /// Move command guarded by control lease priority.
    pub fn try_move(
        &mut self,
        target_x: f32,
        target_y: f32,
        current_time: f64,
    ) -> Result<(), &'static str> {
        self.check_expiry(current_time);
        if self.current_priority > ControlPriority::AntigravitySession {
            return Err("Preempted by user grab");
        }
        self.x = target_x;
        self.y = target_y;
        Ok(())
    }

    /// Act command guarded by control lease priority.
    pub fn try_act(&mut self, action_id: &str, current_time: f64) -> Result<(), &'static str> {
        self.check_expiry(current_time);
        if self.current_priority > ControlPriority::AntigravitySession {
            return Err("Preempted by user grab");
        }
        self.current_action = action_id.to_string();
        Ok(())
    }

    /// Speech command guarded by control lease priority.
    pub fn try_speak(&mut self, text: &str, current_time: f64) -> Result<(), &'static str> {
        self.check_expiry(current_time);
        if self.current_priority > ControlPriority::AntigravitySession {
            return Err("Preempted by user grab");
        }
        self.active_speech = Some(text.to_string());
        Ok(())
    }
}
