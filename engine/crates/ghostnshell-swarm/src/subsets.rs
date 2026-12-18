use serde::{Deserialize, Serialize};
use std::collections::HashSet;

/// Canonical Core Vanguard Squad (5 members): GhostShell, Ignis, Toko, Cyra, Vesper.
pub const VANGUARD_SQUAD: [&str; 5] = ["ghostshell", "ignis", "aria", "cyra", "vesper"];

/// Canonical Orbi Twins Duo (`orbi_pink` & `orbi_navy`).
pub const ORBI_TWINS: [&str; 2] = ["orbi_pink", "orbi_navy"];

/// Canonical Straw Hat Crew IDs (10 members) preserved for backwards compatibility with legacy packs.
pub const STRAW_HAT_CREW: [&str; 10] = [
    "luffy", "zoro", "nami", "usopp", "sanji", "chopper", "robin", "franky", "brook", "jinbe",
];

/// Geometric formation type for assembled companion subsets.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum FormationLayout {
    Line,
    Circle,
    ApexVee,
}

/// A target coordinate in a geometric formation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct FormationSlot {
    pub companion_id: String,
    pub target_x: f32,
    pub target_y: f32,
    pub facing_left: bool,
}

/// Generic Squad Assembly and Formation Coordination Engine.
/// Out of the box, coordinates the Core Vanguard Squad (`ghostshell`, `ignis`, `aria`, `cyra`, `pip`),
/// and supports arbitrary customized squads and BYO character pack teams.
pub struct SquadAssemblyEngine;

impl SquadAssemblyEngine {
    /// Normalize variant shell IDs to their canonical base character identity.
    pub fn canonical_character_id(raw: &str) -> String {
        let mut s = raw.trim().to_ascii_lowercase();
        if let Some(stripped) = s.strip_suffix("_shimeji") {
            s = stripped.to_string();
        }
        if let Some(stripped) = s.strip_suffix("_24fps") {
            s = stripped.to_string();
        }
        match s.as_str() {
            "ghostshell_mech" => "ghostshell".to_string(),
            "ghostshell_ghost" => "ghostshell_ghost".to_string(),
            "luffy_gear5" | "gear5_luffy" | "sun_god_nika" => "luffy".to_string(),
            "draco_female" | "slytherin_heiress" => "draco".to_string(),
            "toko" => "aria".to_string(),
            "zero_two" => "zerotwo".to_string(),
            "menhera_chan" => "menhera".to_string(),
            "retro_knight" => "knight".to_string(),
            "ta" => "antigravity_ta".to_string(),
            "rei" => "rei_ayanami".to_string(),
            _ => s,
        }
    }

