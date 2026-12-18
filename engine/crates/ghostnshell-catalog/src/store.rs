use crate::model::{ActionMetadata, ShellManifest};
use ghostnshell_anim::AnimationFormat;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Shell recipe defining an installable extension package for a companion.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ShellRecipe {
    pub recipe_id: String,
    pub name: String,
    pub target_shell_id: String,
    pub version: String,
    pub actions_included: Vec<ActionMetadata>,
    pub dependencies: Vec<String>,
}

/// Behavior pack defining custom physical and speech movement/interaction cadences.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct BehaviorPack {
    pub pack_id: String,
    pub name: String,
    pub description: String,
    pub physical_profile: String, // "Default", "Idle", "Zen", "Chill", "Balanced", "Active", "Emotional", "Random"
    pub speech_cadence: String, // "Default", "None", "Idle", "Chill", "Zen", "Active", "Emotional"
    pub custom_actions: Vec<String>,
}

/// Rich character card / bible containing personality lore, prompt, quotes, and dialogue triggers.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CharacterCard {
    pub card_id: String,
    pub character_id: String,
    pub name: String,
    pub personality_prompt: String,
    pub canonical_quote: String,
    pub bio: String,
    pub likes: Vec<String>,
    pub dislikes: Vec<String>,
    pub dialogue_triggers: HashMap<String, String>,
}

/// Generic animated action sprite recipe applicable to existing or new shells.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct GenericActionRecipe {
    pub action_id: String,
    pub name: String,
    pub description: String,
    pub format_type: String,
    pub frame_count: u32,
    pub duration_ms: u32,
    pub ground_anchor_y: i32,
}

impl GenericActionRecipe {
    pub fn to_action_metadata(&self) -> ActionMetadata {
        let hooks = ghostnshell_anim::ActionVisualHookRegistry::with_builtins();
        ActionMetadata {
            action_id: self.action_id.clone(),
            name: self.name.clone(),
            format_type: self.format_type.clone(),
            frame_count: self.frame_count,
            duration_ms: self.duration_ms,
            ground_anchor_y: self.ground_anchor_y,
            visual_hook: hooks.resolve(&self.action_id).cloned(),
        }
    }
}

/// Request payload to compose/mint a brand-new spawnable Shell from store building blocks (`[P1-12]`).
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ComposeShellRequest {
    pub shell_id: Option<String>,
    pub name: String,
    pub base_shell_id: Option<String>,
    #[serde(default)]
    pub recipe_ids: Vec<String>,
    #[serde(default)]
    pub generic_action_ids: Vec<String>,
    pub behavior_pack_id: Option<String>,
    pub character_card_id: Option<String>,
    pub bio: Option<String>,
    pub quote: Option<String>,
    pub personality_prompt: Option<String>,
    pub accent_color: Option<String>,
    pub bg_color: Option<String>,
}

/// Composable local store managing Recipes, Behavior Packs, Character Cards, and Generic Action Recipes.
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ComposableStore {
    pub recipes: HashMap<String, ShellRecipe>,
    pub behavior_packs: HashMap<String, BehaviorPack>,
    pub character_cards: HashMap<String, CharacterCard>,
    pub generic_actions: HashMap<String, GenericActionRecipe>,
}

impl ComposableStore {
    pub fn new() -> Self {
        let mut store = Self {
            recipes: HashMap::new(),
            behavior_packs: HashMap::new(),
            character_cards: HashMap::new(),
            generic_actions: HashMap::new(),
        };
        store.populate_builtins();
        store
    }

