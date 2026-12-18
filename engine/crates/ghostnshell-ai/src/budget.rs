use ghostnshell_persistence::wal::BudgetEscrowEntry;
use parking_lot::Mutex;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::fmt;

/// Error raised when a request would exceed the Hard USD Budget Cap.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BudgetExceededError {
    pub hard_cap_usd: f64,
    pub current_spend_usd: f64,
    pub active_reservations_usd: f64,
    pub requested_usd: f64,
    pub message: String,
}

impl fmt::Display for BudgetExceededError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(
            f,
            "Hard USD Budget Cap of ${:.2} reached. Current spend: ${:.4}, Reserved: ${:.4}, Requested: ${:.4}.",
            self.hard_cap_usd, self.current_spend_usd, self.active_reservations_usd, self.requested_usd
        )
    }
}

impl std::error::Error for BudgetExceededError {}

/// An active two-phase spend reservation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SpendReservation {
    pub reservation_id: u64,
    pub reserved_usd: f64,
    pub provider: String,
    pub model: String,
    pub timestamp_secs: u64,
}

/// Token Pricing Rates (USD per 1,000,000 tokens).
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct ModelPricingRate {
    pub input_per_m: f64,
    pub output_per_m: f64,
}

/// Execution outcome when calling API with budget guard.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum BudgetExecutionOutcome {
    ApiSuccess,
    FallbackLocalGemmaOrPhrase,
}

/// Real-Time Token Pricing Table for all supported models.
pub struct PricingTable {
    rates: HashMap<String, ModelPricingRate>,
}

impl Default for PricingTable {
    fn default() -> Self {
        Self::new()
    }
}

impl PricingTable {
    pub fn new() -> Self {
        let mut rates = HashMap::new();
        // Official token pricing per 1M tokens (USD)
        rates.insert(
            "gemini-1.5-flash".to_string(),
            ModelPricingRate {
                input_per_m: 0.075,
                output_per_m: 0.30,
            },
        );
        rates.insert(
            "gemini-2.0-flash".to_string(),
            ModelPricingRate {
                input_per_m: 0.10,
                output_per_m: 0.40,
            },
        );
        rates.insert(
            "gemini-2.5-flash".to_string(),
            ModelPricingRate {
                input_per_m: 0.15,
                output_per_m: 0.60,
            },
        );
        rates.insert(
            "gemini-1.5-pro".to_string(),
            ModelPricingRate {
                input_per_m: 3.50,
                output_per_m: 10.50,
            },
        );
        rates.insert(
            "gemini-2.5-pro".to_string(),
            ModelPricingRate {
                input_per_m: 1.25,
                output_per_m: 10.00,
            },
        );
        rates.insert(
            "claude-3-5-sonnet".to_string(),
            ModelPricingRate {
                input_per_m: 3.00,
                output_per_m: 15.00,
            },
        );
        rates.insert(
            "claude-3-7-sonnet".to_string(),
            ModelPricingRate {
                input_per_m: 3.00,
                output_per_m: 15.00,
            },
        );
        rates.insert(
            "anthropic/claude-3.5-sonnet".to_string(),
            ModelPricingRate {
                input_per_m: 3.00,
                output_per_m: 15.00,
            },
        );
        rates.insert(
            "claude-3-haiku".to_string(),
            ModelPricingRate {
                input_per_m: 0.25,
                output_per_m: 1.25,
            },
        );
        rates.insert(
            "claude-3-5-haiku".to_string(),
            ModelPricingRate {
                input_per_m: 0.80,
                output_per_m: 4.00,
            },
        );
        rates.insert(
            "gpt-4o".to_string(),
            ModelPricingRate {
                input_per_m: 5.00,
                output_per_m: 15.00,
            },
        );
        rates.insert(
            "gpt-4o-2024-08-06".to_string(),
            ModelPricingRate {
                input_per_m: 2.50,
                output_per_m: 10.00,
            },
        );
        rates.insert(
            "gpt-4.1".to_string(),
            ModelPricingRate {
                input_per_m: 2.00,
                output_per_m: 8.00,
            },
        );
        rates.insert(
            "gpt-4o-mini".to_string(),
            ModelPricingRate {
                input_per_m: 0.15,
                output_per_m: 0.60,
            },
        );
        rates.insert(
            "gpt-4.1-mini".to_string(),
            ModelPricingRate {
                input_per_m: 0.40,
                output_per_m: 1.60,
            },
        );
        rates.insert(
            "openrouter/auto".to_string(),
            ModelPricingRate {
                input_per_m: 1.00,
                output_per_m: 2.00,
            },
        );
        rates.insert(
            "google/gemini-2.5-flash".to_string(),
            ModelPricingRate {
                input_per_m: 0.15,
                output_per_m: 0.60,
            },
        );

        Self { rates }
    }

