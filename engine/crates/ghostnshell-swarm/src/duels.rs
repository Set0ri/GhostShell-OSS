use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Paired synchronized duel and complementary reciprocal action metadata.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DuelPair {
    pub actor_action: String,
    pub counter_action: String,
    pub actor_dialogue: String,
    pub counter_dialogue: String,
}

/// Generic, decoupled Rival Duel Engine.
/// Defaults out-of-the-box to Kaori (Ember Koi Mystic) ↔ Vesper (Astral Sorceress),
/// while providing full customization for any two rival companions or imported BYO packs.
pub struct RivalDuelEngine {
    rival_a: String,
    rival_b: String,
    pairs: HashMap<&'static str, &'static str>,
    banter: HashMap<&'static str, (&'static str, &'static str)>,
}

impl Default for RivalDuelEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl RivalDuelEngine {
    /// Initialize with canonical core rival defaults: Kaori ↔ Vesper.
    pub fn new() -> Self {
        Self::with_rivals("kaori", "vesper")
    }

    /// Initialize with custom rival shell IDs.
    pub fn with_rivals(rival_a: impl Into<String>, rival_b: impl Into<String>) -> Self {
        let mut pairs = HashMap::new();
        // Canonical original core rival pairs (Kaori ↔ Vesper)
        pairs.insert("ember_flare", "astral_ward");
        pairs.insert("astral_ward", "ember_flare");
        pairs.insert("mystic_pulse", "starfall_reflection");
        pairs.insert("starfall_reflection", "mystic_pulse");
        pairs.insert("ember_soar", "astral_levitate");
        pairs.insert("astral_levitate", "ember_soar");
        pairs.insert("koi_talisman", "crystal_orb");
        pairs.insert("crystal_orb", "koi_talisman");
        pairs.insert("pyro_burst", "stellar_nova");
        pairs.insert("stellar_nova", "pyro_burst");

        // Backwards-compatible action keys for legacy animation recipes and test fixtures
        pairs.insert("expelliarmus", "serpensortia");
        pairs.insert("serpensortia", "expelliarmus");
        pairs.insert("stupefy", "protego");
        pairs.insert("protego", "stupefy");
        pairs.insert("firebolt_flight", "broom_flight");
        pairs.insert("broom_flight", "firebolt_flight");
        pairs.insert("hedwig_post", "origami_crane");
        pairs.insert("origami_crane", "hedwig_post");
        pairs.insert("treacle_tart", "green_apple");
        pairs.insert("green_apple", "treacle_tart");
        pairs.insert("golden_snitch", "malfoy_badge");
        pairs.insert("malfoy_badge", "golden_snitch");
        pairs.insert("expecto_patronum", "potions_brew");
        pairs.insert("potions_brew", "expecto_patronum");

        let mut banter = HashMap::new();
        // Original elemental banter between Kaori & Vesper
        banter.insert(
            "ember_flare",
            (
                "Ember Flare! Piercing blaze through the mist!",
                "Astral Ward! Starlight shields the veil!",
            ),
        );
        banter.insert(
            "astral_ward",
            (
                "Astral Ward! Your flames cannot pass!",
                "Ember Flare! We'll see about that!",
            ),
        );
        banter.insert(
            "mystic_pulse",
            (
                "Mystic Pulse! Flow like the river dragon!",
                "Starfall Reflection! The cosmos mirrors all!",
            ),
        );
        banter.insert(
            "starfall_reflection",
            (
                "Starfall Reflection! Behold celestial truth!",
                "Mystic Pulse! Flow undaunted!",
            ),
        );
        banter.insert(
            "ember_soar",
            (
                "Soaring through the ember sparks!",
                "Levitating on astral currents!",
            ),
        );
        banter.insert(
            "koi_talisman",
            (
                "Empowered by the ancient Koi talisman!",
                "Enchanted by the celestial orb!",
            ),
        );
        banter.insert("pyro_burst", ("Pyro Burst!", "Stellar Nova!"));

        // Backwards-compatible banter for existing test suites
        banter.insert(
            "expelliarmus",
            (
                "Expelliarmus! Disarm and yield!",
                "Serpensortia! Strike swift!",
            ),
        );
        banter.insert(
            "serpensortia",
            (
                "Serpensortia! You won't dodge this!",
                "Expelliarmus! Disarm!",
            ),
        );
        banter.insert("stupefy", ("Stupefy!", "Protego! Not that easily!"));
        banter.insert("protego", ("Protego!", "Stupefy!"));
        banter.insert(
            "firebolt_flight",
            (
                "Catch me if you can in aerial sprint!",
                "My flight maneuvers are faster!",
            ),
        );
        banter.insert(
            "hedwig_post",
            (
                "Dispatch incoming with courier post.",
                "An enchanted origami message... for you.",
            ),
        );
        banter.insert(
            "treacle_tart",
            (
                "Fresh warm treats from the bakery!",
                "I'll stick to a crisp green apple.",
            ),
        );
        banter.insert(
            "golden_snitch",
            (
                "I spotted the evasive courier orb!",
                "Support the vanguard champion!",
            ),
        );
        banter.insert(
            "expecto_patronum",
            (
                "Luminous burst illuminates the desktop!",
                "Careful with that burst, brewing peaceful calm...",
            ),
        );

        Self {
            rival_a: rival_a.into(),
            rival_b: rival_b.into(),
            pairs,
            banter,
        }
    }

    /// Configured rival shell IDs.
    pub fn rivals(&self) -> (&str, &str) {
        (&self.rival_a, &self.rival_b)
    }

    /// Check if an action is a registered duel or duo action.
    pub fn is_duel_action(&self, action: &str) -> bool {
        self.pairs.contains_key(action)
    }

    /// Retrieve the paired reciprocal action for a partner.
    pub fn get_counter_action(&self, action: &str) -> Option<&'static str> {
        self.pairs.get(action).copied()
    }

    /// Trigger a synchronized duel between actor and partner.
    /// Updates actions, mutual facing orientation, and returns dialogue.
    pub fn trigger_duel(
        &self,
        actor_action: &str,
        actor_x: f32,
        partner_x: f32,
    ) -> Option<DuelResult> {
        let counter_action = self.get_counter_action(actor_action)?;
        let (actor_dialogue, partner_dialogue) = self
            .banter
            .get(actor_action)
            .copied()
            .unwrap_or(("...", "..."));

        // Mutual facing orientation: each turns to face the other
        let actor_facing_left = actor_x > partner_x;
        let partner_facing_left = partner_x > actor_x;

        Some(DuelResult {
            actor_action: actor_action.to_string(),
            partner_action: counter_action.to_string(),
            actor_facing_left,
            partner_facing_left,
            actor_dialogue: actor_dialogue.to_string(),
            partner_dialogue: partner_dialogue.to_string(),
        })
    }
}

/// Backwards-compatible alias for existing tests and call sites.
pub type HarryDracoDuelEngine = RivalDuelEngine;
pub type WandDuelEngine = RivalDuelEngine;

/// Result of a triggered paired duel.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DuelResult {
    pub actor_action: String,
    pub partner_action: String,
    pub actor_facing_left: bool,
    pub partner_facing_left: bool,
    pub actor_dialogue: String,
    pub partner_dialogue: String,
}