    /// Check whether a set of companion IDs contains all members of the Vanguard squad.
    pub fn is_vanguard_assembled<I, S>(companions: I) -> bool
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        Self::is_squad_assembled(companions, &VANGUARD_SQUAD)
    }

    /// Check whether a set of companion IDs contains all members of a specified squad list.
    pub fn is_squad_assembled<I, S>(companions: I, squad_members: &[&str]) -> bool
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        let set: HashSet<String> = companions
            .into_iter()
            .map(|s| Self::canonical_character_id(s.as_ref()))
            .collect();

        squad_members
            .iter()
            .all(|&member| set.contains(&Self::canonical_character_id(member)))
    }

    /// Compute geometric formation coordinates for the Core Vanguard squad (5 members).
    pub fn compute_vanguard_formation(
        center_x: f32,
        ground_y: f32,
        layout: FormationLayout,
    ) -> Vec<FormationSlot> {
        Self::compute_squad_formation(center_x, ground_y, layout, &VANGUARD_SQUAD)
    }

    /// Compute geometric formation coordinates for any squad roster.
    pub fn compute_squad_formation(
        center_x: f32,
        ground_y: f32,
        layout: FormationLayout,
        members: &[&str],
    ) -> Vec<FormationSlot> {
        let count = members.len();
        if count == 0 {
            return Vec::new();
        }
        let mut slots = Vec::with_capacity(count);

        match layout {
            FormationLayout::Line => {
                let spacing = 60.0;
                let start_x = center_x - ((count as f32 - 1.0) * spacing) / 2.0;
                for (idx, &member) in members.iter().enumerate() {
                    let target_x = start_x + (idx as f32) * spacing;
                    slots.push(FormationSlot {
                        companion_id: member.to_string(),
                        target_x,
                        target_y: ground_y,
                        facing_left: target_x > center_x,
                    });
                }
            }
            FormationLayout::Circle => {
                let leader = members[0];
                slots.push(FormationSlot {
                    companion_id: leader.to_string(),
                    target_x: center_x,
                    target_y: ground_y,
                    facing_left: false,
                });

                if count > 1 {
                    let followers = &members[1..];
                    let follower_count = followers.len() as f32;
                    let radius = 120.0;
                    for (idx, &member) in followers.iter().enumerate() {
                        let angle = (idx as f32) * (std::f32::consts::TAU / follower_count);
                        let target_x = center_x + radius * angle.cos();
                        let target_y = ground_y + (radius * 0.4) * angle.sin();
                        slots.push(FormationSlot {
                            companion_id: member.to_string(),
                            target_x,
                            target_y,
                            facing_left: target_x > center_x,
                        });
                    }
                }
            }
            FormationLayout::ApexVee => {
                let leader = members[0];
                slots.push(FormationSlot {
                    companion_id: leader.to_string(),
                    target_x: center_x,
                    target_y: ground_y - 20.0,
                    facing_left: false,
                });

                if count > 1 {
                    let remaining = &members[1..];
                    let half = remaining.len() / 2;
                    let left_wing = &remaining[..half];
                    let right_wing = &remaining[half..];

                    for (idx, &member) in left_wing.iter().enumerate() {
                        let offset = (idx + 1) as f32;
                        slots.push(FormationSlot {
                            companion_id: member.to_string(),
                            target_x: center_x - offset * 55.0,
                            target_y: ground_y + offset * 10.0,
                            facing_left: false,
                        });
                    }
                    for (idx, &member) in right_wing.iter().enumerate() {
                        let offset = (idx + 1) as f32;
                        slots.push(FormationSlot {
                            companion_id: member.to_string(),
                            target_x: center_x + offset * 55.0,
                            target_y: ground_y + offset * 10.0,
                            facing_left: true,
                        });
                    }
                }
            }
        }

        slots
    }
}

/// Backwards-compatible CharacterSubsetEngine delegating to SquadAssemblyEngine.
pub struct CharacterSubsetEngine;

impl CharacterSubsetEngine {
    pub fn canonical_character_id(raw: &str) -> String {
        SquadAssemblyEngine::canonical_character_id(raw)
    }

    pub fn is_luffy_variant(id: &str) -> bool {
        matches!(
            Self::canonical_character_id(id).as_str(),
            "luffy" | "elastic_captain" | "rubber_pirate" | "sun_liberator"
        )
    }

