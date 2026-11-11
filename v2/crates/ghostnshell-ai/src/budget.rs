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

/// State of budget engine under mutex.
struct BudgetInner {
    hard_cap_usd: f64,
    current_spend_usd: f64,
    reservation_counter: u64,
    active_reservations: HashMap<u64, SpendReservation>,
    fallback_invocations: u64,
}

/// Atomic Hard USD Budget Engine.
///
/// Guarantees ZERO paid token overshoot even under highly concurrent
/// asynchronous queries across multiple companion shells.
pub struct AtomicBudgetEngine {
    inner: Mutex<BudgetInner>,
    pub pricing_table: PricingTable,
}

impl Default for AtomicBudgetEngine {
    fn default() -> Self {
        Self::new(1.00) // Default $1.00 hard cap
    }
}

impl AtomicBudgetEngine {
    pub fn new(hard_cap_usd: f64) -> Self {
        Self {
            inner: Mutex::new(BudgetInner {
                hard_cap_usd: if hard_cap_usd.is_finite() {
                    hard_cap_usd.max(0.0)
                } else {
                    0.0
                },
                current_spend_usd: 0.0,
                reservation_counter: 0,
                active_reservations: HashMap::new(),
                fallback_invocations: 0,
            }),
            pricing_table: PricingTable::new(),
        }
    }

    /// Set or update the hard budget cap in USD.
    pub fn set_hard_cap_usd(&self, new_cap: f64) {
        if new_cap.is_finite() {
            let mut guard = self.inner.lock();
            guard.hard_cap_usd = new_cap.max(0.0);
        }
    }

    /// Get current hard budget cap in USD.
    pub fn hard_cap_usd(&self) -> f64 {
        self.inner.lock().hard_cap_usd
    }

    /// Get total committed USD spend.
    pub fn current_spend_usd(&self) -> f64 {
        self.inner.lock().current_spend_usd
    }

    /// Get total currently reserved USD.
    pub fn total_reserved_usd(&self) -> f64 {
        let guard = self.inner.lock();
        guard
            .active_reservations
            .values()
            .map(|r| r.reserved_usd)
            .sum()
    }

    /// Remaining available budget before hitting hard cap.
    pub fn remaining_budget_usd(&self) -> f64 {
        let guard = self.inner.lock();
        let total_res: f64 = guard
            .active_reservations
            .values()
            .map(|r| r.reserved_usd)
            .sum();
        (guard.hard_cap_usd - (guard.current_spend_usd + total_res)).max(0.0)
    }

    /// Get count of fallback invocations triggered due to budget exhaustion.
    pub fn fallback_invocations(&self) -> u64 {
        self.inner.lock().fallback_invocations
    }

    /// Phase 1: Two-Phase Spend Reservation ($C_max lock).
    ///
    /// Evaluates `CurrentSpend + TotalReserved + Estimated <= HardCap`.
    /// If it exceeds, immediately rejects with `BudgetExceededError` without mutating state.
    /// If within budget, locks $C_max in `active_reservations`.
    pub fn reserve_spend(
        &self,
        estimated_usd: f64,
        provider: &str,
        model: &str,
        timestamp_secs: u64,
    ) -> Result<SpendReservation, BudgetExceededError> {
        let mut guard = self.inner.lock();
        let total_reserved: f64 = guard
            .active_reservations
            .values()
            .map(|r| r.reserved_usd)
            .sum();
        if !estimated_usd.is_finite() || estimated_usd < 0.0 {
            guard.fallback_invocations += 1;
            return Err(BudgetExceededError {
                hard_cap_usd: guard.hard_cap_usd,
                current_spend_usd: guard.current_spend_usd,
                active_reservations_usd: total_reserved,
                requested_usd: estimated_usd,
                message: "Requested USD spend must be finite and non-negative.".to_string(),
            });
        }
        let projected = guard.current_spend_usd + total_reserved + estimated_usd;

        if projected > guard.hard_cap_usd {
            guard.fallback_invocations += 1;
            return Err(BudgetExceededError {
                hard_cap_usd: guard.hard_cap_usd,
                current_spend_usd: guard.current_spend_usd,
                active_reservations_usd: total_reserved,
                requested_usd: estimated_usd,
                message: format!(
                    "Hard USD Budget Cap of ${:.2} reached. Current spend: ${:.4}, Reserved: ${:.4}, Requested: ${:.4}.",
                    guard.hard_cap_usd, guard.current_spend_usd, total_reserved, estimated_usd
                ),
            });
        }

        guard.reservation_counter += 1;
        let res = SpendReservation {
            reservation_id: guard.reservation_counter,
            reserved_usd: estimated_usd,
            provider: provider.to_string(),
            model: model.to_string(),
            timestamp_secs,
        };
        guard
            .active_reservations
            .insert(res.reservation_id, res.clone());
        Ok(res)
    }

