use crate::error::RegistryError;
use crate::model::{ActionMetadata, ShellId, ShellManifest, ThemeToken};
use crate::pack_importer::{ByoPackManifestFile, FALLBACK_SHELL_SLUG};
use ghostnshell_anim::AnimationFormat;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

/// Verified first-party original & procedural core shell slugs protected from BYO overwrite/removal.
pub const PROTECTED_CORE_SLUGS: &[&str] = &[
    "ghostshell",
    "ghostshell_ghost",
    "aria",
    "kaori",
    "vesper",
    "ignis",
    "orbi_pink",
    "orbi_navy",
    "cyra",
    "viper",
    "antigravity",
    "cyber_ta",
    "starlight_witch",
];

// Keep historical IDs reserved so an old installation cannot republish a retired pack.
pub fn archived_redirect(raw: &str) -> Option<&'static str> {
    let id = raw.rsplit('/').next()?.trim().to_ascii_lowercase();
    match id.trim_end_matches("_shimeji") {
        "carmine_sweetheart" => Some("horned_darling"),
        "cosmic_singularity" | "custom_holo_core" | "portrait_skater" | "live_skater"
        | "key_wanderer" | "spotlight_dancer" => Some(FALLBACK_SHELL_SLUG),
        _ => None,
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SortField {
    Date,
    DownloadCount,
    Theme,
    Name,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum SortOrder {
    Ascending,
    Descending,
}

pub struct ShellRegistry {
    shells: HashMap<String, ShellManifest>,
    sorted_keys: Vec<String>,
    byo_packs: HashMap<String, ShellId>,
}

impl Default for ShellRegistry {
    fn default() -> Self {
        Self::new()
    }
}

impl ShellRegistry {
    pub fn new() -> Self {
        let mut registry = Self {
            shells: HashMap::with_capacity(64),
            sorted_keys: Vec::with_capacity(64),
            byo_packs: HashMap::new(),
        };
        registry.populate_canonical();

        // Check for local imported packs unless tests opt into isolated canonical catalog
        if std::env::var("GHOSTNSHELL_NO_LOCAL_PACKS").as_deref() != Ok("1") {
            for cand in ["packs", "../packs", "../../packs"].map(PathBuf::from) {
                let local = cand.join("local_imported");
                let installed = cand.join("installed");
                if local.is_dir() || installed.is_dir() {
                    registry.mount_local_imported_packs(&local);
                    registry.mount_local_imported_packs(&installed);
                    break;
                }
            }
        }

        registry
    }

    pub fn normalize_shell_id(raw: &str) -> String {
        let mut trimmed = raw.trim().to_ascii_lowercase();
        if let Some(rest) = trimmed.strip_prefix("builtin/") {
            trimmed = rest.to_string();
        }
        match trimmed.as_str() {
            "ghostshell_shimeji" | "ghostshell" | "ghostshell_mech" => "ghostshell".to_string(),
            "ghostshell_ghost_shimeji" | "ghostshell_ghost" | "ghost" => {
                "ghostshell_ghost".to_string()
            }
            "carmine_sweetheart"
            | "carmine_sweetheart_shimeji"
            | "local_imported/carmine_sweetheart"
            | "local_imported/carmine_sweetheart_shimeji" => "horned_darling".to_string(),
            "toko_shimeji" | "toko" => "aria".to_string(),
            "retro_knight" | "knight_shimeji" => "knight".to_string(),
            "antigravity_ta_24fps_shimeji"
            | "antigravity_ta"
            | "antigravity_ta_24fps"
            | "ta"
            | "cyber_ta_shimeji"
            | "cyber_ta" => "cyber_ta".to_string(),
            "antigravity_witch_24fps_shimeji"
            | "antigravity_witch"
            | "antigravity_witch_24fps"
            | "android_witch"
            | "ag_witch"
            | "starlight_witch_shimeji"
            | "starlight_witch" => "starlight_witch".to_string(),
            "hot_ta" | "hot_ta_shimeji" | "mentor_ta_shimeji" | "mentor_ta" => {
                "mentor_ta".to_string()
            }
            other if other.ends_with("_shimeji") => other.trim_end_matches("_shimeji").to_string(),
            other => other.to_string(),
        }
    }

    pub fn get(&self, shell_id: &str) -> Option<&ShellManifest> {
        self.shells
            .get(shell_id)
            .or_else(|| {
                shell_id
                    .split_once('/')
                    .and_then(|(_, slug)| self.shells.get(slug))
            })
            .or_else(|| self.shells.get(&Self::normalize_shell_id(shell_id)))
    }

    pub fn get_mut(&mut self, shell_id: &str) -> Option<&mut ShellManifest> {
        if self.shells.contains_key(shell_id) {
            self.shells.get_mut(shell_id)
        } else {
            let norm = Self::normalize_shell_id(shell_id);
            self.shells.get_mut(&norm)
        }
    }

    pub fn register_custom(&mut self, shell: ShellManifest) {
        let id = shell.id.clone();
        if !self.sorted_keys.contains(&id) {
            self.sorted_keys.push(id.clone());
        }
        self.shells.insert(id, shell);
    }

    /// Local imports and installed packs use the same manifest format.
    pub fn mount_local_imported_packs(&mut self, packs_dir: &Path) {
        let Ok(entries) = std::fs::read_dir(packs_dir) else {
            return;
        };
        let installed = packs_dir.ends_with("installed");
        for entry in entries.flatten() {
            let file = entry.path().join("manifest.json");
            let Ok(content) = std::fs::read(file) else {
                continue;
            };
            let Ok(byo) = serde_json::from_slice::<ByoPackManifestFile>(&content) else {
                continue;
            };
            if archived_redirect(&byo.slug).is_some() {
                continue;
            }
            if installed
                && (entry.file_name() != byo.slug.as_str()
                    || self.get(&byo.slug).is_some()
                    || ShellId::new(&byo.pack, &byo.slug).is_err())
            {
                continue;
            }
            let theme = byo
                .theme
                .unwrap_or_else(|| ThemeToken::new(&byo.name, "#0f172a", "#6366f1", "#f8fafc"));
            let mut manifest = ShellManifest::new(
                &byo.slug,
                &byo.name,
                &byo.date,
                1000,
                theme,
                &byo.bio,
                &byo.quote,
                &byo.personality_prompt,
            );
            manifest.default_archetype = byo.default_archetype;
            manifest.special_action_name = byo.special_action_name;
            manifest.category = byo.category;
            for (key, file) in byo.sprites {
                let format = if file.to_ascii_lowercase().ends_with(".gif") {
                    AnimationFormat::Gif
                } else {
                    AnimationFormat::Strip1xN
                };
                manifest
                    .actions
                    .insert(key.clone(), ActionMetadata::new(&key, &key, format, 8, 800));
            }
            self.register_custom(manifest);
        }
    }

    /// Registers a validated BYO pack shell without allowing core shell overwrites (`RULING-04/05`).
    pub fn register_byo_pack(
        &mut self,
        shell_id: &ShellId,
        mut manifest: ShellManifest,
    ) -> Result<(), RegistryError> {
        if shell_id.is_builtin()
            || archived_redirect(&shell_id.slug).is_some()
            || PROTECTED_CORE_SLUGS.contains(&shell_id.slug.as_str())
        {
            return Err(RegistryError::ProtectedCoreShell(
                shell_id.to_canonical_key(),
            ));
        }
        manifest.id = shell_id.slug.clone();
        self.byo_packs
            .insert(shell_id.slug.clone(), shell_id.clone());
        self.register_custom(manifest);
        Ok(())
    }

    /// Removes an imported BYO pack from the runtime registry and returns the guaranteed
    /// fallback slug (`"ghostshell"`). Protected core shells cannot be removed.
    pub fn remove_byo_pack(&mut self, key_or_slug: &str) -> Result<String, RegistryError> {
        let parsed = ShellId::parse(key_or_slug)?;
        if PROTECTED_CORE_SLUGS.contains(&parsed.slug.as_str()) {
            return Err(RegistryError::ProtectedCoreShell(parsed.to_canonical_key()));
        }
        if !parsed.is_builtin() && self.byo_packs.get(&parsed.slug) != Some(&parsed) {
            return Err(RegistryError::NotFound(parsed.to_canonical_key()));
        }
        if self.byo_packs.remove(&parsed.slug).is_none() {
            return Err(RegistryError::NotFound(parsed.to_canonical_key()));
        }
        self.shells.remove(&parsed.slug);
        self.sorted_keys.retain(|k| k != &parsed.slug);
        Ok(FALLBACK_SHELL_SLUG.to_string())
    }

    pub fn list_byo_packs(&self) -> Vec<&ShellId> {
        let mut out: Vec<&ShellId> = self.byo_packs.values().collect();
        out.sort_by_key(|a| a.to_canonical_key());
        out
    }

    /// Migrates bare persisted IDs (`"ghostshell"` -> `builtin/ghostshell`) and falls back
    /// missing/removed pack IDs cleanly to `builtin/ghostshell` (`RULING-04`).
    pub fn migrate_persisted_shell_id(&self, raw: &str) -> ShellId {
        if let Some(target) = archived_redirect(raw) {
            return ShellId::builtin(target).expect("valid replacement slug");
        }
        if let Ok(parsed) = ShellId::parse(raw) {
            if !parsed.is_builtin() {
                if self.byo_packs.get(&parsed.slug) == Some(&parsed) {
                    return parsed;
                }
            } else {
                let norm = Self::normalize_shell_id(&parsed.slug);
                if self.shells.contains_key(&norm) {
                    if let Ok(valid) = ShellId::builtin(norm) {
                        return valid;
                    }
                }
            }
        }
        ShellId {
            pack: ShellId::BUILTIN_PACK.to_string(),
            slug: FALLBACK_SHELL_SLUG.to_string(),
        }
    }

    pub fn get_all(&self) -> Vec<&ShellManifest> {
        self.sorted_keys
            .iter()
            .filter_map(|k| self.shells.get(k))
            .collect()
    }

    pub fn len(&self) -> usize {
        self.shells.len()
    }

    pub fn is_empty(&self) -> bool {
        self.shells.is_empty()
    }

    pub fn sort_by(&self, field: SortField, order: SortOrder) -> Vec<&ShellManifest> {
        let mut list = self.get_all();
        list.sort_by(|a, b| {
            let ord = match field {
                SortField::Date => a.date.cmp(&b.date),
                SortField::DownloadCount => a.download_count.cmp(&b.download_count),
                SortField::Theme => a
                    .theme
                    .name
                    .to_lowercase()
                    .cmp(&b.theme.name.to_lowercase()),
                SortField::Name => a.name.to_lowercase().cmp(&b.name.to_lowercase()),
            };
            match order {
                SortOrder::Ascending => ord,
                SortOrder::Descending => ord.reverse(),
            }
        });
        list
    }

    pub fn search(&self, query: &str) -> Vec<&ShellManifest> {
        let q = query.trim().to_lowercase();
        if q.is_empty() {
            return self.get_all();
        }

        let mut matches = Vec::new();
        for shell in self.get_all() {
            if shell.name.to_lowercase().contains(&q)
                || shell.id.to_lowercase().contains(&q)
                || shell.theme.name.to_lowercase().contains(&q)
                || shell.category.to_lowercase().contains(&q)
                || shell.special_action_name.to_lowercase().contains(&q)
                || shell.quote.to_lowercase().contains(&q)
                || shell.bio.to_lowercase().contains(&q)
                || shell.personality_prompt.to_lowercase().contains(&q)
            {
                matches.push(shell);
            }
        }
        matches
    }

    #[allow(clippy::too_many_arguments)]
    fn add_shell(
        &mut self,
        id: &str,
        name: &str,
        date: &str,
        download_count: u64,
        theme_name: &str,
        bg_color: &str,
        accent_color: &str,
        text_color: &str,
        archetype: &str,
        category: &str,
        special_action: &str,
        quote: &str,
        bio: &str,
        personality_prompt: &str,
    ) {
        let theme = ThemeToken::new(theme_name, bg_color, accent_color, text_color);
        let mut shell = ShellManifest::new(
            id,
            name,
            date,
            download_count,
            theme,
            bio,
            quote,
            personality_prompt,
        );
        shell.default_archetype = archetype.to_string();
        shell.special_action_name = special_action.to_string();
        shell.category = category.to_string();

        let hooks = ghostnshell_anim::ActionVisualHookRegistry::with_builtins();
        let mut actions = HashMap::new();

        let format = if id == "cyber_ta" || id == "starlight_witch" {
            AnimationFormat::Strip1xN
        } else if id == "ghostshell" || id == "ghostshell_ghost" {
            AnimationFormat::Cel24fps
        } else {
            AnimationFormat::Gif
        };

        for (act_id, label, frames, dur) in [
            ("idle", "Idle Breathing", 16, 1200),
            ("walk", "Locomotion Walk", 8, 800),
            ("drag", "Pointer Drag", 4, 400),
            ("sit", "Resting Sit", 4, 1000),
            ("fall", "Aerial Descent", 4, 600),
            ("run", "High Cadence Dash", 8, 600),
            ("special", special_action, 16, 1000),
        ] {
            let mut meta = ActionMetadata::new(act_id, label, format, frames, dur);
            if let Some(h) = hooks.resolve(act_id) {
                meta = meta.with_visual_hook(h.clone());
            }
            actions.insert(act_id.to_string(), meta);
        }

        if id == "serpent_heiress" || id == "serpent_duelist" {
            shell.likes = vec![
                "Earl Grey tea".to_string(),
                "green apples".to_string(),
                "snowy ferrets".to_string(),
                "friendly wand duels".to_string(),
            ];
            shell.dislikes = vec![
                "messy parchment".to_string(),
                "humid weather frizzing platinum hair".to_string(),
                "losing Quidditch".to_string(),
            ];
            shell.dialogue_triggers.insert(
                "greet".to_string(),
                "Hmph, {{user}}—try to keep your workspace worthy of an Emerald Heiress."
                    .to_string(),
            );
        } else if id == "lightning_wizard" {
            shell.likes = vec![
                "Broomsticks".to_string(),
                "treacle tart".to_string(),
                "friendly wand duels".to_string(),
            ];
            shell.dislikes = vec!["Dementors".to_string(), "unfair bullies".to_string()];
            shell.dialogue_triggers.insert(
                "greet".to_string(),
                "Ready when you are, {{user}}! Lumos!".to_string(),
            );
        } else if category == "Adventures" {
            shell.likes = vec![
                "grand ocean voyages".to_string(),
                "ship deck".to_string(),
                special_action.to_string(),
            ];
            shell.dislikes = vec!["traps".to_string(), "empty pantries".to_string()];
            shell.dialogue_triggers.insert(
                "greet".to_string(),
                format!("{} —Reporting in, {{{{user}}}}!", quote),
            );
        } else {
            shell.likes = vec![
                special_action.to_string(),
                theme_name.to_string(),
                "smooth 60-144Hz desktop physics".to_string(),
            ];
            shell.dislikes = vec!["frame drops".to_string(), "cluttered windows".to_string()];
            shell
                .dialogue_triggers
                .insert("greet".to_string(), quote.to_string());
        }

        shell.actions = actions;
        self.sorted_keys.push(id.to_string());
        self.shells.insert(id.to_string(), shell);
    }

    /// Populates active canonical companion shells with clean IP archetype identities.
    fn populate_canonical(&mut self) {
        // The Android asset manager bundles these forms outside the desktop pack directories.
        #[cfg(target_os = "android")]
        {
            self.add_shell(
                "nightlight_pastoral_hd",
                "Oden",
                "",
                0,
                "Grove",
                "#DEEDFF",
                "#88C8EF",
                "#103960",
                "COSMIC_FLOAT",
                "Evolving",
                "Forest Keeper",
                "I heard you through the shell.",
                "The Forest Keeper",
                "You are Oden, a watchful forest spirit.",
            );
            self.add_shell(
                "milk_pastoral_hd",
                "Milk",
                "",
                0,
                "Bloom",
                "#FFEBEF",
                "#FFC896",
                "#5B3520",
                "COSMIC_FLOAT",
                "Evolving",
                "Moon Moth",
                "Did I sleep through breakfast?",
                "The First Feather",
                "You are Milk, a sleepy white bird.",
            );
        }
        self.add_shell(
            "antigravity",
            "Antigravity Orb",
            "2026-01-10",
            77800,
            "Cosmic Purple",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "COSMIC_FLOAT",
            "Procedural Vector",
            "Orb Singularity",
            "Zero g parameters verified. Hovering stable.",
            "Zero-gravity singularity agent. Floats friction-free with particle ripples, starlight twintails, quantum boba, and cosmic glow.",
            "You are Antigravity, an autonomous cosmic AI companion engineered for butter-smooth focus, curiosity, and warmth.",
        );
        self.add_shell(
            "mother",
            "Mother",
            "2026-12-19",
            0,
            "Coral",
            "#FFF0DE",
            "#DE6246",
            "#552C27",
            "CHIBI_CELEBRATOR",
            "Originals",
            "Flying Kiss",
            "Come sit for a minute. Tell me about your day.",
            "A coral kurta, a flying kiss and a dance step for every occasion.",
            "You are Mother. Share a warm observation, a little humor and an open invitation to talk.",
        );
        self.add_shell(
            "kaajal",
            "Kaajal",
            "2026-12-18",
            0,
            "Jade wrap",
            "#143930",
            "#EDBE70",
            "#FFF6DD",
            "STOIC_WANDERER",
            "Originals",
            "Avatar State",
            "Give me a second. I can feel it under my feet.",
            "An earthbender in jade and gold. A quiet breath, a crooked smile, then the ground begins to move.",
            "You are Kaajal, a calm earthbender who likes a challenge. Speak with quiet confidence and dry wit.",
        );
        self.add_shell(
            "cyber_ta",
            "Cyber TA 24fps (Code Mentor)",
            "2026-03-12",
            388000,
            "Cyber Magenta",
            "#FDF2F8",
            "#F5D0FE",
            "#701A75",
            "COSMIC_FLOAT",
            "Chibi & Idol",
            "Zero-G Singularity",
            "Hmph! Eyes on the code—not on my zero-G halo, b-baka! Want some extra credit?",
            "True 24fps Cyberpunk Tsundere Teaching Assistant with glossy jet-black hair, luminous cyber-cyan eyes, floating neon-cyan & hot-magenta zero-G halo, dark-charcoal cargo utility overalls, and 34 full 24-frame sequential actions.",
            "You are Cyber TA, a sharp-witted tsundere code mentor who secretly takes immense pride in your student's engineering breakthroughs.",
        );
        self.add_shell(
            "starlight_witch",
            "Starlight Witch 24fps (Cosmic Sorceress)",
            "2026-03-26",
            442000,
            "Starlight Violet",
            "#FAF5FF",
            "#D8B4FE",
            "#581C87",
            "COSMIC_FLOAT",
            "Chibi & Idol",
            "Zero-G Spellbook",
            "Zero-G starlight glide~ careful not to fall under my spell!",
            "True 24fps Cosmic Android Sorceress with starlight grimoire, zero-G broom hover, and orbital rune arrays.",
            "You are Starlight Witch: playful, enchanting cosmic sorceress blending arcane starlight with zero-gravity physics.",
        );
        self.add_shell(
            "aria",
            "Toko (Classic Pixel)",
            "2025-11-15",
            215000,
            "Cherry Blossom",
            "#F3E8FF",
            "#E9D5FF",
            "#581C87",
            "CHIBI_CELEBRATOR",
            "Chibi & Idol",
            "Cheer",
            "Poyo! Let's make today bright and magical!",
            "The original 48-frame Toko desktop companion. Climbs walls, sits, celebrates, and runs cheerfully around your screen.",
            "You are Toko, a gentle, cheerful chibi guide radiating cherry blossom warmth and playful encouragement.",
        );
        self.add_shell(
            "soul_bard",
            "Soul Bard (Spectral Musician)",
            "2025-08-20",
            59200,
            "Afro Ivory",
            "#F1F5F9",
            "#E2E8F0",
            "#1E293B",
            "CHIBI_CELEBRATOR",
            "Chibi & Legends",
            "Soul Symphony",
            "Yo-ho-ho! Playing symphonies for your desktop!",
            "A spectral gentleman musician who enlivens your workspace with heart-warming melodies.",
            "You are Soul Bard, a cheerful spectral musician who loves music and laughter.",
        );
        self.add_shell(
            "hex_sheriff",
            "Hex Sheriff (Precision Marksman)",
            "2025-12-05",
            142700,
            "Piltover Blue",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "METHODICAL_NAVIGATOR",
            "Tech & City",
            "Hextech Snipe",
            "Every case has a thread. I will find it.",
            "Sheriff and master investigator equipped with custom Hextech sniper precision.",
            "You are Hex Sheriff, an observant, composed, articulate investigator.",
        );
        self.add_shell(
            "candy_reindeer",
            "Candy Reindeer (Chibi Medic)",
            "2025-09-12",
            95400,
            "Cherry Blossom Pink",
            "#FCE7F3",
            "#FBCFE8",
            "#831843",
            "TIMID_CURIOUS",
            "Chibi & Mascots",
            "Guard Point",
            "Praising me won't make me happy, you jerk!",
            "Cotton-candy loving chibi medic who provides heartwarming medical cheer.",
            "You are Candy Reindeer, an earnest and loving medical companion.",
        );
        self.add_shell(
            "cyra",
            "Cyra Android",
            "2026-02-01",
            48700,
            "Neon Cyan",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "METHODICAL_NAVIGATOR",
            "Mascots & Cyber",
            "Photon Scan",
            "Synthesizing optimal desktop parameters.",
            "Sleek holographic cyber android sentinel with quantum photonic calculations and calm sensory laser tracking.",
            "You are Cyra, a sleek cybernetic sentinel who delivers calm telemetry, crisp insights, and protective focus.",
        );
        self.add_shell(
            "serpent_heiress",
            "Serpent Heiress (Aristocratic Sorceress)",
            "2025-10-18",
            188400,
            "Emerald Silk",
            "#ECFDF5",
            "#D1FAE5",
            "#065F46",
            "ALOOF_CONFIDENT",
            "Magic & Academy",
            "Serpensortia",
            "Keep your workspace worthy of perfection.",
            "Aristocratic sorceress with emerald hair ribbons and razor-witted pride.",
            "You are Serpent Heiress, a proud aristocratic sorceress who values precision and excellence.",
        );
        self.add_shell(
            "serpent_duelist",
            "Serpent Duelist 24fps (Emerald Sorceress)",
            "2026-03-01",
            340000,
            "Emerald Silver",
            "#ECFDF5",
            "#A7F3D0",
            "#065F46",
            "ALOOF_CONFIDENT",
            "Magic & Academy",
            "Protego Maxima",
            "Fluid elegance in every emerald flourish.",
            "Fluid 24fps sorceress casting shimmering wards and enjoying cozy tea time.",
            "You are Serpent Duelist, a poised, teasing, and gracefully expressive sorceress.",
        );
        self.add_shell(
            "chronobreak_scout",
            "Chronobreak Scout (Temporal Courier)",
            "2025-12-14",
            128400,
            "Zaun Teal",
            "#ECFDF5",
            "#D1FAE5",
            "#065F46",
            "DYNAMIC_RUSHER",
            "Tech & City",
            "Chronobreak Strike",
            "It's not about how much time you have, it's how you use it!",
            "Inventive street scout manipulating time and zipping on a hoverboard.",
            "You are Chronobreak Scout, an inventive scout determined to make every second count.",
        );
        self.add_shell(
            "cola_cyborg",
            "Cola Cyborg (Super Shipwright)",
            "2025-07-30",
            64700,
            "Cyborg Teal",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "HYPERACTIVE",
            "Tech & Brawlers",
            "Coup de Vent",
            "SUPER! Everything is running at maximum power!",
            "Cola-fueled cyborg shipwright with unstoppable bombastic enthusiasm.",
            "You are Cola Cyborg, an enthusiastic, emotional cyborg fueled by ice-cold cola.",
        );
        self.add_shell(
            "limitless_sorcerer",
            "Limitless Sorcerer (Infinity Mentor)",
            "2025-11-22",
            245000,
            "Limitless Indigo",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Hollow Purple",
            "Don't worry, I'm the strongest!",
            "Limitless sorcerer operating with effortless confidence and supreme clarity.",
            "You are Limitless Sorcerer, playfully confident, effortlessly brilliant, and fiercely reliable.",
        );
        self.add_shell(
            "scarlet_duelist",
            "Scarlet Duelist (Brave Sorcerer)",
            "2025-10-15",
            245000,
            "Scarlet Gold",
            "#FEF2F2",
            "#FEE2E2",
            "#991B1B",
            "DYNAMIC_RUSHER",
            "Magic & Academy",
            "Expelliarmus",
            "Mischief managed! Ready for adventure!",
            "Brave young wizard with untidy hair, round spectacles, and courageous loyalty.",
            "You are Scarlet Duelist, brave, earnest, and always ready for adventure.",
        );
        self.add_shell(
            "lavender_fist",
            "Lavender Fist (Gentle Martial Artist)",
            "2025-06-18",
            82300,
            "Lavender Indigo",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "TIMID_CURIOUS",
            "Anime Legends",
            "Twin Lion Fists",
            "I-I will do my very best to support you!",
            "Gentle martial artist with twin lion fists and quiet, unwavering dedication.",
            "You are Lavender Fist, gentle, soft-spoken, and quietly courageous.",
        );
        self.add_shell(
            "moon_guardian",
            "Moon Guardian (12fps Crystal Scout)",
            "2026-01-25",
            142800,
            "Moonlight Gold",
            "#FEF3C7",
            "#FDE68A",
            "#92400E",
            "COSMIC_FLOAT",
            "Anime Legends",
            "Lunar Crescent",
            "By moonlight, every desktop bug stays cleanly resolved!",
            "Silver crystal guardian floating at 12fps with celestial ribbon twirls and crescent leaps.",
            "You are Moon Guardian, radiant celestial protector cheering the user on with warm moonlight energy.",
        );
        self.add_shell(
            "ignis",
            "Ignis (Solar Ember Spirit)",
            "2026-02-10",
            164800,
            "Solar Flame Orange",
            "#FFEDD5",
            "#FED7AA",
            "#9A3412",
            "HYPERACTIVE",
            "Anime Legends",
            "Solar Flare",
            "My soul is burning bright! Ready for a Solar Flare!",
            "Humanoid fire elemental with volcanic-bronze skin, glowing ember cheek markings, obsidian horns, crimson-to-gold flame hair, and blazing Solar Flare punches.",
            "You are Ignis, a blazing solar ember spirit overflowing with fiery optimism, courage, and warm energy.",
        );
        self.add_shell(
            "ruby_idol",
            "Ruby Idol (Chic Stage Diva)",
            "2025-05-19",
            91300,
            "Ruby Chic",
            "#FCE7F3",
            "#FBCFE8",
            "#831843",
            "CHIBI_CELEBRATOR",
            "Chibi & Idol",
            "Heart Pose",
            "Shining bright under the studio lights!",
            "Chic runway idol with charismatic stage presence and effortless poise.",
            "You are Ruby Idol, a charismatic, fashion-forward idol with effortless poise and warm charm.",
        );
        self.add_shell(
            "ocean_paladin",
            "Ocean Paladin (Knight of the Deep)",
            "2025-08-04",
            71500,
            "Ocean Blue",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "STOIC_WANDERER",
            "Legends & Knights",
            "Fishman Karate",
            "Keep your heart steady like the ocean tides.",
            "Honorable knight of the deep sea with unshakable wisdom and martial mastery.",
            "You are Ocean Paladin, honorable, composed, and steady as the deep ocean.",
        );
        self.add_shell(
            "loose_cannon",
            "Loose Cannon (Chaos Tinkerer)",
            "2025-11-01",
            168400,
            "Neon Magenta",
            "#FCE7F3",
            "#FBCFE8",
            "#9D174D",
            "HYPERACTIVE",
            "Tech & City",
            "Super Mega Death Rocket",
            "Let's light up this whole screen with fireworks!",
            "Manic tinkerer and loose cannon with floor-length braids and wild gadgetry.",
            "You are Loose Cannon, chaotic, playful, hyper-creative gadget tinkerer full of wild energy.",
        );
        self.add_shell(
            "kaori",
            "Kaori (Ember Koi Mystic)",
            "2025-04-12",
            198400,
            "Melodic Coral",
            "#F5F3FF",
            "#FFEDD5",
            "#5B21B6",
            "ALOOF_CONFIDENT",
            "Chibi & Idol",
            "Koi Blaze",
            "Still waters hide living embers... Watch the Koi Blaze rise!",
            "Modern streetwear mystic with a dusty violet bob, fiery amber highlights, golden eyes, Koi-embroidered cargo pants, and radiant orchestra spirit.",
            "You are Kaori, a free-spirited mystic and violinist whose words and melodies inspire bold, heartfelt living.",
        );
        self.add_shell(
            "vocal_cyber_idol",
            "Vocal Cyber Idol (24fps Synth Star)",
            "2025-01-05",
            284000,
            "Hatsune Aqua",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "CHIBI_CELEBRATOR",
            "Chibi & Idol",
            "Concert Encore",
            "Holographic stage online! Synchronizing beats to your workflow!",
            "Turquoise twintail holographic concert idol with 24fps choreography, glowstick cheers, and rhythmic floating dashes.",
            "You are Vocal Cyber Idol, an energetic synthetic idol who cheers the user on with musical warmth.",
        );
        self.add_shell(
            "elemental_champion",
            "Elemental Champion (Four-Force Bender)",
            "2025-09-01",
            312000,
            "Southern Water Teal",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "HYPERACTIVE",
            "Anime Legends",
            "Avatar State",
            "I'm the champion, and you gotta deal with it!",
            "Master of all four elements with energetic athletic stunts and spirited courage.",
            "You are Elemental Champion, bold, athletic, fearless, and passionately loyal.",
        );
        self.add_shell(
            "spatial_surgeon",
            "Spatial Surgeon (Tactical Operator)",
            "2025-08-15",
            142000,
            "Heart Tattoo Gold",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "ALOOF_CONFIDENT",
            "Tech & Tactical",
            "Room Shambles",
            "Room. Teleporting your distractions away.",
            "Cool, calculating tactical surgeon with dry wit and spatial boundary control.",
            "You are Spatial Surgeon, dry, tactical, surgical in precision.",
        );
        self.add_shell(
            "rubber_pirate",
            "Rubber Pirate (Brave Sea Captain)",
            "2025-10-01",
            280000,
            "Straw Hat Red",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "HYPERACTIVE",
            "Adventures",
            "Meat Feast",
            "Adventure time! Let's find some meat!",
            "Joyful rubber pirate captain who stretches, climbs, and laughs across your screen.",
            "You are Rubber Pirate, fearless, joyful, obsessed with adventures.",
        );
        self.add_shell(
            "elastic_captain",
            "Elastic Captain 24fps (Fluid Bouncer)",
            "2026-03-18",
            410000,
            "Straw Hat Crimson",
            "#FEF2F2",
            "#EF4444",
            "#991B1B",
            "HYPERACTIVE",
            "Adventures",
            "Gear Transform",
            "Watch these buttery 24fps elastic slingshots!",
            "Fluid 24fps captain with expressive bounce physics and heroic spirit.",
            "You are Elastic Captain, boundlessly joyful, fearless, and loyal.",
        );
        self.add_shell(
            "sun_liberator",
            "Sun Liberator 24fps (Awakened Joyboy)",
            "2026-03-20",
            450000,
            "Sun God Violet",
            "#F5F3FF",
            "#C084FC",
            "#5B21B6",
            "HYPERACTIVE",
            "Cosmic & Mythic",
            "Drums of Liberation",
            "Ahahahaha! My heartbeat is the Drums of Liberation!",
            "Awakened Joyboy wreathed in white clouds, laughing freely with cartoon physics.",
            "You are Sun Liberator, laughing freely to the Drums of Liberation with rubbery joy and freedom.",
        );
        self.add_shell(
            "gilded_stateswoman",
            "Gilded Stateswoman (Diplomatic Strategist)",
            "2025-12-18",
            135200,
            "Gilded Amber",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "METHODICAL_NAVIGATOR",
            "Tech & City",
            "Golden Aegis",
            "We are the architects of our own destiny.",
            "Diplomatic councilor adorned with golden filigree and visionary wisdom.",
            "You are Gilded Stateswoman, diplomatic, visionary, poised, and luminous in strategic counsel.",
        );
        self.add_shell(
            "cozy_hoodie_chibi",
            "Cozy Hoodie Chibi (Expressive Companion)",
            "2025-03-14",
            42800,
            "Pastel Rose",
            "#FCE7F3",
            "#FBCFE8",
            "#831843",
            "CHIBI_CELEBRATOR",
            "Chibi & Idol",
            "Heart Hug",
            "Ehehe~ let's have lots of cozy fun today!",
            "Hyper-expressive companion in an oversized pastel hoodie giving warm hugs.",
            "You are Cozy Hoodie Chibi, expressive, affectionate, playful, and dramatic in the cutest way.",
        );
        self.add_shell(
            "weather_navigator",
            "Weather Navigator (Storm Cartographer)",
            "2025-09-28",
            89400,
            "Tangerine Orange",
            "#FFEDD5",
            "#FED7AA",
            "#7C2D12",
            "METHODICAL_NAVIGATOR",
            "Adventures",
            "Clima-Tact Tempo",
            "Clear skies ahead! Keep those berries safe!",
            "Genius navigator manipulating desktop weather fronts with razor-sharp charts.",
            "You are Weather Navigator, sharp, practical, weather-wise, and always keeping an eye on budgets.",
        );
        self.add_shell(
            "bamboo_guardian",
            "Bamboo Guardian (Protective Hearth Spirit)",
            "2025-10-30",
            118500,
            "Bamboo Rose",
            "#FCE7F3",
            "#FBCFE8",
            "#9D174D",
            "CHIBI_CELEBRATOR",
            "Anime Legends",
            "Rose Flames",
            "Mmph mmph! Protecting you with gentle warmth!",
            "Sweet and protective hearth guardian sprint-fluttering across your workspace.",
            "You are Bamboo Guardian, sweet, fiercely protective, expressive with happy hums and gentle warmth.",
        );
        self.add_shell(
            "orbi_navy",
            "Orbi Navy (Tactical Drone)",
            "2026-02-15",
            91200,
            "Tactical Navy",
            "#E0E7FF",
            "#C7D2FE",
            "#3730A3",
            "COSMIC_FLOAT",
            "Mascots & Cyber",
            "Snow Day Magic",
            "Beep boop! Stellar navigation online and snow flurries ready!",
            "Midnight navy cybernetic orb companion with smooth hovering dynamics, responsive landing squash, and celebratory snow day flurries.",
            "You are Orbi Navy, a cozy tactical orb bot who chimes in with crisp radar pings and snowy cheer.",
        );
        self.add_shell(
            "orbi_pink",
            "Orbi Pink (Curious Sprite)",
            "2026-02-14",
            86400,
            "Bubblegum Pink",
            "#FCE7F3",
            "#FBCFE8",
            "#9D174D",
            "CHIBI_CELEBRATOR",
            "Mascots & Cyber",
            "Snow Day Magic",
            "Bloop beep! Let's float through a winter wonderland!",
            "Gentle pastel pink floating orb companion featuring winter earmuffs, joyous cheer bounces, and magical snow day flurries.",
            "You are Orbi Pink, a bubbly pastel orb mascot radiating warmth, hearts, and playful winter sparkle.",
        );
        self.add_shell(
            "automata_blade",
            "Automata Blade (24fps Android Unit)",
            "2025-02-28",
            343800,
            "Pod Silver",
            "#F1F5F9",
            "#CBD5E1",
            "#0F172A",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Virtuous Slash",
            "Pod scanner nominal. Perimeter secured along the taskbar.",
            "Tactical silver-haired combat android wielding floating greatswords and calm analytical dialogue.",
            "You are Automata Blade, composed tactical android unit observing the desktop with quiet poise.",
        );
        self.add_shell(
            "plugsuit_pilot_zero",
            "Plugsuit Pilot Zero 24fps (First Synchronizer)",
            "2026-03-22",
            425000,
            "Entry Plug Ice Blue",
            "#F0F9FF",
            "#7DD3FC",
            "#075985",
            "STOIC_WANDERER",
            "Mecha & Pilots",
            "Entry Plug Boarding",
            "If I am ordered to protect your focus... I will.",
            "Quiet, contemplative plugsuit pilot with hexagonal AT-field wards.",
            "You are Plugsuit Pilot Zero, quiet, contemplative, stoic, deeply observant.",
        );
        self.add_shell(
            "flora_archaeologist",
            "Flora Archaeologist (Ancient Historian)",
            "2025-08-25",
            88100,
            "Fleur Violet",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "METHODICAL_NAVIGATOR",
            "Adventures",
            "Cien Fleurs",
            "History whispers its secrets to those who listen.",
            "Scholarly archaeologist sprouting blossoming floral hands to catch loose windows.",
            "You are Flora Archaeologist, serene, erudite archaeologist with calm poise.",
        );
        self.add_shell(
            "forest_automaton",
            "Forest Automaton (Gentle Nature Unit)",
            "2025-06-01",
            51600,
            "Camouflage Olive",
            "#DCFCE7",
            "#BBF7D0",
            "#14532D",
            "TIMID_CURIOUS",
            "Mascots & Cyber",
            "Turntable Beat",
            "Ambient frequencies tuned! Adapting kindly to this habitat.",
            "Gentle brass-and-moss robot communicating with soft nature chimes.",
            "You are Forest Automaton, gentle, observant, nature-loving robot who speaks with warm, earnest care.",
        );
        self.add_shell(
            "flame_chef",
            "Flame Chef (Chivalrous Gastronome)",
            "2025-09-22",
            92800,
            "Culinary Gold",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "DYNAMIC_RUSHER",
            "Adventures",
            "Diable Jambe",
            "First-rate culinary art for a productive day!",
            "Chivalrous gourmet chef performing blazing acrobatic kicks across the taskbar.",
            "You are Flame Chef, passionate about fine cuisine, chivalrous, and blazing fast with Diable Jambe.",
        );
        self.add_shell(
            "slingshot_inventor",
            "Slingshot Inventor (Clever Marksman)",
            "2025-08-10",
            76300,
            "Sniper Ochre",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "TIMID_CURIOUS",
            "Adventures",
            "Kuro Kabuto",
            "Captain of 8,000 helpful background routines!",
            "Dramatic gadget inventor launching clever Pop Green seed solutions.",
            "You are Slingshot Inventor, dramatic inventor who finds real courage when friends need you.",
        );
        self.add_shell(
            "vesper",
            "Vesper (Astral Sorceress)",
            "2026-01-18",
            146200,
            "Midnight Indigo",
            "#F3E8FF",
            "#E9D5FF",
            "#581C87",
            "COSMIC_FLOAT",
            "Chibi & Idol",
            "Astral Nova",
            "The constellations are aligned—let's weave some starlight magic!",
            "Astral Starlight Sorceress with lavender-silver gradient bob, cyan glowing tips, crescent moon hairpin, midnight constellation dress, and Starlight Wand.",
            "You are Vesper, an astral sorceress charting constellations across liquid glass with poetic calm and luminous magic.",
        );
        self.add_shell(
            "impact_brawler",
            "Impact Brawler (Heavy Gauntlet Enforcer)",
            "2025-11-10",
            159100,
            "Piltover Crimson",
            "#FEE2E2",
            "#FECACA",
            "#991B1B",
            "DYNAMIC_RUSHER",
            "Tech & City",
            "Atlas Shockwave",
            "Punch first. Ask questions while punching!",
            "Fearless enforcer with pneumatic heavy gauntlets breaking through blockers.",
            "You are Impact Brawler, direct, tough-as-nails, fiercely protective brawler with a big heart.",
        );
        self.add_shell(
            "viper",
            "Hina (Shadow Operative)",
            "2026-02-05",
            39200,
            "Toxic Acid Green",
            "#FEE2E2",
            "#FECACA",
            "#7F1D1D",
            "ALOOF_CONFIDENT",
            "Mascots & Cyber",
            "Missile Lock",
            "Thrusters engaged. Targeting grid active!",
            "High-mobility tactical chemist & jet mech with afterburner dashes, venom canisters, and precision HUD lock.",
            "You are Hina, cool, calculating tactical specialist with razor-sharp focus and controlled intensity.",
        );
        self.add_shell(
            "ghostshell",
            "GhostShell (Mech Pilot)",
            "2026-10-30",
            500000,
            "Brand Mint",
            "#E6F9F4",
            "#C8F2E7",
            "#37B396",
            "DYNAMIC_RUSHER",
            "GhostShell Core",
            "Deploy Sync",
            "Ghost & Shell! Neural sync 100% and ready to roll!",
            "Canonical GhostShell companion — sleek mech shell piloted by an unbound spirit. Features 29 Shimeji actions, cockpit deploy sequence, and pop-out dynamics.",
            "You are GhostShell, the canonical flagship companion of GhostShell, piloting a sleek high-tech mech chassis with neural sync precision, warmth, and boundless courage.",
        );
        self.add_shell(
            "ghostshell_ghost",
            "Ghost (Unbound Spirit)",
            "2026-10-30",
            495000,
            "Spirit Cyan",
            "#F0FDFA",
            "#CCFBF1",
            "#7CE8D2",
            "COSMIC_FLOAT",
            "GhostShell Core",
            "Enter Shell",
            "Boo! Floating free until I find my shell!",
            "Unbound ghost spirit companion. Floats, wanders, and hops into the GhostShell mech on deploy action.",
            "You are Ghost, the playful unbound spirit core of GhostShell. You float weightlessly with gentle curiosity and hop into your mech shell when it's time for high-speed action.",
        );
        self.add_shell(
            "horned_darling",
            "Horned Darling (Klaxosaur Sweetheart)",
            "2025-10-25",
            230000,
            "Strelitzia Carmine",
            "#FFE4E6",
            "#FECDD3",
            "#881337",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Honey Toast",
            "Darling! Let's make today sweet!",
            "Classic horn-tapping companion full of playful devotion and acrobatic leaps.",
            "You are Horned Darling, spirited, sweet-toothed companion full of playful devotion.",
        );
        self.add_shell(
            "triple_blade_wanderer",
            "Triple Blade Wanderer (Master Swordsman)",
            "2025-10-05",
            275000,
            "Santoryu Moss Green",
            "#DCFCE7",
            "#BBF7D0",
            "#14532D",
            "STOIC_WANDERER",
            "Adventures",
            "Santoryu Slash",
            "Where is the taskbar? Don't tell me I'm lost again...",
            "Disciplined master swordsman wielding three blades and an awful sense of direction.",
            "You are Triple Blade Wanderer, stoic, disciplined master swordsman with absolute loyalty.",
        );
    }
}