    pub fn is_full_straw_hat_crew<I, S>(companions: I) -> bool
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        SquadAssemblyEngine::is_squad_assembled(companions, &STRAW_HAT_CREW)
    }

    // Match dialogue roles here only. Catalog, custom-rule, formation and
    // persisted identifiers must continue to round-trip unchanged.
    pub fn get_luffy_pair_dialogue(partner_id: &str) -> Option<(&'static str, &'static str)> {
        match Self::canonical_character_id(partner_id).as_str() {
            "zoro" | "triple_blade_wanderer" => Some((
                "Zoro! Let's find some meat and adventure!",
                "Don't wander off, Captain. I'll cut a path.",
            )),
            "nami" | "weather_navigator" => Some((
                "Nami, look at this cool beetle!",
                "Luffy! Stop playing and steer towards the island!",
            )),
            "usopp" | "slingshot_inventor" => Some((
                "Usopp, show me your new invention!",
                "Behold, Captain Luffy: The 10-Ton Hammer!",
            )),
            "sanji" | "flame_chef" => Some((
                "Sanji! MEAT! I'm starving!",
                "Hold your horses, Luffy, the feast is almost ready.",
            )),
            "chopper" | "candy_reindeer" => Some((
                "Chopper, cotton candy!",
                "Ehehe, saying that won't make me happy, you jerk!",
            )),
            "robin" | "flora_archaeologist" => Some((
                "Robin, what does that ancient stone say?",
                "Fascinating history, Captain. We are on the right course.",
            )),
            "franky" | "iron_shipwright" => Some((
                "Franky! SUPER laser beam!",
                "SUUUUPER! The desktop dock is fully weaponized!",
            )),
            "brook" | "soul_bard" => Some((
                "Brook, play Binks' Sake!",
                "Yo-ho-ho-ho! A merry tune for the crew, though I have no ears!",
            )),
            "jinbe" | "ocean_helmsman" => Some((
                "Jinbe, helm the desktop overlay!",
                "Leave the currents to me, Straw Hat.",
            )),
            _ => None,
        }
    }

    pub fn compute_straw_hat_formation(
        center_x: f32,
        ground_y: f32,
        layout: FormationLayout,
    ) -> Vec<FormationSlot> {
        let mut slots = Vec::with_capacity(10);

        match layout {
            FormationLayout::Line => {
                let spacing = 60.0;
                let start_x = center_x - (9.0 * spacing) / 2.0;
                for (idx, &member) in STRAW_HAT_CREW.iter().enumerate() {
                    let target_x = start_x + (idx as f32) * spacing;
                    slots.push(FormationSlot {
                        companion_id: member.to_string(),
                        target_x,
                        target_y: ground_y,
                        facing_left: target_x > center_x,
                    });
                }
            }
            FormationLayout::Circle => {
                slots.push(FormationSlot {
                    companion_id: "luffy".to_string(),
                    target_x: center_x,
                    target_y: ground_y,
                    facing_left: false,
                });

                let radius = 120.0;
                let other_crew = &STRAW_HAT_CREW[1..];
                for (idx, &member) in other_crew.iter().enumerate() {
                    let angle = (idx as f32) * (std::f32::consts::TAU / 9.0);
                    let target_x = center_x + radius * angle.cos();
                    let target_y = ground_y + (radius * 0.4) * angle.sin();
                    slots.push(FormationSlot {
                        companion_id: member.to_string(),
                        target_x,
                        target_y,
                        facing_left: target_x > center_x,
                    });
                }
            }
            FormationLayout::ApexVee => {
                slots.push(FormationSlot {
                    companion_id: "luffy".to_string(),
                    target_x: center_x,
                    target_y: ground_y - 20.0,
                    facing_left: false,
                });

                let left_wing = ["zoro", "usopp", "chopper", "franky"];
                let right_wing = ["sanji", "nami", "robin", "brook", "jinbe"];

                for (idx, &member) in left_wing.iter().enumerate() {
                    let offset = (idx + 1) as f32;
                    slots.push(FormationSlot {
                        companion_id: member.to_string(),
                        target_x: center_x - offset * 55.0,
                        target_y: ground_y + offset * 10.0,
                        facing_left: false,
                    });
                }
                for (idx, &member) in right_wing.iter().enumerate() {
                    let offset = (idx + 1) as f32;
                    slots.push(FormationSlot {
                        companion_id: member.to_string(),
                        target_x: center_x + offset * 55.0,
                        target_y: ground_y + offset * 10.0,
                        facing_left: true,
                    });
                }
            }
        }

        slots
    }
}

/// Synchronized group interaction stage for the Orbi Twins (`orbi_pink` & `orbi_navy`).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum OrbiGroupStage {
    SnowDayPlay = 0,
    BinaryOrbit = 1,
    ConfettiCheer = 2,
    RaincloudComfort = 3,
    SyncDash = 4,
    CozyNap = 5,
}