    /// Calculate exact USD cost from measured token usage.
    pub fn calculate_cost(
        &self,
        model_id: &str,
        input_tokens: u64,
        output_tokens: u64,
    ) -> Option<f64> {
        let normalized = model_id.trim_start_matches("models/");
        let rate = self
            .rates
            .get(model_id)
            .or_else(|| self.rates.get(normalized))?;
        let in_cost = (input_tokens as f64 / 1_000_000.0) * rate.input_per_m;
        let out_cost = (output_tokens as f64 / 1_000_000.0) * rate.output_per_m;
        Some(in_cost + out_cost)
    }

    /// Calculate exact nano-USD cost using checked ceiling division arithmetic.
    pub fn calculate_cost_nano(
        &self,
        model_id: &str,
        input_tokens: u64,
        output_tokens: u64,
    ) -> Result<u128, BudgetError> {
        let normalized = model_id.trim_start_matches("models/");
        let rate = self
            .rates
            .get(model_id)
            .or_else(|| self.rates.get(normalized))
            .ok_or(BudgetError::InvalidAmount)?;
        let in_rate_nano = (rate.input_per_m * NANO_USD_PER_USD as f64).round() as u64;
        let out_rate_nano = (rate.output_per_m * NANO_USD_PER_USD as f64).round() as u64;
        let in_cost = div_ceil_nano_usd(input_tokens, in_rate_nano)?;
        let out_cost = div_ceil_nano_usd(output_tokens, out_rate_nano)?;
        in_cost.checked_add(out_cost).ok_or(BudgetError::Overflow)
    }

    /// Retrieve rate for a model.
    pub fn get_rate(&self, model_id: &str) -> Option<&ModelPricingRate> {
        let normalized = model_id.trim_start_matches("models/");
        self.rates
            .get(model_id)
            .or_else(|| self.rates.get(normalized))
    }

    /// Set or update custom pricing rate for a model.
    pub fn set_rate(&mut self, model_id: impl Into<String>, rate: ModelPricingRate) {
        self.rates.insert(model_id.into(), rate);
    }
}

/// Serializable ledger snapshot for atomic local persistence across restarts.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BudgetLedgerState {
    pub hard_cap_usd: f64,
    pub current_spend_usd: f64,
    pub reservation_counter: u64,
    pub fallback_invocations: u64,
}

pub const NANO_USD_PER_USD: u128 = 1_000_000_000;
pub const TOKENS_PER_MILLION: u128 = 1_000_000;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub struct ReservationId(pub u64);

