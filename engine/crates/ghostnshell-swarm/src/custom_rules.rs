use crate::foveated::SwarmFoveatedTier;
use crate::macro_engine::SafeLinearRegex;
use crate::subsets::CharacterSubsetEngine;
use serde::{Deserialize, Serialize};

fn ids_match_family_or_exact(rule_id: &str, candidate_id: &str) -> bool {
    if rule_id.eq_ignore_ascii_case(candidate_id) {
        return true;
    }
    let rule_norm = rule_id.trim().to_ascii_lowercase();
    if CharacterSubsetEngine::canonical_character_id(&rule_norm) == rule_norm {
        return CharacterSubsetEngine::canonical_character_id(candidate_id) == rule_norm;
    }
    false
}

/// Target scope for a custom behavior rule.
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum RuleTarget {
    /// Applies to a single specific companion by ID.
    Single(String),
    /// Applies to a designated subset/squad of companion IDs.
    Subset(Vec<String>),
    /// Applies to any companion whose ID matches the ReDoS-safe linear regex pattern.
    Pattern(String),
    /// Applies to all companions in the swarm.
    All,
}

impl RuleTarget {
    pub fn matches(&self, companion_id: &str) -> bool {
        match self {
            Self::Single(id) => ids_match_family_or_exact(id, companion_id),
            Self::Subset(list) => list
                .iter()
                .any(|id| ids_match_family_or_exact(id, companion_id)),
            Self::Pattern(pat) => {
                SafeLinearRegex::matches_cached(pat, true, companion_id)
                    || SafeLinearRegex::matches_cached(
                        pat,
                        true,
                        &CharacterSubsetEngine::canonical_character_id(companion_id),
                    )
            }
            Self::All => true,
        }
    }
}

/// Trigger conditions for custom behaviors.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum BehaviorTrigger {
    /// Neighbor detected within a specific foveated distance tier.
    DistanceTier(SwarmFoveatedTier),
    /// Specific partner within maximum distance in pixels.
    CompanionNear {
        target_id: String,
        max_distance: f32,
    },
    /// Any nearby partner whose ID matches `pattern` within `max_distance` pixels.
    CompanionPatternNear { pattern: String, max_distance: f32 },
    /// Incoming user or companion message matches `pattern` via [`SafeLinearRegex`].
    MessageMatches { pattern: String },
    /// Item spawned in the world of given type.
    ItemSpawned { item_type: String },
    /// Companion's current state equals name.
    StateEquals { state_name: String },
    /// Probabilistic trigger (0.0 .. 1.0).
    RandomChance { probability: f32 },
}

/// Action outcomes emitted by custom behavior rules.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub enum BehaviorAction {
    PlayAction(String),
    SetLocomotion(u8),
    Speak { text: String },
    MoveTo { x: f32, y: f32 },
    TriggerHook { hook_type: u8, intensity: f32 },
}

/// Complete Custom Behavior Rule definition.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CustomBehaviorRule {
    pub id: String,
    pub name: String,
    pub enabled: bool,
    pub target: RuleTarget,
    pub triggers: Vec<BehaviorTrigger>,
    pub actions: Vec<BehaviorAction>,
}

impl CustomBehaviorRule {
    /// Check whether this rule is enabled, targets `companion_id`, and satisfies all triggers.
    pub fn matches_context(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
        unit_roll: f32,
    ) -> bool {
        self.matches_context_with_message(
            companion_id,
            current_state,
            nearest_tier,
            nearby_companions,
            active_item_types,
            None,
            unit_roll,
        )
    }