impl OrbiGroupStage {
    pub fn from_index(idx: usize) -> Self {
        match idx % 6 {
            0 => Self::SnowDayPlay,
            1 => Self::BinaryOrbit,
            2 => Self::ConfettiCheer,
            3 => Self::RaincloudComfort,
            4 => Self::SyncDash,
            _ => Self::CozyNap,
        }
    }

    pub fn from_action_id(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "orbi_snow_day_play" | "snow_day_play" | "snow_day_custom" => Some(Self::SnowDayPlay),
            "orbi_binary_orbit" | "binary_orbit" => Some(Self::BinaryOrbit),
            "orbi_confetti_cheer" | "confetti_cheer" => Some(Self::ConfettiCheer),
            "orbi_raincloud_comfort" | "raincloud_comfort" => Some(Self::RaincloudComfort),
            "orbi_sync_dash" | "sync_dash" => Some(Self::SyncDash),
            "orbi_cozy_nap" | "cozy_nap" => Some(Self::CozyNap),
            _ => None,
        }
    }

    pub fn action_id(self) -> &'static str {
        match self {
            Self::SnowDayPlay => "orbi_snow_day_play",
            Self::BinaryOrbit => "orbi_binary_orbit",
            Self::ConfettiCheer => "orbi_confetti_cheer",
            Self::RaincloudComfort => "orbi_raincloud_comfort",
            Self::SyncDash => "orbi_sync_dash",
            Self::CozyNap => "orbi_cozy_nap",
        }
    }

    pub fn title(self) -> &'static str {
        match self {
            Self::SnowDayPlay => "Snow Day Flurry",
            Self::BinaryOrbit => "Binary Orbit Dance",
            Self::ConfettiCheer => "Confetti Sync Cheer",
            Self::RaincloudComfort => "Raincloud Comfort",
            Self::SyncDash => "Twin Turbo Dash",
            Self::CozyNap => "Twin Stargaze Nap",
        }
    }

    pub fn mood(self) -> &'static str {
        match self {
            Self::SnowDayPlay => "Snow Day Twins",
            Self::BinaryOrbit => "Binary Orbit",
            Self::ConfettiCheer => "Confetti Duo",
            Self::RaincloudComfort => "Sweet Comfort",
            Self::SyncDash => "Twin Zoomies",
            Self::CozyNap => "Cozy Orbit",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct OrbiGroupInteractionResult {
    pub stage_index: usize,
    pub action_id: String,
    pub title: String,
    pub mood: String,
    pub pink_action: String,
    pub navy_action: String,
    pub pink_dialogue: String,
    pub navy_dialogue: String,
}

/// Coordination engine for Orbi Pink and Orbi Navy twin group stages.
pub struct OrbiGroupEngine;

impl OrbiGroupEngine {
    pub fn is_orbi_shell(raw: &str) -> bool {
        let s = SquadAssemblyEngine::canonical_character_id(raw);
        s == "orbi_pink" || s == "orbi_navy" || s == "orbi"
    }

    pub fn is_orbi_pair_assembled<I, S>(companions: I) -> bool
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        SquadAssemblyEngine::is_squad_assembled(companions, &ORBI_TWINS)
    }

    pub fn stage_spec(stage: OrbiGroupStage, flip_comfort: bool) -> OrbiGroupInteractionResult {
        let (pink_action, navy_action, pink_dialogue, navy_dialogue) = match stage {
            OrbiGroupStage::SnowDayPlay => (
                "snow_day_custom",
                "snow_day_custom",
                "Orbi Pink: Catching crystal snowflakes with you!",
                "Orbi Navy: Snow telemetry calibrated — flurry mode active.",
            ),
            OrbiGroupStage::BinaryOrbit => (
                "balloon",
                "balloon",
                "Orbi Pink: Launching into binary zero-G orbit!",
                "Orbi Navy: Twin planetary trajectory locked in harmony.",
            ),
            OrbiGroupStage::ConfettiCheer => (
                "cheer",
                "cheer",
                "Orbi Pink: Confetti blast for a great workspace streak!",
                "Orbi Navy: Morale telemetry peaking at 100%.",
            ),
            OrbiGroupStage::RaincloudComfort => {
                if flip_comfort {
                    (
                        "hello",
                        "cry",
                        "Orbi Pink: Right beside you — waving that raincloud away!",
                        "Orbi Navy: Tiny drizzle overhead... feeling better already!",
                    )
                } else {
                    (
                        "cry",
                        "hello",
                        "Orbi Pink: Tiny raincloud overhead...",
                        "Orbi Navy: Right beside you, twin — clearing the skies!",
                    )
                }
            }
            OrbiGroupStage::SyncDash => (
                "dash",
                "dash",
                "Orbi Pink: Twin orbital thrusters at full speed!",
                "Orbi Navy: Zooming across the taskbar side-by-side.",
            ),
            OrbiGroupStage::CozyNap => (
                "sleep",
                "sleep",
                "Orbi Pink: Nestling in for a cozy orbital nap...",
                "Orbi Navy: Planetary batteries recharging in standby...",
            ),
        };

        OrbiGroupInteractionResult {
            stage_index: stage as usize,
            action_id: stage.action_id().to_string(),
            title: stage.title().to_string(),
            mood: stage.mood().to_string(),
            pink_action: pink_action.to_string(),
            navy_action: navy_action.to_string(),
            pink_dialogue: pink_dialogue.to_string(),
            navy_dialogue: navy_dialogue.to_string(),
        }
    }

    pub fn advance_stage(
        current_index: usize,
        flip_comfort: bool,
    ) -> (usize, OrbiGroupInteractionResult) {
        let stage = OrbiGroupStage::from_index(current_index);
        let res = Self::stage_spec(stage, flip_comfort);
        ((current_index + 1) % 6, res)
    }
}

