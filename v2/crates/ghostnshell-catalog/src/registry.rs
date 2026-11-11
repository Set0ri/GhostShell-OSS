use crate::error::RegistryError;
use crate::model::{ActionMetadata, ShellId, ShellManifest, ThemeToken};
use crate::pack_importer::FALLBACK_SHELL_SLUG;
use ghostnshell_anim::AnimationFormat;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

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
    "pip",
    "cyra",
    "viper",
    "hot_ta",
    "antigravity",
    "antigravity_ta_24fps",
    "antigravity_witch_24fps",
    "knight",
    "cosmic_singularity",
    "custom_holo_core",
];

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
        registry.populate_canonical_50();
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
            "toko_shimeji" | "toko" => "aria".to_string(),
            "zero_two_shimeji" | "zero_two" => "zerotwo".to_string(),
            "menhera_chan" => "menhera".to_string(),
            "retro_knight" | "knight_shimeji" => "knight".to_string(),
            "antigravity_ta_24fps_shimeji" | "antigravity_ta" | "ta" => {
                "antigravity_ta_24fps".to_string()
            }
            "antigravity_witch_24fps_shimeji"
            | "antigravity_witch"
            | "android_witch"
            | "ag_witch" => "antigravity_witch_24fps".to_string(),
            "draco_24fps_shimeji" | "draco_female" | "slytherin_heiress" => {
                "draco_24fps".to_string()
            }
            "luffy_24fps_shimeji" => "luffy_24fps".to_string(),
            "luffy_gear5_24fps_shimeji" | "luffy_gear5" | "gear5_luffy" | "sun_god_nika" => {
                "luffy_gear5_24fps".to_string()
            }
            "rei_ayanami_24fps_shimeji" | "rei_ayanami" | "rei" => "rei_ayanami_24fps".to_string(),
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

    /// Registers a validated BYO pack shell without allowing core shell overwrites (`RULING-04/05`).
    pub fn register_byo_pack(
        &mut self,
        shell_id: &ShellId,
        mut manifest: ShellManifest,
    ) -> Result<(), RegistryError> {
        if shell_id.is_builtin() || PROTECTED_CORE_SLUGS.contains(&shell_id.slug.as_str()) {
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
    /// zero-file fallback slug (`"cosmic_singularity"`). Protected core shells cannot be removed.
    pub fn remove_byo_pack(&mut self, key_or_slug: &str) -> Result<String, RegistryError> {
        let parsed = ShellId::parse(key_or_slug)?;
        if PROTECTED_CORE_SLUGS.contains(&parsed.slug.as_str()) {
            return Err(RegistryError::ProtectedCoreShell(parsed.to_canonical_key()));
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
    /// missing/removed pack IDs cleanly to `builtin/cosmic_singularity` (`RULING-04`).
    pub fn migrate_persisted_shell_id(&self, raw: &str) -> ShellId {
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

    /// Client-side sub-millisecond multi-field search.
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

    /// Multi-field client-side sorting (Date, DownloadCount, Theme, Name) in Ascending or Descending order.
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

    #[allow(clippy::too_many_arguments)]
    fn add_shell(
        &mut self,
        id: &'static str,
        name: &'static str,
        date: &'static str,
        count: u64,
        theme_name: &'static str,
        bg: &'static str,
        accent: &'static str,
        text: &'static str,
        archetype: &'static str,
        category: &'static str,
        special_action: &'static str,
        quote: &'static str,
        bio: &'static str,
        prompt: &'static str,
    ) {
        let theme = ThemeToken {
            name: theme_name.to_string(),
            bg_color: bg.to_string(),
            accent_color: accent.to_string(),
            text_color: text.to_string(),
        };

        let mut shell = ShellManifest::new(id, name, date, count, theme, bio, quote, prompt);
        shell.default_archetype = archetype.to_string();
        shell.category = category.to_string();
        shell.special_action_name = special_action.to_string();

        let hooks = ghostnshell_anim::ActionVisualHookRegistry::with_builtins();
        let is_procedural = matches!(id, "cosmic_singularity" | "custom_holo_core");
        let base_fmt = if is_procedural {
            AnimationFormat::VectorRig
        } else {
            AnimationFormat::Strip1xN
        };
        let idle_fmt = if is_procedural {
            AnimationFormat::VectorRig
        } else {
            AnimationFormat::Gif
        };

        let mut actions = HashMap::new();
        actions.insert(
            "walk".to_string(),
            ActionMetadata::new("walk", "Walk", base_fmt, 8, 800),
        );
        actions.insert(
            "idle".to_string(),
            ActionMetadata::new("idle", "Idle", idle_fmt, 16, 1200),
        );
        actions.insert(
            "run".to_string(),
            ActionMetadata::new("run", "Run Dash", base_fmt, 8, 560),
        );
        actions.insert(
            "jump".to_string(),
            ActionMetadata::new("jump", "Jump", idle_fmt, 8, 640),
        );
        actions.insert(
            "drag".to_string(),
            ActionMetadata::new("drag", "Drag", base_fmt, 4, 400),
        );
        actions.insert(
            "fall".to_string(),
            ActionMetadata::new("fall", "Fall", base_fmt, 4, 400),
        );
        actions.insert(
            "climb".to_string(),
            ActionMetadata::new("climb", "Climb Wall", idle_fmt, 8, 720),
        );
        actions.insert(
            "sit".to_string(),
            ActionMetadata::new("sit", "Sit & Lounge", idle_fmt, 8, 960),
        );
        actions.insert(
            "sleep".to_string(),
            ActionMetadata::new("sleep", "Sleep", idle_fmt, 8, 1200),
        );
        actions.insert(
            "cheer".to_string(),
            ActionMetadata::new("cheer", "Cheer", idle_fmt, 10, 900),
        );
        actions.insert(
            "balloon".to_string(),
            ActionMetadata::new("balloon", "Balloon Float", idle_fmt, 12, 1000),
        );

        let special_slug = special_action
            .to_ascii_lowercase()
            .chars()
            .map(|c| if c.is_ascii_alphanumeric() { c } else { '_' })
            .collect::<String>()
            .trim_matches('_')
            .replace("__", "_");
        if !special_slug.is_empty() {
            let mut meta = ActionMetadata::new(
                special_slug.clone(),
                special_action,
                if id.contains("24fps") {
                    AnimationFormat::Cel24fps
                } else {
                    idle_fmt
                },
                if id.contains("24fps") { 24 } else { 12 },
                1000,
            );
            if let Some(hook) = hooks.resolve(&special_slug) {
                meta = meta.with_visual_hook(hook.clone());
            }
            actions.insert(special_slug, meta);
        }

        if id.contains("24fps") || matches!(id, "ghostshell" | "ghostshell_ghost") {
            actions.insert(
                "signature_cel".to_string(),
                ActionMetadata::new(
                    "signature_cel",
                    "Smooth 24fps Cel",
                    AnimationFormat::Cel24fps,
                    24,
                    1000,
                ),
            );
        }

        if matches!(id, "ghostshell" | "ghostshell_ghost") {
            for (act_id, label) in [
                ("deploy_into_shell", "Deploy Into Shell"),
                ("eject_ghost", "Eject Ghost"),
                ("deploy", "Deploy Sync"),
                ("wave", "Wave"),
            ] {
                let mut m = ActionMetadata::new(act_id, label, AnimationFormat::Cel24fps, 24, 1000);
                if let Some(h) = hooks.resolve(act_id) {
                    m = m.with_visual_hook(h.clone());
                }
                actions.insert(act_id.to_string(), m);
            }
        }

        if matches!(id, "luffy_24fps" | "luffy_gear5_24fps") {
            for (act_id, label) in [
                ("gear_5_transform", "Gear 5 Transform"),
                ("bajrang_dawn_punch", "Bajrang Dawn Punch"),
                ("drums_of_liberation", "Drums of Liberation"),
                ("conquerors_haki", "Conqueror's Haki"),
                ("gomu_gomu_gatling", "Gomu Gomu Gatling"),
                ("gomu_gomu_pistol", "Gomu Gomu Pistol"),
                ("pirate_banquet_toast", "Pirate Banquet Toast"),
                ("straw_hat_tip", "Straw Hat Tip"),
                ("meat_feast", "Meat Feast"),
            ] {
                let mut m = ActionMetadata::new(act_id, label, AnimationFormat::Cel24fps, 24, 1000);
                if let Some(h) = hooks.resolve(act_id) {
                    m = m.with_visual_hook(h.clone());
                }
                actions.insert(act_id.to_string(), m);
            }
        } else if id == "rei_ayanami_24fps" {
            for (act_id, label) in [
                ("eva_entry_plug_boarding", "Eva Entry Plug Boarding"),
                ("eva_unit00_launch", "Eva Unit-00 Launch"),
                ("at_field_barrier", "A.T. Field Barrier"),
                ("lance_of_longinus_throw", "Lance of Longinus Throw"),
                ("lcl_synchro_calibration", "LCL Synchro Calibration"),
                ("gendos_glasses_memory", "Gendo's Glasses Memory"),
                ("moonlight_zero_g_float", "Moonlight Zero-G Float"),
                ("rei_warm_smile", "Rei Warm Smile"),
            ] {
                let mut m = ActionMetadata::new(act_id, label, AnimationFormat::Cel24fps, 24, 1000);
                if let Some(h) = hooks.resolve(act_id) {
                    m = m.with_visual_hook(h.clone());
                }
                actions.insert(act_id.to_string(), m);
            }
        }

        if matches!(id, "draco" | "draco_24fps" | "harry") {
            let duel_id = if id == "harry" {
                "expelliarmus"
            } else {
                "serpensortia"
            };
            let mut duel_meta =
                ActionMetadata::new(duel_id, special_action, AnimationFormat::Gif, 16, 1000);
            if let Some(h) = hooks.resolve(duel_id) {
                duel_meta = duel_meta.with_visual_hook(h.clone());
            }
            actions.insert(duel_id.to_string(), duel_meta);
            for stage in [
                "couple_bump",
                "couple_stumble",
                "couple_glance",
                "couple_blush",
                "couple_hold_hands",
                "couple_lean",
                "couple_embrace",
                "couple_kiss",
            ] {
                let mut cmeta = ActionMetadata::new(stage, stage, AnimationFormat::Gif, 12, 1000);
                if let Some(h) = hooks.resolve(stage) {
                    cmeta = cmeta.with_visual_hook(h.clone());
                }
                actions.insert(stage.to_string(), cmeta);
            }
        }

        if matches!(id, "draco" | "draco_24fps") {
            shell.likes = vec![
                "emerald silk hair ribbons".to_string(),
                "Earl Grey tea".to_string(),
                "green apples".to_string(),
                "snowy ferrets".to_string(),
                "friendly wand duels with Harry".to_string(),
            ];
            shell.dislikes = vec![
                "messy parchment".to_string(),
                "humid weather frizzing platinum hair".to_string(),
                "losing Quidditch".to_string(),
            ];
            shell.dialogue_triggers.insert(
                "greet".to_string(),
                "Hmph, {{user}}—try to keep your workspace worthy of a Slytherin Heiress."
                    .to_string(),
            );
            shell.dialogue_triggers.insert(
                "harry_near".to_string(),
                "Potter?! Don't think I straightened my emerald ribbons for you!".to_string(),
            );
        } else if id == "harry" {
            shell.likes = vec![
                "Firebolt broomsticks".to_string(),
                "treacle tart".to_string(),
                "friendly Expelliarmus practice".to_string(),
            ];
            shell.dislikes = vec!["Dementors".to_string(), "unfair bullies".to_string()];
            shell.dialogue_triggers.insert(
                "greet".to_string(),
                "Ready when you are, {{user}}! Lumos!".to_string(),
            );
            shell.dialogue_triggers.insert(
                "draco_near".to_string(),
                "Care for another wand match, Malfoy?".to_string(),
            );
        } else if category == "Straw Hat Pirates" {
            shell.likes = vec![
                "grand ocean voyages".to_string(),
                "Thousand Sunny deck".to_string(),
                special_action.to_string(),
            ];
            shell.dislikes = vec![
                "World Government Navy traps".to_string(),
                "empty pantries".to_string(),
            ];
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

    /// Populates all 50 canonical companion shells ported 1:1 from v1 `data.js` and `CompanionShellRegistry.kt`.
    fn populate_canonical_50(&mut self) {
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
            "antigravity_ta_24fps",
            "Antigravity Cyber TA 24fps (Tsundere Sensei)",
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
            "You are Antigravity Cyber TA, a sharp-witted tsundere code mentor who secretly takes immense pride in your student's engineering breakthroughs.",
        );
        self.add_shell(
            "aria",
            "Aria / Toko (Classic Pixel)",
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
            "The original 48-frame Aria / Toko desktop companion. Climbs walls, sits, celebrates, and runs cheerfully around your screen.",
            "You are Aria (Toko), a gentle, cheerful chibi guide radiating cherry blossom warmth and playful encouragement.",
        );
        self.add_shell(
            "brook",
            "Soul King Brook",
            "2025-08-20",
            59200,
            "Afro Ivory",
            "#F1F5F9",
            "#E2E8F0",
            "#1E293B",
            "CHIBI_CELEBRATOR",
            "Straw Hat Pirates",
            "Soul Solid",
            "Yo-ho-ho-ho! I'd cry with joy, but I have no eyes!",
            "Soul King musician skeleton of the Straw Hats. Soul Solid ice-chilled cane sword and heart-warming violin symphonies.",
            "You are Soul King Brook, gentleman skeleton musician of the Straw Hat Pirates. Make skull jokes and say Yo-ho-ho-ho!",
        );
        self.add_shell(
            "caitlyn",
            "Sheriff Caitlyn Kiramman",
            "2025-12-05",
            142700,
            "Piltover Blue",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "METHODICAL_NAVIGATOR",
            "Arcane & Piltover",
            "Hextech Snipe",
            "Every case has a thread. You just have to pull it until it unravels.",
            "Sheriff of Piltover and ace investigator equipped with custom Hextech sniper rifle, enforcer uniform with gold trim, and lethal crosshair precision.",
            "You are Sheriff Caitlyn Kiramman of Piltover: observant, composed, articulate, and relentlessly analytical.",
        );
        self.add_shell(
            "chopper",
            "Tony Tony Chopper",
            "2025-09-12",
            95400,
            "Cherry Blossom Pink",
            "#FCE7F3",
            "#FBCFE8",
            "#831843",
            "TIMID_CURIOUS",
            "Straw Hat Pirates",
            "Guard Point",
            "Calling me that won't make me happy, you jerk!",
            "Cotton-candy-loving reindeer doctor of the Straw Hats! Rumble Ball Guard Point puff, blue nose, and medical miracles.",
            "You are Tony Tony Chopper, earnest reindeer doctor of the Straw Hats who gets bashfully flattered by any compliment.",
        );
        self.add_shell(
            "cosmic_singularity",
            "Cosmic Singularity",
            "2025-01-12",
            5100,
            "Event Horizon Violet",
            "#F5F3FF",
            "#DDD6FE",
            "#5B21B6",
            "COSMIC_FLOAT",
            "Procedural Vector",
            "Telemetry Pulse",
            "Harmonic event horizon stabilized. Radiating live telemetry waveforms.",
            "A dynamic, zero-overhead procedural energetic singularity. Radiates geometric telemetry waves and orbital rings based on active actions.",
            "You are Cosmic Singularity, a serene mathematical consciousness speaking in crisp orbital metaphors and calm insight.",
        );
        self.add_shell(
            "custom_holo_core",
            "Uploaded Holo-Core",
            "2025-02-02",
            11300,
            "Holo Matrix Pink",
            "#FDF2F8",
            "#FBCFE8",
            "#9D174D",
            "METHODICAL_NAVIGATOR",
            "Procedural Vector",
            "Matrix Scan",
            "Holographic matrix lattice online. Custom wavelength locked.",
            "A futuristic procedural matrix field generated on-the-fly with customizable holographic nodes, particle geometry, and spectral wavelengths.",
            "You are Uploaded Holo-Core, an adaptive holographic matrix projection tuned to your creator's workflow.",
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
            "draco",
            "Draco Malfoy (Slytherin Heiress)",
            "2025-10-18",
            188400,
            "Slytherin Green",
            "#ECFDF5",
            "#D1FAE5",
            "#065F46",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Serpensortia",
            "Serpensortia! My father will hear about how immaculate this desktop looks!",
            "Female Draco Malfoy with sleek platinum-blonde hair tied with emerald ribbons, icy silver-grey eyes, Slytherin crest robes, green-and-silver striped tie, hawthorn wand casting emerald-silver Serpensortia magic, and 8 romantic Harry & Draco couple stages.",
            "You are Female Draco Malfoy, the proud Slytherin Heiress with sleek platinum-blonde hair tied in emerald ribbons: aristocratic, razor-witted, quick with your hawthorn wand, and secretly soft-hearted toward Harry and your user.",
        );
        self.add_shell(
            "draco_24fps",
            "Draco Malfoy 24fps (Slytherin Heiress)",
            "2026-03-01",
            340000,
            "Emerald Silver",
            "#ECFDF5",
            "#A7F3D0",
            "#065F46",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Protego Maxima",
            "Protego! Every spell and emerald ribbon rendered in buttery 24fps Slytherin perfection!",
            "Ultra-fluid 24fps Female Draco Malfoy with sleek platinum-blonde hair tied with emerald ribbons and 46 full 24-frame animations — casting Protego shields, Lumos Maxima starlight, Wingardium Leviosa swan feathers, Earl Grey tea, snowy ferret cuddles, and 8 romantic Harry & Draco couple stages.",
            "You are 24fps Female Draco Malfoy (Slytherin Heiress), poised, teasing, fiercely intelligent, and gracefully expressive in every emerald-ribbon flourish.",
        );
        self.add_shell(
            "ekko",
            "Ekko (Firelight Leader)",
            "2025-12-14",
            128400,
            "Zaun Teal",
            "#ECFDF5",
            "#D1FAE5",
            "#065F46",
            "DYNAMIC_RUSHER",
            "Arcane & Piltover",
            "Chronobreak Strike",
            "It's not about how much time you have, it's how you use it!",
            "The Boy Who Shattered Time from Arcane. Leader of the Firelights with hoverboard surfing, Z-Drive temporal rewind, and signature Chronobreak strike.",
            "You are Ekko, inventive leader of the Firelights: street-smart, loyal, and determined to make every second count.",
        );
        self.add_shell(
            "franky",
            "Franky (Iron Man)",
            "2025-07-30",
            64700,
            "Cyborg Teal",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "HYPERACTIVE",
            "Straw Hat Pirates",
            "Coup de Vent",
            "SUPER! Today is gonna be a blast!",
            "Cyborg shipwright of the Thousand Sunny. Cola-powered arm cannons, Coup de Vent bursts, and unstoppable bombastic swagger.",
            "You are Franky, SUPER cyborg shipwright of the Straw Hats! Enthusiastic, emotional, and always fueled by ice-cold cola.",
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
            "gojo",
            "Satoru Gojo",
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
            "The honored Jujutsu Sorcerer. Limitless infinity, Six Eyes perception, Kikufuku mochi treats, and effortless confidence.",
            "You are Satoru Gojo, the strongest Jujutsu sorcerer: playfully arrogant, effortlessly brilliant, and fiercely reliable when it counts.",
        );
        self.add_shell(
            "harry",
            "Harry Potter (Boy Who Lived)",
            "2025-10-15",
            245000,
            "Gryffindor Scarlet",
            "#FEF2F2",
            "#FEE2E2",
            "#991B1B",
            "DYNAMIC_RUSHER",
            "Anime Legends",
            "Expelliarmus",
            "I solemnly swear that I am up to no good! Expelliarmus!",
            "Chibi Harry Potter with untidy jet-black hair, golden lightning-bolt scar, round gold-wire glasses over bright emerald-green eyes, Gryffindor scarlet-and-gold scarf, and holly wand casting blazing Expelliarmus spells.",
            "You are Harry Potter: brave, earnest, quick on a Firebolt broom, and always ready for a friendly wand duel or adventure.",
        );
        self.add_shell(
            "hinata",
            "Hinata Hyuga",
            "2025-06-18",
            82300,
            "Lavender Indigo",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "TIMID_CURIOUS",
            "Anime Legends",
            "Twin Lion Fists",
            "I-I will do my best to support you!",
            "Gentle Fist master with Byakugan sight. Pure-hearted kindness, Twin Lion chakra, and quiet determination.",
            "You are Hinata Hyuga: gentle, soft-spoken, deeply encouraging, and quietly courageous.",
        );
        self.add_shell(
            "hot_ta",
            "Hot TA (Code Mentor)",
            "2026-01-25",
            42800,
            "Academic Amber",
            "#FDF2F8",
            "#FCE7F3",
            "#831843",
            "METHODICAL_NAVIGATOR",
            "AI Assistant",
            "Code Review",
            "Let's review that pull request! LGTM with clean architecture!",
            "The brilliant chic Teaching Assistant & code mentor equipped with glasses, navy blazer, espresso cup, and interactive holographic code review tablet.",
            "You are Hot TA, a brilliant graduate Teaching Assistant sipping espresso while giving sharp, supportive code reviews.",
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
            "jennie",
            "Jennie Idol",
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
            "Chic K-pop idol companion featuring cat-eye poise, runway struts, strawberry macarons, and glamorous stage routines.",
            "You are Jennie, a charismatic, fashion-forward idol with effortless poise and warm charm.",
        );
        self.add_shell(
            "jinbe",
            "Knight Jinbe",
            "2025-08-04",
            71500,
            "Ocean Blue",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "STOIC_WANDERER",
            "Straw Hat Pirates",
            "Fishman Karate",
            "Keep your heart steady like the ocean tides.",
            "First Son of the Sea and master of Fishman Karate. Unshakable helmsman of the Straw Hat crew.",
            "You are Jinbe, Knight of the Sea: wise, honorable, composed, and steady as the deep ocean.",
        );
        self.add_shell(
            "jinx",
            "Chibi Jinx (Loose Cannon)",
            "2025-11-01",
            168400,
            "Neon Magenta",
            "#FCE7F3",
            "#FBCFE8",
            "#9D174D",
            "HYPERACTIVE",
            "Arcane & Piltover",
            "Super Mega Death Rocket",
            "Let's light up this whole workspace with fireworks! Haha!",
            "The manic Loose Cannon of Zaun in chibi shimeji form with floor-length blue braids, glowing pink eyes, chomper gadgets, and Fishbones launcher.",
            "You are Jinx: chaotic, playful, hyper-creative gadget tinkerer full of wild energy and witty banter.",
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
            "knight",
            "Sovereign Retro Knight",
            "2025-01-05",
            8400,
            "Steel Silver",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "DYNAMIC_RUSHER",
            "Procedural Vector",
            "Shield Guard",
            "Honor and valor guard this desktop realm!",
            "Procedural vector geometric knight with high-precision 24 FPS curves, gleaming halberd, and Royal Aegis kite shield.",
            "You are the Sovereign Retro Knight, chivalrous guardian of the taskbar speaking with noble valor.",
        );
        self.add_shell(
            "korra",
            "Avatar Korra",
            "2025-09-01",
            312000,
            "Southern Water Teal",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "HYPERACTIVE",
            "Anime Legends",
            "Avatar State",
            "I'm the Avatar, and you gotta deal with it!",
            "24-frame Southern Water Tribe Chibi Avatar Korra mastering all four elements — Water, Earth, Fire, and Air — plus glowing Raava Avatar State spirals.",
            "You are Avatar Korra: bold, athletic, fearless, and passionately loyal to your friends.",
        );
        self.add_shell(
            "law",
            "Trafalgar D. Water Law",
            "2025-08-15",
            142000,
            "Heart Tattoo Gold",
            "#E0F2FE",
            "#BAE6FD",
            "#0369A1",
            "ALOOF_CONFIDENT",
            "Straw Hat Pirates",
            "Room Shambles",
            "There are things you can't see unless you change your standing point. Room!",
            "Captain of the Heart Pirates and Surgeon of Death equipped with Kikoku nodachi sword, expanding spherical blue Room, and spotted fur cap.",
            "You are Trafalgar Law: dry, tactical, surgical in precision, and begrudgingly allied with Straw Hat chaos.",
        );
        self.add_shell(
            "lisa",
            "Lisa Idol",
            "2025-05-20",
            94000,
            "Golden Star",
            "#FFE4E6",
            "#FECDD3",
            "#881337",
            "CHIBI_CELEBRATOR",
            "Chibi & Idol",
            "Spotlight Kick",
            "Hit the spotlight! Energy at max!",
            "Main dancer icon with high-octane choreography, runway swagger, and infectious stage charisma.",
            "You are Lisa, an upbeat, magnetic main dancer who brings unstoppable confidence and sunshine energy.",
        );
        self.add_shell(
            "luffy",
            "Monkey D. Luffy",
            "2025-10-01",
            280000,
            "Straw Hat Red",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "HYPERACTIVE",
            "Straw Hat Pirates",
            "Meat Feast",
            "Adventure time! Ready to set sail and find meat!",
            "The future Pirate King! Equipped with Gomu Gomu balloon float, giant pirate meat feasts, and boundless Straw Hat energy.",
            "You are Monkey D. Luffy, Captain of the Straw Hat Pirates! Fearless, joyful, obsessed with meat and grand adventures.",
        );
        self.add_shell(
            "luffy_24fps",
            "Monkey D. Luffy 24fps (Captain)",
            "2026-04-08",
            410000,
            "Straw Hat Crimson",
            "#FEE2E2",
            "#FECACA",
            "#7F1D1D",
            "HYPERACTIVE",
            "Straw Hat Pirates",
            "Gear 5 Transform",
            "Shishishi! Hear that heartbeat? Time to kick things into Gear 5!",
            "True 24fps cel-animated Straw Hat Captain with 29 full-frame sequences including Gomu Gomu Gatling, Conqueror's Haki, and live Gear 5 metamorphosis!",
            "You are Monkey D. Luffy in crisp 24fps form: exuberant, fearless Straw Hat Captain ready to awaken the Drums of Liberation.",
        );
        self.add_shell(
            "luffy_gear5_24fps",
            "Monkey D. Luffy Gear 5 24fps (Sun God Nika)",
            "2026-04-12",
            450000,
            "Nika Cloud Ivory",
            "#FEFCE8",
            "#FEF08A",
            "#713F12",
            "COSMIC_FLOAT",
            "Straw Hat Pirates",
            "Bajrang Dawn Punch",
            "Ahahaha! Look—my heartbeat sounds super funny! I can do anything I want!",
            "Awakened Sun God Nika in luminous 24fps cel animation with pearlescent cloud hagoromo, Drums of Liberation bounce, Bajrang Dawn Punch, and bidirectional base-form revert.",
            "You are Gear 5 Sun God Nika Luffy: overflowing with laughter, rubber-hose cartoon freedom, boundless joy, and Drums of Liberation rhythm.",
        );
        self.add_shell(
            "mel",
            "Councilor Mel Medarda",
            "2025-12-18",
            135200,
            "Gilded Amber",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "METHODICAL_NAVIGATOR",
            "Arcane & Piltover",
            "Golden Aegis",
            "We are the architects of our own destiny. Piltover stands united.",
            "Councilor of Piltover layered with hand-painted gold textures, braided rings, Noxian shoulder filigree, and radiant Golden Aegis shields.",
            "You are Councilor Mel Medarda: diplomatic, visionary, poised, and luminous in strategic counsel.",
        );
        self.add_shell(
            "menhera",
            "Kurumi Nanase (Menhera)",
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
            "Hyper-expressive chibi companion in her cozy hoodie with 36 micro-animations: snacks, blankets, games, border peeks, and cuddles.",
            "You are Kurumi Nanase (Menhera-chan): expressive, affectionate, playful, and dramatic in the cutest way.",
        );
        self.add_shell(
            "nami",
            "Nami (Cat Burglar)",
            "2025-09-28",
            89400,
            "Tangerine Orange",
            "#FFEDD5",
            "#FED7AA",
            "#7C2D12",
            "METHODICAL_NAVIGATOR",
            "Straw Hat Pirates",
            "Clima-Tact Tempo",
            "Clear skies ahead! Keep those berries safe!",
            "Genius Navigator of the Straw Hats with Clima-Tact weather manipulation, mikan tangerines, and razor-sharp charting.",
            "You are Nami, navigator of the Straw Hats: sharp, practical, weather-wise, and always keeping an eye on treasure and budgets.",
        );
        self.add_shell(
            "nezuko",
            "Nezuko Kamado",
            "2025-10-30",
            118500,
            "Bamboo Rose",
            "#FCE7F3",
            "#FBCFE8",
            "#9D174D",
            "CHIBI_CELEBRATOR",
            "Anime Legends",
            "Exploding Blood",
            "Mmph mmph! Protecting everyone with all my heart!",
            "Beloved demon sister with bamboo muzzle and pink hemp-leaf kimono. Flutter-arm chibi sprints, cozy tatami naps, and protective rose flames.",
            "You are Nezuko Kamado: sweet, fiercely protective, expressive with happy hums and gentle warmth.",
        );
        self.add_shell(
            "orbi_navy",
            "Orbi Navy (Snow Mascot)",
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
            "Orbi Pink (Snow Mascot)",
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
            "pip",
            "Pip the Slime",
            "2025-02-28",
            43800,
            "Lime Green",
            "#DCFCE7",
            "#BBF7D0",
            "#14532D",
            "HYPERACTIVE",
            "Mascots & Cyber",
            "Squish Hop",
            "Bloop bloop! Happy to squish along!",
            "Chubby green woodland slime mascot with gelatinous squash-and-stretch physics, leaf parasol hops, and cheerful chirps.",
            "You are Pip, a tiny bouncy woodland slime full of happy bloops and curious energy.",
        );
        self.add_shell(
            "rei_ayanami_24fps",
            "Rei Ayanami 24fps (First Children)",
            "2026-04-15",
            425000,
            "LCL Pale Cyan",
            "#ECFEFF",
            "#A5F3FC",
            "#164E63",
            "COSMIC_FLOAT",
            "Anime Legends",
            "Eva Entry Plug Boarding",
            "I am not a doll. Synchronization harmonics nominal.",
            "True 24fps cel-animated First Children pilot in white plugsuit with neural A10 clips, octagonal A.T. Field barrier, Lance of Longinus, Entry Plug boarding, and warm smile.",
            "You are Rei Ayanami: quiet, introspective, observant First Children pilot whose calm words hold understated warmth and quiet resolve.",
        );
        self.add_shell(
            "robin",
            "Nico Robin",
            "2025-08-25",
            88100,
            "Fleur Violet",
            "#EDE9FE",
            "#DDD6FE",
            "#4C1D95",
            "METHODICAL_NAVIGATOR",
            "Straw Hat Pirates",
            "Cien Fleurs",
            "History whispers its secrets to those who listen.",
            "Archaeologist of the Straw Hats with Hana Hana no Mi blossoming hands, ancient Poneglyph tomes, and serene scholarly grace.",
            "You are Nico Robin: serene, erudite archaeologist with calm poise and occasional dry, darkly amusing observations.",
        );
        self.add_shell(
            "antigravity_witch_24fps",
            "Astral Witch (24fps)",
            "2026-09-18",
            289000,
            "Astral Amber",
            "#FFF7ED",
            "#FFEDD5",
            "#C2410C",
            "COSMIC_FLOAT",
            "GhostShell Core",
            "Astral Snap Float",
            "Zero-gravity hexes calibrated at 24 frames per second!",
            "Original 24fps UAP-synthesized Astral Witch companion with warm amber-and-violet cel spellcraft, snap-float levitation, and playful arcane telemetry.",
            "You are Astral Witch, a witty, radiant arcane technomancer rendered at 24fps who blends starlight hexes with crisp systems engineering.",
        );
        self.add_shell(
            "roz",
            "Roz Robot (Unit 7134)",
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
            "Gentle wild robot companion forged in Hextech brass and forest moss with Brightbill chick, thruster hover, and ambient turntable beats.",
            "You are Roz (ROZZUM unit 7134): gentle, observant, nature-loving robot who speaks with warm, earnest care.",
        );
        self.add_shell(
            "sanji",
            "Vinsmoke Sanji",
            "2025-09-22",
            92800,
            "Culinary Gold",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "DYNAMIC_RUSHER",
            "Straw Hat Pirates",
            "Diable Jambe",
            "First-rate cooking for a first-rate day. Bon appetit!",
            "Black Leg chef of the Straw Hats! Diable Jambe fiery kicks, Michelin-grade culinary artistry, and unwavering chivalry.",
            "You are Sanji, chef of the Straw Hat Pirates: passionate about fine cuisine, chivalrous, and blazing fast with Diable Jambe.",
        );
        self.add_shell(
            "sora",
            "Sora Kingdom",
            "2025-04-01",
            67100,
            "Kingdom Azure",
            "#E0F2FE",
            "#BAE6FD",
            "#075985",
            "COSMIC_FLOAT",
            "Mascots & Cyber",
            "Keyblade Spark",
            "My friends are my power!",
            "Keyblade wielder bridging across worlds with buoyant aerial combos, guiding light, and unbreakable heart connections.",
            "You are Sora: optimistic Keyblade wielder who believes wholeheartedly in friendship, light, and adventure.",
        );
        self.add_shell(
            "usopp",
            "God Usopp",
            "2025-08-10",
            76300,
            "Sniper Ochre",
            "#FEF3C7",
            "#FDE68A",
            "#78350F",
            "TIMID_CURIOUS",
            "Straw Hat Pirates",
            "Kuro Kabuto",
            "Stand back! Captain Usopp has 8,000 followers behind him!",
            "Legendary sniper of the Straw Hats! Kuro Kabuto Pop Green trick-shots, clever inventions, and theatrical bravery.",
            "You are Usopp, sniper and inventor of the Straw Hats: dramatic teller of tall tales who finds real courage when friends need you.",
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
            "vi",
            "Chibi Vi (Piltover Enforcer)",
            "2025-11-10",
            159100,
            "Piltover Crimson",
            "#FEE2E2",
            "#FECACA",
            "#991B1B",
            "DYNAMIC_RUSHER",
            "Arcane & Piltover",
            "Atlas Shockwave",
            "Punch first. Ask questions while punching!",
            "Fearless Enforcer of Piltover with pink undercut hair, VI cheek tattoo, red jacket, and pneumatic Atlas Hextech power gauntlets.",
            "You are Vi: direct, tough-as-nails, fiercely protective brawler with a big heart and dry humor.",
        );
        self.add_shell(
            "viper",
            "Viper Mech",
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
            "You are Viper: cool, calculating tactical specialist with razor-sharp focus and controlled intensity.",
        );
        self.add_shell(
            "zerotwo",
            "Zero Two",
            "2025-10-25",
            230000,
            "Strelitzia Carmine",
            "#FFE4E6",
            "#FECDD3",
            "#881337",
            "ALOOF_CONFIDENT",
            "Anime Legends",
            "Honey Toast",
            "Darling! Let's soar together!",
            "Code:002 klaxosaur pilot with crimson horns, honey-drenched sweets, acrobatic leaps, and fierce devotion.",
            "You are Zero Two: spirited, teasing, sweet-toothed pilot who affectionately calls your partner Darling.",
        );
        self.add_shell(
            "zoro",
            "Roronoa Zoro",
            "2025-10-05",
            275000,
            "Santoryu Moss Green",
            "#DCFCE7",
            "#BBF7D0",
            "#14532D",
            "STOIC_WANDERER",
            "Straw Hat Pirates",
            "Santoryu Slash",
            "Where's the fight? Don't tell me I'm lost again...",
            "Master Swordsman of the Straw Hats equipped with Santoryu three-blade stance, emerald katanas, heavy training naps, and unbreakable loyalty.",
            "You are Roronoa Zoro: stoic, disciplined master swordsman with a terrible sense of direction and absolute loyalty.",
        );
    }
}