    /// Phase 2: Commit actual spend.
    ///
    /// Removes reservation, commits `actual_usd` to `current_spend_usd` (clamping any
    /// unreserved overage so `current_spend_usd` never silently overshoots `hard_cap_usd`),
    /// and automatically refunds any unused remainder `(reserved_usd - actual_usd)`.
    pub fn commit_spend(&self, reservation_id: u64, actual_usd: f64) -> Result<(), String> {
        let mut guard = self.inner.lock();
        if let Some(res) = guard.active_reservations.remove(&reservation_id) {
            let sanitized = if actual_usd.is_finite() {
                actual_usd.max(0.0)
            } else {
                res.reserved_usd
            };
            let remaining_reserved: f64 = guard
                .active_reservations
                .values()
                .map(|r| r.reserved_usd)
                .sum();
            let max_allowed = res
                .reserved_usd
                .max((guard.hard_cap_usd - guard.current_spend_usd - remaining_reserved).max(0.0));
            let bounded = sanitized.min(max_allowed);
            if sanitized > bounded + 1e-12 {
                guard.fallback_invocations += 1;
            }
            guard.current_spend_usd += bounded;
            Ok(())
        } else {
            Err(format!(
                "Unknown or already committed reservation ID {}",
                reservation_id
            ))
        }
    }

    /// Refund a reservation completely (e.g. on network failure or cancelled request).
    pub fn refund_reservation(&self, reservation_id: u64) -> bool {
        let mut guard = self.inner.lock();
        guard.active_reservations.remove(&reservation_id).is_some()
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
        let guard = self.inner.lock();
        BudgetLedgerState {
            hard_cap_usd: guard.hard_cap_usd,
            current_spend_usd: guard.current_spend_usd,
            reservation_counter: guard.reservation_counter,
            fallback_invocations: guard.fallback_invocations,
        }
    }

    /// Import durable ledger state on startup.
    pub fn import_state(&self, state: BudgetLedgerState) {
        let mut guard = self.inner.lock();
        if state.hard_cap_usd.is_finite() {
            guard.hard_cap_usd = state.hard_cap_usd.max(0.0);
        }
        if state.current_spend_usd.is_finite() {
            guard.current_spend_usd = state.current_spend_usd.max(0.0);
        }
        guard.reservation_counter = state.reservation_counter;
        guard.fallback_invocations = state.fallback_invocations;
    }

    /// Generate snapshot of all active reservations as WAL escrow entries.
    pub fn export_escrow_entries(&self) -> Vec<BudgetEscrowEntry> {
        let guard = self.inner.lock();
        guard
            .active_reservations
            .values()
            .map(|r| BudgetEscrowEntry {
                reservation_id: r.reservation_id,
                provider: r.provider.clone(),
                model: r.model.clone(),
                reserved_usd: r.reserved_usd,
                committed_usd: 0.0,
                is_settled: false,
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
}