/// Generic multi-companion group behaviors available across any 2+ shells.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum GenericGroupBehavior {
    StackTower = 0,
    SprintRace = 1,
    LeapFrog = 2,
}

impl GenericGroupBehavior {
    pub fn from_index(idx: usize) -> Self {
        match idx % 3 {
            0 => Self::StackTower,
            1 => Self::SprintRace,
            _ => Self::LeapFrog,
        }
    }

    pub fn from_id(raw: &str) -> Option<Self> {
        match raw.trim().to_ascii_lowercase().as_str() {
            "stack" | "group_stack" | "stack_tower" | "tower" => Some(Self::StackTower),
            "race" | "group_race" | "sprint_race" | "sprint" => Some(Self::SprintRace),
            "leapfrog" | "group_leapfrog" | "leap_frog" | "vault" => Some(Self::LeapFrog),
            _ => None,
        }
    }

    pub fn action_id(self) -> &'static str {
        match self {
            Self::StackTower => "group_stack",
            Self::SprintRace => "group_race",
            Self::LeapFrog => "group_leapfrog",
        }
    }

    pub fn title(self) -> &'static str {
        match self {
            Self::StackTower => "Companion Tower Stack",
            Self::SprintRace => "Sprint Race",
            Self::LeapFrog => "Leapfrog Relay",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct GenericGroupBehaviorResult {
    pub behavior_id: String,
    pub title: String,
    pub participant_ids: Vec<u32>,
    pub leader_id: u32,
    pub dialogue: String,
}

/// Coordination helpers for generic multi-companion group play (`StackTower`, `SprintRace`, `LeapFrog`).
pub struct GenericGroupPlayEngine;

impl GenericGroupPlayEngine {
    pub fn from_id(raw: &str) -> Option<GenericGroupBehavior> {
        GenericGroupBehavior::from_id(raw)
    }

    pub fn action_id(behavior: GenericGroupBehavior) -> &'static str {
        behavior.action_id()
    }

    pub fn title(behavior: GenericGroupBehavior) -> &'static str {
        behavior.title()
    }

    pub fn cycle_next(current_index: usize) -> (usize, GenericGroupBehavior) {
        let behavior = GenericGroupBehavior::from_index(current_index);
        ((current_index + 1) % 3, behavior)
    }
}
