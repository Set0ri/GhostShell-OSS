use serde::{Deserialize, Serialize};
use std::collections::HashSet;

/// Canonical Core Vanguard Squad (5 members): GhostShell, Ignis, Aria, Cyra, Vesper.
pub const VANGUARD_SQUAD: [&str; 5] = ["ghostshell", "ignis", "aria", "cyra", "vesper"];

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
        Self::canonical_character_id(id) == "luffy"
    }

    pub fn is_full_straw_hat_crew<I, S>(companions: I) -> bool
    where
        I: IntoIterator<Item = S>,
        S: AsRef<str>,
    {
        SquadAssemblyEngine::is_squad_assembled(companions, &STRAW_HAT_CREW)
    }

    pub fn get_luffy_pair_dialogue(partner_id: &str) -> Option<(&'static str, &'static str)> {
        match Self::canonical_character_id(partner_id).as_str() {
            "zoro" => Some((
                "Zoro! Let's find some meat and adventure!",
                "Don't wander off, Captain. I'll cut a path.",
            )),
            "nami" => Some((
                "Nami, look at this cool beetle!",
                "Luffy! Stop playing and steer towards the island!",
            )),
            "usopp" => Some((
                "Usopp, show me your new invention!",
                "Behold, Captain Luffy: The 10-Ton Hammer!",
            )),
            "sanji" => Some((
                "Sanji! MEAT! I'm starving!",
                "Hold your horses, Luffy, the feast is almost ready.",
            )),
            "chopper" => Some((
                "Chopper, cotton candy!",
                "Ehehe, saying that won't make me happy, you jerk!",
            )),
            "robin" => Some((
                "Robin, what does that ancient stone say?",
                "Fascinating history, Captain. We are on the right course.",
            )),
            "franky" => Some((
                "Franky! SUPER laser beam!",
                "SUUUUPER! The desktop dock is fully weaponized!",
            )),
            "brook" => Some((
                "Brook, play Binks' Sake!",
                "Yo-ho-ho-ho! A merry tune for the crew, though I have no ears!",
            )),
            "jinbe" => Some((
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