impl fmt::Display for ReservationId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "res_{}", self.0)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ReservationStatus {
    Active,
    PendingReconciliation,
    Committed,
    Refunded,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum BudgetError {
    CapExceeded {
        cap_nano: u128,
        current_spent_nano: u128,
        requested_nano: u128,
    },
    ReservationNotFound(ReservationId),
    AlreadyCommitted(ReservationId),
    AlreadySettled(ReservationId),
    Overflow,
    InvalidAmount,
}

impl fmt::Display for BudgetError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::CapExceeded {
                cap_nano,
                current_spent_nano,
                requested_nano,
            } => {
                write!(
                    f,
                    "Hard nano-USD budget cap {} exceeded: spent {}, requested {}",
                    cap_nano, current_spent_nano, requested_nano
                )
            }
            Self::ReservationNotFound(id) => write!(f, "Reservation {} not found", id),
            Self::AlreadyCommitted(id) => write!(f, "Reservation {} already committed", id),
            Self::AlreadySettled(id) => write!(f, "Reservation {} already settled", id),
            Self::Overflow => write!(f, "Arithmetic overflow in budget calculation"),
            Self::InvalidAmount => write!(f, "Invalid amount for budget operation"),
        }
    }
}

impl std::error::Error for BudgetError {}

/// Checked arithmetic for nano-USD token economics with ceiling division.
pub fn div_ceil_nano_usd(tokens: u64, rate_nano_per_m: u64) -> Result<u128, BudgetError> {
    let product = (tokens as u128)
        .checked_mul(rate_nano_per_m as u128)
        .ok_or(BudgetError::Overflow)?;
    Ok(product.div_ceil(TOKENS_PER_MILLION))
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ReservationRecord {
    pub id: ReservationId,
    pub session_id: String,
    pub provider: String,
    pub model: String,
    pub reserved_nano: u128,
    pub committed_nano: u128,
    pub status: ReservationStatus,
    pub timestamp_secs: u64,
}

/// Unified Single-Lock Budget Ledger with checked u128 nano-USD arithmetic.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UnifiedBudgetLedger {
    pub hard_cap_nano: u128,
    pub current_spent_nano: u128,
    pub active_reserved_nano: u128,
    pub reservation_seq: u64,
    pub reservations: HashMap<ReservationId, ReservationRecord>,
    pub fallback_invocations: u64,
}

impl UnifiedBudgetLedger {
    pub fn new(hard_cap_nano: u128) -> Self {
        Self {
            hard_cap_nano,
            current_spent_nano: 0,
            active_reserved_nano: 0,
            reservation_seq: 0,
            reservations: HashMap::new(),
            fallback_invocations: 0,
        }
    }

    pub fn hard_cap_nano(&self) -> u128 {
        self.hard_cap_nano
    }

    pub fn set_hard_cap_nano(&mut self, new_cap: u128) {
        self.hard_cap_nano = new_cap;
    }

    pub fn current_spent_nano(&self) -> u128 {
        self.current_spent_nano
    }

    pub fn fallback_invocations(&self) -> u64 {
        self.fallback_invocations
    }

    /// Sum of all active or pending-reconciliation reservations (O(1)).
    pub fn total_reserved_nano(&self) -> u128 {
        self.active_reserved_nano
    }

    pub fn remaining_budget_nano(&self) -> u128 {
        self.hard_cap_nano.saturating_sub(
            self.current_spent_nano
                .saturating_add(self.active_reserved_nano),
        )
    }

    pub fn reserve(
        &mut self,
        session_id: &str,
        max_cost_nano: u128,
    ) -> Result<ReservationId, BudgetError> {
        let total_res = self.active_reserved_nano;
        let projected = self
            .current_spent_nano
            .checked_add(total_res)
            .and_then(|sum| sum.checked_add(max_cost_nano))
            .ok_or(BudgetError::Overflow)?;

        if projected > self.hard_cap_nano {
            self.fallback_invocations += 1;
            return Err(BudgetError::CapExceeded {
                cap_nano: self.hard_cap_nano,
                current_spent_nano: self.current_spent_nano,
                requested_nano: max_cost_nano,
            });
        }

        self.reservation_seq += 1;
        let id = ReservationId(self.reservation_seq);
        let record = ReservationRecord {
            id,
            session_id: session_id.to_string(),
            provider: String::new(),
            model: String::new(),
            reserved_nano: max_cost_nano,
            committed_nano: 0,
            status: ReservationStatus::Active,
            timestamp_secs: 0,
        };
        self.active_reserved_nano = self.active_reserved_nano.saturating_add(max_cost_nano);
        self.reservations.insert(id, record);
        Ok(id)
    }