    /// Check rule triggers including optional chat/interaction `message` context.
    #[allow(clippy::too_many_arguments)]
    pub fn matches_context_with_message(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
        message: Option<&str>,
        unit_roll: f32,
    ) -> bool {
        if !self.enabled || !self.target.matches(companion_id) {
            return false;
        }

        self.triggers.iter().all(|trigger| match trigger {
            BehaviorTrigger::DistanceTier(tier) => nearest_tier == Some(*tier),
            BehaviorTrigger::CompanionNear {
                target_id,
                max_distance,
            } => nearby_companions.iter().any(|(id, dist)| {
                ids_match_family_or_exact(target_id, id) && *dist <= *max_distance
            }),
            BehaviorTrigger::CompanionPatternNear {
                pattern,
                max_distance,
            } => nearby_companions.iter().any(|(id, dist)| {
                *dist <= *max_distance
                    && (SafeLinearRegex::matches_cached(pattern, true, id)
                        || SafeLinearRegex::matches_cached(
                            pattern,
                            true,
                            &CharacterSubsetEngine::canonical_character_id(id),
                        ))
            }),
            BehaviorTrigger::MessageMatches { pattern } => {
                message.is_some_and(|msg| SafeLinearRegex::matches_cached(pattern, false, msg))
            }
            BehaviorTrigger::ItemSpawned { item_type } => active_item_types
                .iter()
                .any(|t| t.eq_ignore_ascii_case(item_type)),
            BehaviorTrigger::StateEquals { state_name } => {
                state_name.eq_ignore_ascii_case(current_state)
            }
            BehaviorTrigger::RandomChance { probability } => {
                *probability >= 1.0 || (*probability > 0.0 && unit_roll < *probability)
            }
        })
    }
}

/// Custom Behavior Creator and Evaluation Engine.
#[derive(Debug, Default, Clone, Serialize, Deserialize)]
pub struct CustomBehaviorEngine {
    pub rules: Vec<CustomBehaviorRule>,
}

impl CustomBehaviorEngine {
    pub fn new() -> Self {
        Self { rules: Vec::new() }
    }

    pub fn add_rule(&mut self, rule: CustomBehaviorRule) {
        self.rules.push(rule);
    }

    pub fn remove_rule(&mut self, rule_id: &str) -> bool {
        if let Some(pos) = self.rules.iter().position(|r| r.id == rule_id) {
            self.rules.remove(pos);
            true
        } else {
            false
        }
    }

    /// Evaluate rules for a companion given their sensory context (deterministic unit-test mode).
    pub fn evaluate(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
    ) -> Vec<BehaviorAction> {
        self.evaluate_with_roll(
            companion_id,
            current_state,
            nearest_tier,
            nearby_companions,
            active_item_types,
            0.999_999,
        )
    }

    /// Evaluate rules including optional chat/interaction `message` (deterministic roll).
    pub fn evaluate_with_message(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
        message: Option<&str>,
    ) -> Vec<BehaviorAction> {
        self.evaluate_with_message_and_roll(
            companion_id,
            current_state,
            nearest_tier,
            nearby_companions,
            active_item_types,
            message,
            0.999_999,
        )
    }

    /// Evaluate rules with an explicit `[0.0, 1.0)` roll for `RandomChance` triggers.
    pub fn evaluate_with_roll(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
        unit_roll: f32,
    ) -> Vec<BehaviorAction> {
        self.evaluate_with_message_and_roll(
            companion_id,
            current_state,
            nearest_tier,
            nearby_companions,
            active_item_types,
            None,
            unit_roll,
        )
    }

    /// Evaluate rules with both optional `message` and explicit `[0.0, 1.0)` `unit_roll`.
    #[allow(clippy::too_many_arguments)]
    pub fn evaluate_with_message_and_roll(
        &self,
        companion_id: &str,
        current_state: &str,
        nearest_tier: Option<SwarmFoveatedTier>,
        nearby_companions: &[(String, f32)],
        active_item_types: &[String],
        message: Option<&str>,
        unit_roll: f32,
    ) -> Vec<BehaviorAction> {
        let mut executed_actions = Vec::new();

        for rule in &self.rules {
            if rule.matches_context_with_message(
                companion_id,
                current_state,
                nearest_tier,
                nearby_companions,
                active_item_types,
                message,
                unit_roll,
            ) {
                executed_actions.extend(rule.actions.clone());
            }
        }

        executed_actions
    }
}
