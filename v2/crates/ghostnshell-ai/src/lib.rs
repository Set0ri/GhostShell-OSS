pub mod budget;
pub mod companion;
pub mod dialogue;
pub mod key_storage;
pub mod local_gemma;
pub mod model_hub;
pub mod sha256;

pub use budget::{
    div_ceil_nano_usd, AtomicBudgetEngine, BudgetError, BudgetExceededError,
    BudgetExecutionOutcome, BudgetLedgerState, ModelPricingRate, PricingTable, ReservationId,
    ReservationRecord, ReservationStatus, SpendReservation, UnifiedBudgetLedger, NANO_USD_PER_USD,
    TOKENS_PER_MILLION,
};
pub use key_storage::{AiProvider, KeyStorage};
pub use local_gemma::{
    LocalGemmaManager, LocalGemmaStatus, LocalRuntimeTarget, OnboardingGemmaState,
    StreamingDownloader, DEFAULT_GEMMA_FILENAME, DEFAULT_GEMMA_GGUF_URL, GEMMA_REQUIRED_BYTES,
};
pub use model_hub::{DynamicAiModelHub, ModelFilter, ModelInfo, MODEL_CACHE_TTL_SECS};
pub use sha256::{sha256_digest, sha256_hex, Sha256Hasher};

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_ghostnshell_ai_reexports() {
        let keys = KeyStorage::new();
        keys.set_key(AiProvider::Gemini, "test");
        assert!(keys.has_key(AiProvider::Gemini));

        let hub = DynamicAiModelHub::new();
        let models = hub
            .fetch_models_for_provider(AiProvider::Gemini, &keys, 1000)
            .unwrap();
        assert!(!models.is_empty());

        let gemma = LocalGemmaManager::default();
        assert!(!gemma.is_download_checked());

        let budget = AtomicBudgetEngine::new(0.50);
        assert_eq!(budget.hard_cap_usd(), 0.50);
    }
}