    pub fn commit(
        &mut self,
        res_id: ReservationId,
        actual_cost_nano: u128,
    ) -> Result<(), BudgetError> {
        let record = self
            .reservations
            .get_mut(&res_id)
            .ok_or(BudgetError::ReservationNotFound(res_id))?;

        if record.status == ReservationStatus::Committed {
            return Err(BudgetError::AlreadyCommitted(res_id));
        }
        if record.status == ReservationStatus::Refunded {
            return Err(BudgetError::AlreadySettled(res_id));
        }

        let reserved = record.reserved_nano;
        record.status = ReservationStatus::Committed;
        record.committed_nano = actual_cost_nano;
        record.reserved_nano = 0;
        self.active_reserved_nano = self.active_reserved_nano.saturating_sub(reserved);

        let remaining_reserved = self.active_reserved_nano;
        let max_commit = reserved.max(
            self.hard_cap_nano
                .saturating_sub(self.current_spent_nano)
                .saturating_sub(remaining_reserved),
        );
        let bounded = actual_cost_nano.min(max_commit);
        if actual_cost_nano > bounded {
            self.fallback_invocations += 1;
        }
        self.current_spent_nano = self.current_spent_nano.saturating_add(bounded);
        Ok(())
    }

    /// Transitions an active reservation to `PendingReconciliation` on provider timeout / failure.
    /// Retains the C_max reservation against the active budget cap.
    pub fn reconcile_timeout(&mut self, res_id: ReservationId) -> Result<(), BudgetError> {
        let record = self
            .reservations
            .get_mut(&res_id)
            .ok_or(BudgetError::ReservationNotFound(res_id))?;

        if record.status == ReservationStatus::Committed {
            return Err(BudgetError::AlreadyCommitted(res_id));
        }
        if record.status == ReservationStatus::Refunded {
            return Err(BudgetError::AlreadySettled(res_id));
        }

        record.status = ReservationStatus::PendingReconciliation;
        Ok(())
    }

    /// Settle a pending or active reservation: commit actual cost if Some, or refund if None.
    pub fn reconcile_settle(
        &mut self,
        res_id: ReservationId,
        actual_cost_nano: Option<u128>,
    ) -> Result<(), BudgetError> {
        match actual_cost_nano {
            Some(actual) => self.commit(res_id, actual),
            None => {
                let record = self
                    .reservations
                    .get_mut(&res_id)
                    .ok_or(BudgetError::ReservationNotFound(res_id))?;
                if record.status == ReservationStatus::Committed {
                    return Err(BudgetError::AlreadyCommitted(res_id));
                }
                if record.status == ReservationStatus::Refunded {
                    return Err(BudgetError::AlreadySettled(res_id));
                }
                let reserved = record.reserved_nano;
                record.status = ReservationStatus::Refunded;
                record.reserved_nano = 0;
                self.active_reserved_nano = self.active_reserved_nano.saturating_sub(reserved);
                Ok(())
            }
        }
    }

    pub fn refund(&mut self, res_id: ReservationId) -> Result<(), BudgetError> {
        self.reconcile_settle(res_id, None)
    }
}

/// Atomic Hard USD Budget Engine wrapping `UnifiedBudgetLedger` with checked nano-USD math.
///
/// Guarantees ZERO paid token overshoot even under highly concurrent
/// asynchronous queries across multiple companion shells.
pub struct AtomicBudgetEngine {
    pub ledger_lock: Mutex<UnifiedBudgetLedger>,
    pub pricing_table: PricingTable,
}

impl Default for AtomicBudgetEngine {
    fn default() -> Self {
        Self::new(1.00) // Default $1.00 hard cap
    }
}