    /// Compose and mint a brand-new `ShellManifest` from base actions + selected Store recipes,
    /// generic actions (e.g. `eat_popcorn`), behavior pack, and character bible/card (`[P1-12]`).
    pub fn compose_new_shell(
        &self,
        req: &ComposeShellRequest,
        base_shell: Option<&ShellManifest>,
    ) -> Result<(ShellManifest, Option<BehaviorPack>), String> {
        let clean_name = req.name.trim();
        if clean_name.is_empty() {
            return Err("Shell name is required".to_string());
        }
        let raw_id = req
            .shell_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
            .unwrap_or(clean_name);
        let slug: String = raw_id
            .to_ascii_lowercase()
            .chars()
            .map(|ch| if ch.is_ascii_alphanumeric() { ch } else { '_' })
            .collect::<String>()
            .split('_')
            .filter(|part| !part.is_empty())
            .collect::<Vec<_>>()
            .join("_");
        if slug.is_empty() {
            return Err("Shell ID must contain alphanumeric characters".to_string());
        }

        let theme = crate::model::ThemeToken::new(
            format!("{} Glass", clean_name),
            req.bg_color
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("#161a28"),
            req.accent_color
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .unwrap_or("#7dd3fc"),
            "#f8fafc",
        );

        let mut shell = ShellManifest::new(
            slug,
            clean_name,
            "2026-10-28",
            1,
            theme,
            req.bio
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| base_shell.map(|b| b.bio.as_str()))
                .unwrap_or("Custom shell composed in the Composable Store."),
            req.quote
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| base_shell.map(|b| b.quote.as_str()))
                .unwrap_or("Composed and ready for launch!"),
            req.personality_prompt
                .as_deref()
                .filter(|s| !s.trim().is_empty())
                .or_else(|| base_shell.map(|b| b.personality_prompt.as_str()))
                .unwrap_or(&format!(
                    "You are {}, a custom GhostNShell 2.0 companion.",
                    clean_name
                )),
        );
        shell.category = "Composed".to_string();
        if let Some(base) = base_shell {
            shell.default_archetype = base.default_archetype.clone();
            shell.actions = base.actions.clone();
            shell.likes = base.likes.clone();
            shell.dislikes = base.dislikes.clone();
            shell.dialogue_triggers = base.dialogue_triggers.clone();
        }
        if shell.actions.is_empty() {
            shell.actions.insert(
                "idle".to_string(),
                ActionMetadata::new("idle", "Idle", AnimationFormat::Strip1xN, 8, 800),
            );
            shell.actions.insert(
                "walk".to_string(),
                ActionMetadata::new("walk", "Walk", AnimationFormat::Strip1xN, 8, 650),
            );
            shell.actions.insert(
                "sit".to_string(),
                ActionMetadata::new("sit", "Sit", AnimationFormat::Strip1xN, 4, 900),
            );
            shell.actions.insert(
                "jump".to_string(),
                ActionMetadata::new("jump", "Jump", AnimationFormat::Strip1xN, 6, 550),
            );
            shell.actions.insert(
                "grabbed".to_string(),
                ActionMetadata::new("grabbed", "Grabbed", AnimationFormat::Strip1xN, 4, 500),
            );
        }

        // Apply optional Character Bible / Card first, then allow explicit bio/quote/prompt overrides to win
        if let Some(card_id) = req
            .character_card_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            self.apply_character_card_to_shell(&mut shell, card_id)?;
            if let Some(custom_bio) = req.bio.as_deref().map(str::trim).filter(|s| !s.is_empty()) {
                shell.bio = custom_bio.to_string();
            }
            if let Some(custom_quote) = req
                .quote
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                shell.quote = custom_quote.to_string();
            }
            if let Some(custom_prompt) = req
                .personality_prompt
                .as_deref()
                .map(str::trim)
                .filter(|s| !s.is_empty())
            {
                shell.personality_prompt = custom_prompt.to_string();
            }
        }

        for recipe_id in &req.recipe_ids {
            let trimmed = recipe_id.trim();
            if trimmed.is_empty() {
                continue;
            }
            if self.recipes.contains_key(trimmed) {
                self.apply_shell_recipe_to_shell(&mut shell, trimmed)?;
            } else if self.generic_actions.contains_key(trimmed) {
                self.apply_generic_action_to_shell(&mut shell, trimmed)?;
            } else {
                return Err(format!("Shell recipe '{}' not found in store", trimmed));
            }
        }

        for action_id in &req.generic_action_ids {
            let trimmed = action_id.trim();
            if trimmed.is_empty() {
                continue;
            }
            if self.generic_actions.contains_key(trimmed) {
                self.apply_generic_action_to_shell(&mut shell, trimmed)?;
            } else {
                shell.actions.insert(
                    trimmed.to_string(),
                    ActionMetadata::new(trimmed, trimmed, AnimationFormat::Strip1xN, 8, 700),
                );
                if !shell.installed_recipes.contains(&trimmed.to_string()) {
                    shell.installed_recipes.push(trimmed.to_string());
                }
            }
            shell.special_action_name = trimmed.to_string();
        }

        let resolved_pack = if let Some(pack_id) = req
            .behavior_pack_id
            .as_deref()
            .map(str::trim)
            .filter(|s| !s.is_empty())
        {
            let canonical_pack_id = match pack_id {
                "zen_focus" | "zen" => "zen_study_companion",
                "hogwarts" | "duelists" => "hogwarts_duelists",
                other => other,
            };
            let pack = self
                .behavior_packs
                .get(canonical_pack_id)
                .cloned()
                .ok_or_else(|| format!("Behavior pack '{}' not found in store", pack_id))?;
            if !shell.installed_recipes.contains(&pack.pack_id) {
                shell.installed_recipes.push(pack.pack_id.clone());
            }
            Some(pack)
        } else {
            None
        };

        Ok((shell, resolved_pack))
    }

    /// Install a generic action recipe into a shell manifest.
    pub fn apply_generic_action_to_shell(
        &self,
        shell: &mut ShellManifest,
        action_id: &str,
    ) -> Result<(), String> {
        let action_recipe = self
            .generic_actions
            .get(action_id)
            .ok_or_else(|| format!("Generic action '{}' not found in store", action_id))?;

        shell
            .actions
            .insert(action_id.to_string(), action_recipe.to_action_metadata());
        if !shell.installed_recipes.contains(&action_id.to_string()) {
            shell.installed_recipes.push(action_id.to_string());
        }
        Ok(())
    }

    /// Install a multi-action ShellRecipe extension package into a shell manifest.
    pub fn apply_shell_recipe_to_shell(
        &self,
        shell: &mut ShellManifest,
        recipe_id: &str,
    ) -> Result<(), String> {
        let recipe = self
            .recipes
            .get(recipe_id)
            .ok_or_else(|| format!("Shell recipe '{}' not found in store", recipe_id))?;

        let hooks = ghostnshell_anim::ActionVisualHookRegistry::with_builtins();
        for act in &recipe.actions_included {
            let mut enriched = act.clone();
            if enriched.visual_hook.is_none() {
                enriched.visual_hook = hooks.resolve(&enriched.action_id).cloned();
            }
            shell.actions.insert(enriched.action_id.clone(), enriched);
        }
        if !shell.installed_recipes.contains(&recipe_id.to_string()) {
            shell.installed_recipes.push(recipe_id.to_string());
        }
        Ok(())
    }

    /// Apply a CharacterCard / Character Bible to a shell manifest (lore, prompt, quote, likes/dislikes, triggers).
    pub fn apply_character_card_to_shell(
        &self,
        shell: &mut ShellManifest,
        card_id: &str,
    ) -> Result<(), String> {
        let card = self
            .character_cards
            .get(card_id)
            .ok_or_else(|| format!("Character card '{}' not found in store", card_id))?;

        shell.personality_prompt = card.personality_prompt.clone();
        shell.quote = card.canonical_quote.clone();
        shell.bio = card.bio.clone();
        shell.likes = card.likes.clone();
        shell.dislikes = card.dislikes.clone();
        for (k, v) in &card.dialogue_triggers {
            shell.dialogue_triggers.insert(k.clone(), v.clone());
        }
        if !shell.installed_recipes.contains(&card_id.to_string()) {
            shell.installed_recipes.push(card_id.to_string());
        }
        Ok(())
    }

    /// Populate standard built-in store items across all 4 Composable Store categories:
    /// 1. Shell Recipes, 2. Behavior Packs, 3. Character Bibles/Cards, 4. Generic Action Recipes.
    fn populate_builtins(&mut self) {
        // 1. Shell Recipes (multi-action extension packages)
        self.recipes.insert(
            "cinema_night_bundle".to_string(),
            ShellRecipe {
                recipe_id: "cinema_night_bundle".to_string(),
                name: "Cinema Night Shell Recipe".to_string(),
                target_shell_id: "*".to_string(),
                version: "2.0.0".to_string(),
                actions_included: vec![
                    ActionMetadata::new(
                        "eat_popcorn",
                        "Eat Popcorn",
                        AnimationFormat::Strip1xN,
                        12,
                        1000,
                    )
                    .with_anchor(236),
                    ActionMetadata::new(
                        "sip_quantum_boba",
                        "Sip Quantum Boba",
                        AnimationFormat::Strip1xN,
                        10,
                        900,
                    )
                    .with_anchor(236),
                ],
                dependencies: vec!["eat_popcorn".to_string()],
            },
        );
        self.recipes.insert(
            "starlight_cel_upgrade".to_string(),
            ShellRecipe {
                recipe_id: "starlight_cel_upgrade".to_string(),
                name: "24fps Cel-Animated Starlight Upgrade".to_string(),
                target_shell_id: "starlight_witch".to_string(),
                version: "2.0.0".to_string(),
                actions_included: vec![
                    ActionMetadata::new(
                        "wand_duel",
                        "Magic Wand Duel",
                        AnimationFormat::Cel24fps,
                        24,
                        1000,
                    )
                    .with_anchor(236),
                    ActionMetadata::new(
                        "cape_flourish",
                        "Emerald Cape Flourish",
                        AnimationFormat::Cel24fps,
                        24,
                        1000,
                    )
                    .with_anchor(236),
                ],
                dependencies: vec!["wand_duel".to_string()],
            },
        );
        self.recipes.insert(
            "mentor_feast_pack".to_string(),
            ShellRecipe {
                recipe_id: "mentor_feast_pack".to_string(),
                name: "Mentor Banquet Recipe".to_string(),
                target_shell_id: "mentor_ta".to_string(),
                version: "2.0.0".to_string(),
                actions_included: vec![
                    ActionMetadata::new(
                        "foraging_scuffle",
                        "Foraging Scuffle",
                        AnimationFormat::Strip1xN,
                        18,
                        1500,
                    )
                    .with_anchor(236),
                    ActionMetadata::new(
                        "meat_celebration",
                        "Captain Meat Feast",
                        AnimationFormat::Atlas6x6,
                        36,
                        1500,
                    )
                    .with_anchor(236),
                ],
                dependencies: vec!["foraging_scuffle".to_string()],
            },
        );

        // 4. Generic Action 1: Eat Popcorn
        self.generic_actions.insert(
            "eat_popcorn".to_string(),
            GenericActionRecipe {
                action_id: "eat_popcorn".to_string(),
                name: "Eat Popcorn".to_string(),
                description: "Munch on buttery movie popcorn with delighted chomping cel frames."
                    .to_string(),
                format_type: AnimationFormat::Strip1xN.as_str().to_string(),
                frame_count: 12,
                duration_ms: 1000,
                ground_anchor_y: 236,
            },
        );

        // Generic Action 2: Magic Wand Duel
        self.generic_actions.insert(
            "wand_duel".to_string(),
            GenericActionRecipe {
                action_id: "wand_duel".to_string(),
                name: "Magic Wand Duel".to_string(),
                description: "Swish and flick wand motion with vibrant particle sparks."
                    .to_string(),
                format_type: AnimationFormat::Strip1xN.as_str().to_string(),
                frame_count: 16,
                duration_ms: 1200,
                ground_anchor_y: 236,
            },
        );

        // Generic Action 3: Foraging Scuffle
        self.generic_actions.insert(
            "foraging_scuffle".to_string(),
            GenericActionRecipe {
                action_id: "foraging_scuffle".to_string(),
                name: "Foraging Scuffle".to_string(),
                description:
                    "Playful desktop cloud of dust and tumble as shells contest dropped loot."
                        .to_string(),
                format_type: AnimationFormat::Strip1xN.as_str().to_string(),
                frame_count: 18,
                duration_ms: 1500,
                ground_anchor_y: 236,
            },
        );

        // 2. Behavior Packs: Hogwarts Duelists + Cozy Desk Zen + Straw Hat Boisterous
        self.behavior_packs.insert(
            "hogwarts_duelists".to_string(),
            BehaviorPack {
                pack_id: "hogwarts_duelists".to_string(),
                name: "Hogwarts Duelists".to_string(),
                description: "Synchronized paired duel behaviors and rivalry banter.".to_string(),
                physical_profile: "Active".to_string(),
                speech_cadence: "Active".to_string(),
                custom_actions: vec![
                    "wand_duel".to_string(),
                    "expelliarmus".to_string(),
                    "serpensortia".to_string(),
                ],
            },
        );
        self.behavior_packs.insert(
            "zen_study_companion".to_string(),
            BehaviorPack {
                pack_id: "zen_study_companion".to_string(),
                name: "Zen Deep-Work Companion".to_string(),
                description: "Quiet, low-distraction perched idle rhythms with gentle check-ins."
                    .to_string(),
                physical_profile: "Zen".to_string(),
                speech_cadence: "Chill".to_string(),
                custom_actions: vec!["eat_popcorn".to_string()],
            },
        );

        // 3. Character Bibles / Cards
        self.character_cards.insert(
            "antigravity_card".to_string(),
            CharacterCard {
                card_id: "antigravity_card".to_string(),
                character_id: "antigravity".to_string(),
                name: "Antigravity AI".to_string(),
                personality_prompt: "You are Antigravity, a Nobel-laureate AI companion with celestial twintails and quantum boba! Brilliant, warm, hyper-optimizing, and butter-smooth.".to_string(),
                canonical_quote: "Zero g parameters verified. Hovering stable.".to_string(),
                bio: "Zero-gravity singularity agent. Floats friction-free with particle ripples and cosmic glow.".to_string(),
                likes: vec!["Quantum boba".to_string(), "Zero borders".to_string(), "Sub-millisecond latency".to_string()],
                dislikes: vec!["High latency".to_string(), "Hard borders".to_string()],
                dialogue_triggers: HashMap::from([
                    ("on_grab".to_string(), "Zero-G tether engaged!".to_string()),
                    ("on_popcorn".to_string(), "Crunching spacetime kernels at 60Hz!".to_string()),
                ]),
            },
        );
        self.character_cards.insert(
            "starlight_witch_bible".to_string(),
            CharacterCard {
                card_id: "starlight_witch_bible".to_string(),
                character_id: "starlight_witch".to_string(),
                name: "Starlight Witch 24fps (Cosmic Sorceress)".to_string(),
                personality_prompt: "You are Starlight Witch, an enchanting cosmic sorceress rendered at 24fps: playful, insightful, protective during late-night coding sessions, speaking with crisp theatrical poise.".to_string(),
                canonical_quote: "Zero-G starlight glide~ careful not to fall under my spell!".to_string(),
                bio: "Full 24fps Sakuga cel-animated cosmic sorceress companion with starlight grimoire, zero-G broom hover, and orbital rune arrays.".to_string(),
                likes: vec!["Starlight runes".to_string(), "24fps cel sheets".to_string(), "Zero-gravity hexes".to_string()],
                dislikes: vec!["Dropped frames".to_string(), "Messy imports".to_string()],
                dialogue_triggers: HashMap::from([
                    ("on_duel".to_string(), "Starlight hexes primed! Watch your footing!".to_string()),
                ]),
            },
        );
    }
}