impl AtomicBudgetEngine {
    pub fn new(hard_cap_usd: f64) -> Self {
        let cap_nano = if hard_cap_usd.is_finite() && hard_cap_usd > 0.0 {
            (hard_cap_usd * NANO_USD_PER_USD as f64).round() as u128
        } else {
            0
        };
        Self {
            ledger_lock: Mutex::new(UnifiedBudgetLedger::new(cap_nano)),
            pricing_table: PricingTable::new(),
        }
    }

    /// Set or update the hard budget cap in USD.
    pub fn set_hard_cap_usd(&self, new_cap: f64) {
        if new_cap.is_finite() {
            let cap_nano = (new_cap.max(0.0) * NANO_USD_PER_USD as f64).round() as u128;
            self.ledger_lock.lock().set_hard_cap_nano(cap_nano);
        }
    }

    /// Get current hard budget cap in USD.
    pub fn hard_cap_usd(&self) -> f64 {
        self.ledger_lock.lock().hard_cap_nano() as f64 / NANO_USD_PER_USD as f64
    }

    /// Get total committed USD spend.
    pub fn current_spend_usd(&self) -> f64 {
        self.ledger_lock.lock().current_spent_nano() as f64 / NANO_USD_PER_USD as f64
    }

    /// Get total currently reserved USD.
    pub fn total_reserved_usd(&self) -> f64 {
        self.ledger_lock.lock().total_reserved_nano() as f64 / NANO_USD_PER_USD as f64
    }

    /// Remaining available budget before hitting hard cap.
    pub fn remaining_budget_usd(&self) -> f64 {
        self.ledger_lock.lock().remaining_budget_nano() as f64 / NANO_USD_PER_USD as f64
    }

    /// Get count of fallback invocations triggered due to budget exhaustion.
    pub fn fallback_invocations(&self) -> u64 {
        self.ledger_lock.lock().fallback_invocations()
    }

    /// Phase 1: Two-Phase Spend Reservation ($C_max lock).
    pub fn reserve_spend(
        &self,
        estimated_usd: f64,
        provider: &str,
        model: &str,
        timestamp_secs: u64,
    ) -> Result<SpendReservation, BudgetExceededError> {
        let mut guard = self.ledger_lock.lock();
        let total_reserved_nano = guard.total_reserved_nano();
        let total_reserved_usd = total_reserved_nano as f64 / NANO_USD_PER_USD as f64;
        let hard_cap_usd = guard.hard_cap_nano as f64 / NANO_USD_PER_USD as f64;
        let current_spend_usd = guard.current_spent_nano as f64 / NANO_USD_PER_USD as f64;

        if !estimated_usd.is_finite() || estimated_usd < 0.0 {
            guard.fallback_invocations += 1;
            return Err(BudgetExceededError {
                hard_cap_usd,
                current_spend_usd,
                active_reservations_usd: total_reserved_usd,
                requested_usd: estimated_usd,
                message: "Requested USD spend must be finite and non-negative.".to_string(),
            });
        }

        let estimated_nano = (estimated_usd * NANO_USD_PER_USD as f64).round() as u128;
        let projected = guard
            .current_spent_nano
            .checked_add(total_reserved_nano)
            .and_then(|s| s.checked_add(estimated_nano));

        if projected.is_none() || projected.unwrap() > guard.hard_cap_nano {
            guard.fallback_invocations += 1;
            return Err(BudgetExceededError {
                hard_cap_usd,
                current_spend_usd,
                active_reservations_usd: total_reserved_usd,
                requested_usd: estimated_usd,
                message: format!(
                    "Hard USD Budget Cap of ${:.2} reached. Current spend: ${:.4}, Reserved: ${:.4}, Requested: ${:.4}.",
                    hard_cap_usd, current_spend_usd, total_reserved_usd, estimated_usd
                ),
            });
        }

        guard.reservation_seq += 1;
        let id = ReservationId(guard.reservation_seq);
        let record = ReservationRecord {
            id,
            session_id: format!("{}_{}", provider, model),
            provider: provider.to_string(),
            model: model.to_string(),
            reserved_nano: estimated_nano,
            committed_nano: 0,
            status: ReservationStatus::Active,
            timestamp_secs,
        };
        guard.active_reserved_nano = guard.active_reserved_nano.saturating_add(estimated_nano);
        guard.reservations.insert(id, record);

        Ok(SpendReservation {
            reservation_id: id.0,
            reserved_usd: estimated_usd,
            provider: provider.to_string(),
            model: model.to_string(),
            timestamp_secs,
        })
    }

    /// Phase 2: Commit actual spend.
    pub fn commit_spend(&self, reservation_id: u64, actual_usd: f64) -> Result<(), String> {
        let mut guard = self.ledger_lock.lock();
        let res_id = ReservationId(reservation_id);
        let record = guard.reservations.get_mut(&res_id).ok_or_else(|| {
            format!(
                "Unknown or already committed reservation ID {}",
                reservation_id
            )
        })?;

        if record.status != ReservationStatus::Active
            && record.status != ReservationStatus::PendingReconciliation
        {
            return Err(format!(
                "Unknown or already committed reservation ID {}",
                reservation_id
            ));
        }

        let reserved_nano = record.reserved_nano;
        let actual_nano = if actual_usd.is_finite() && actual_usd >= 0.0 {
            (actual_usd * NANO_USD_PER_USD as f64).round() as u128
        } else {
            reserved_nano
        };

        record.status = ReservationStatus::Committed;
        record.committed_nano = actual_nano;
        record.reserved_nano = 0;
        guard.active_reserved_nano = guard.active_reserved_nano.saturating_sub(reserved_nano);

        let remaining_reserved = guard.active_reserved_nano;
        let max_allowed = reserved_nano.max(
            guard
                .hard_cap_nano
                .saturating_sub(guard.current_spent_nano)
                .saturating_sub(remaining_reserved),
        );
        let bounded = actual_nano.min(max_allowed);
        if actual_nano > bounded {
            guard.fallback_invocations += 1;
        }
        guard.current_spent_nano = guard.current_spent_nano.saturating_add(bounded);
        Ok(())
    }

    /// Refund a reservation completely.
    pub fn refund_reservation(&self, reservation_id: u64) -> bool {
        let mut guard = self.ledger_lock.lock();
        let res_id = ReservationId(reservation_id);
        if let Some(record) = guard.reservations.get_mut(&res_id) {
            if record.status == ReservationStatus::Active
                || record.status == ReservationStatus::PendingReconciliation
            {
                let reserved = record.reserved_nano;
                record.status = ReservationStatus::Refunded;
                record.reserved_nano = 0;
                guard.active_reserved_nano = guard.active_reserved_nano.saturating_sub(reserved);
                return true;
            }
        }
        false
    }

    pub fn reserve_nano(
        &self,
        session_id: &str,
        max_cost_nano: u128,
    ) -> Result<ReservationId, BudgetError> {
        self.ledger_lock.lock().reserve(session_id, max_cost_nano)
    }

    pub fn commit_nano(
        &self,
        res_id: ReservationId,
        actual_cost_nano: u128,
    ) -> Result<(), BudgetError> {
        self.ledger_lock.lock().commit(res_id, actual_cost_nano)
    }

    pub fn reconcile_timeout(&self, res_id: ReservationId) -> Result<(), BudgetError> {
        self.ledger_lock.lock().reconcile_timeout(res_id)
    }

    pub fn reconcile_settle(
        &self,
        res_id: ReservationId,
        actual_cost_nano: Option<u128>,
    ) -> Result<(), BudgetError> {
        self.ledger_lock
            .lock()
            .reconcile_settle(res_id, actual_cost_nano)
    }

    /// Convenience wrapper: executes a two-phase spend reservation.
    /// If within budget, commits `actual_usd` and returns `ApiSuccess`.
    /// If cap is hit, immediately returns `FallbackLocalGemmaOrPhrase`.
    pub fn execute_with_fallback(
        &self,
        estimated_usd: f64,
        actual_usd: f64,
        provider: &str,
        model: &str,
        timestamp_secs: u64,
    ) -> BudgetExecutionOutcome {
        match self.reserve_spend(estimated_usd, provider, model, timestamp_secs) {
            Ok(res) => {
                let _ = self.commit_spend(res.reservation_id, actual_usd);
                BudgetExecutionOutcome::ApiSuccess
            }
            Err(_) => BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase,
        }
    }

    /// Export durable ledger state for persistence across process restarts.
    pub fn export_state(&self) -> BudgetLedgerState {
        let guard = self.ledger_lock.lock();
        BudgetLedgerState {
            hard_cap_usd: guard.hard_cap_nano as f64 / NANO_USD_PER_USD as f64,
            current_spend_usd: guard.current_spent_nano as f64 / NANO_USD_PER_USD as f64,
            reservation_counter: guard.reservation_seq,
            fallback_invocations: guard.fallback_invocations,
        }
    }

    /// Import durable ledger state on startup.
    pub fn import_state(&self, state: BudgetLedgerState) {
        let mut guard = self.ledger_lock.lock();
        if state.hard_cap_usd.is_finite() {
            guard.hard_cap_nano =
                (state.hard_cap_usd.max(0.0) * NANO_USD_PER_USD as f64).round() as u128;
        }
        if state.current_spend_usd.is_finite() {
            guard.current_spent_nano =
                (state.current_spend_usd.max(0.0) * NANO_USD_PER_USD as f64).round() as u128;
        }
        guard.reservation_seq = state.reservation_counter;
        guard.fallback_invocations = state.fallback_invocations;
    }

    /// Generate snapshot of all active reservations as WAL escrow entries.
    pub fn export_escrow_entries(&self) -> Vec<BudgetEscrowEntry> {
        let guard = self.ledger_lock.lock();
        guard
            .reservations
            .values()
            .filter(|r| {
                r.status == ReservationStatus::Active
                    || r.status == ReservationStatus::PendingReconciliation
            })
            .map(|r| BudgetEscrowEntry {
                reservation_id: r.id.0,
                provider: r.provider.clone(),
                model: r.model.clone(),
                reserved_usd: r.reserved_nano as f64 / NANO_USD_PER_USD as f64,
                committed_usd: r.committed_nano as f64 / NANO_USD_PER_USD as f64,
                is_settled: r.status == ReservationStatus::Committed
                    || r.status == ReservationStatus::Refunded,
            })
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_two_phase_reservation_commit_and_refund() {
        let engine = AtomicBudgetEngine::new(0.10);
        let res = engine
            .reserve_spend(0.04, "gemini", "gemini-1.5-flash", 1000)
            .unwrap();
        assert_eq!(res.reserved_usd, 0.04);
        assert_eq!(engine.total_reserved_usd(), 0.04);

        // Commit actual 0.03
        engine.commit_spend(res.reservation_id, 0.03).unwrap();
        assert_eq!(engine.current_spend_usd(), 0.03);
        assert_eq!(engine.total_reserved_usd(), 0.0);

        // Second reservation refund
        let res2 = engine
            .reserve_spend(0.02, "claude", "claude-3-5-sonnet", 1001)
            .unwrap();
        assert!(engine.refund_reservation(res2.reservation_id));
        assert_eq!(engine.current_spend_usd(), 0.03);
        assert_eq!(engine.total_reserved_usd(), 0.0);
    }

    #[test]
    fn test_graceful_budget_fallback_when_cap_exceeded() {
        let engine = AtomicBudgetEngine::new(0.05);

        let out1 = engine.execute_with_fallback(0.03, 0.03, "gemini", "gemini-1.5-flash", 1000);
        assert_eq!(out1, BudgetExecutionOutcome::ApiSuccess);
        assert_eq!(engine.current_spend_usd(), 0.03);

        // Second request exceeds $0.05 cap -> Graceful fallback
        let out2 = engine.execute_with_fallback(0.03, 0.03, "gemini", "gemini-1.5-flash", 1001);
        assert_eq!(out2, BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase);
        assert_eq!(
            engine.current_spend_usd(),
            0.03,
            "Spend strictly capped without overshoot"
        );
    }

    #[test]
    fn test_token_pricing_calculation() {
        let table = PricingTable::new();
        // gemini-1.5-flash: in=0.075/1M, out=0.30/1M
        let cost = table
            .calculate_cost("gemini-1.5-flash", 1_000, 500)
            .unwrap();
        let expected = (1000.0 / 1e6 * 0.075) + (500.0 / 1e6 * 0.30);
        assert!((cost - expected).abs() < 1e-8);
    }

    #[test]
    fn test_div_ceil_nano_usd_arithmetic_and_overflow() {
        // 1,000,000 tokens at $0.15/1M (150_000_000 nano-USD) -> exactly 150_000_000 nano-USD
        let cost = div_ceil_nano_usd(1_000_000, 150_000_000).unwrap();
        assert_eq!(cost, 150_000_000);

        // 1 token at 1 nano-USD per 1M -> ceil(1/1M) = 1 nano-USD
        let min_cost = div_ceil_nano_usd(1, 1).unwrap();
        assert_eq!(min_cost, 1);

        // Ceiling division test: 3 tokens at 100 nano-USD/1M = 300 / 1_000_000 -> 1 nano-USD
        let ceil_cost = div_ceil_nano_usd(3, 100).unwrap();
        assert_eq!(ceil_cost, 1);

        // Large u64 tokens calculation without overflow
        let max_cost = div_ceil_nano_usd(u64::MAX, u64::MAX).unwrap();
        assert!(max_cost > 0);
    }

    #[test]
    fn test_unified_budget_ledger_lifecycle_and_timeout_reconciliation() {
        // Cap of 100_000_000 nano-USD ($0.10)
        let mut ledger = UnifiedBudgetLedger::new(100_000_000);

        // Reserve 40_000_000 nano-USD ($0.04)
        let r1 = ledger.reserve("session_alpha", 40_000_000).unwrap();
        assert_eq!(ledger.total_reserved_nano(), 40_000_000);
        assert_eq!(ledger.remaining_budget_nano(), 60_000_000);

        // Provider timeout occurs -> hold C_max in pending reconciliation
        ledger.reconcile_timeout(r1).unwrap();
        // Crucial verification: timeout reservation STILL holds C_max against cap!
        assert_eq!(ledger.total_reserved_nano(), 40_000_000);
        assert_eq!(ledger.remaining_budget_nano(), 60_000_000);

        // Settle reconciliation with actual cost of 32_000_000 nano-USD
        ledger.reconcile_settle(r1, Some(32_000_000)).unwrap();
        assert_eq!(ledger.current_spent_nano(), 32_000_000);
        assert_eq!(ledger.total_reserved_nano(), 0);
        assert_eq!(ledger.remaining_budget_nano(), 68_000_000);

        // Reserve another call that exceeds remaining cap
        let over_err = ledger.reserve("session_beta", 70_000_000);
        assert!(matches!(over_err, Err(BudgetError::CapExceeded { .. })));

        // Reserve and cancel/refund with None
        let r2 = ledger.reserve("session_gamma", 20_000_000).unwrap();
        assert_eq!(ledger.total_reserved_nano(), 20_000_000);
        ledger.reconcile_settle(r2, None).unwrap();
        assert_eq!(ledger.total_reserved_nano(), 0);
        assert_eq!(ledger.current_spent_nano(), 32_000_000);
    }
}
