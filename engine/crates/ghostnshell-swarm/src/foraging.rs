use ghostnshell_persistence::ForagingStatsManager;
use ghostnshell_spatial::items::{CollectibleItem, ItemState, ItemType};
use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Competitive Foraging Companion State.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct SwarmForagingCompanion {
    pub companion_id: String,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub target_item_id: Option<u32>,
    pub items_collected: HashMap<String, u32>,
    pub fights_won: u32,
    pub fights_lost: u32,
}

impl SwarmForagingCompanion {
    pub fn new(id: impl Into<String>, x: f32, y: f32) -> Self {
        let mut items = HashMap::new();
        items.insert("coin".to_string(), 0);
        items.insert("meat".to_string(), 0);
        items.insert("food".to_string(), 0);

        Self {
            companion_id: id.into(),
            x,
            y,
            vx: 0.0,
            vy: 0.0,
            target_item_id: None,
            items_collected: items,
            fights_won: 0,
            fights_lost: 0,
        }
    }
}

/// Outcome of a resolved scuffle over an item.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ScuffleOutcome {
    pub item_id: u32,
    pub item_type: String,
    pub winner_id: String,
    pub loser_ids: Vec<String>,
}

/// Competitive Swarm Foraging Engine.
pub struct CompetitiveForagingEngine {
    pub active_items: Vec<CollectibleItem>,
    pub stats_manager: ForagingStatsManager,
}

impl Default for CompetitiveForagingEngine {
    fn default() -> Self {
        Self::new()
    }
}

impl CompetitiveForagingEngine {
    pub fn new() -> Self {
        Self {
            active_items: Vec::new(),
            stats_manager: ForagingStatsManager::new(),
        }
    }

    /// Spawn a collectible item (0: Coin, 1: Meat, 2+: Food).
    pub fn spawn_item(&mut self, id: u32, item_type_u8: u8, x: f32, y: f32) -> &CollectibleItem {
        let item_type = match item_type_u8 {
            0 => ItemType::Coin,
            1 => ItemType::Meat,
            _ => ItemType::Food,
        };
        let item = CollectibleItem::new(id, item_type, x, y);
        self.active_items.push(item);
        self.active_items.last().unwrap()
    }

    /// Select nearest active unclaimed item for a companion.
    pub fn find_nearest_unclaimed_item(&self, x: f32, y: f32) -> Option<&CollectibleItem> {
        self.active_items
            .iter()
            .filter(|it| it.state != ItemState::Claimed)
            .min_by(|a, b| {
                let d_a = (a.x - x).powi(2) + (a.y - y).powi(2);
                let d_b = (b.x - x).powi(2) + (b.y - y).powi(2);
                d_a.partial_cmp(&d_b).unwrap_or(std::cmp::Ordering::Equal)
            })
    }

    /// Update companion dash toward nearest item.
    pub fn update_foraging_dash(
        companion: &mut SwarmForagingCompanion,
        target_item: &CollectibleItem,
        speed: f32,
    ) {
        companion.target_item_id = Some(target_item.id);
        let dx = target_item.x - companion.x;
        if dx.abs() > 4.0 {
            companion.vx = dx.signum() * speed;
        } else {
            companion.vx = 0.0;
        }
    }

    /// Resolve a contested item between 1 or more contenders.
    pub fn resolve_contest(
        &mut self,
        item_id: u32,
        contenders: &mut [SwarmForagingCompanion],
        seed: u64,
    ) -> Option<ScuffleOutcome> {
        if contenders.is_empty() {
            return None;
        }

        let item_pos = self.active_items.iter().position(|it| it.id == item_id)?;
        let item_type_str = match self.active_items[item_pos].item_type {
            ItemType::Coin => "coin",
            ItemType::Meat => "meat",
            ItemType::Food => "food",
        };

        let parse_claimer = |cid: &str| -> u32 {
            cid.parse::<u32>().unwrap_or_else(|_| {
                let mut h: u32 = 2_166_136_261;
                for b in cid.as_bytes() {
                    h ^= *b as u32;
                    h = h.wrapping_mul(16_777_619);
                }
                h
            })
        };

        // Single contender claims directly without a fight
        if contenders.len() == 1 {
            let winner = &mut contenders[0];
            *winner
                .items_collected
                .entry(item_type_str.to_string())
                .or_insert(0) += 1;
            let winner_id = winner.companion_id.clone();

            self.active_items[item_pos].state = ItemState::Claimed;
            self.active_items[item_pos].claimer_id = Some(parse_claimer(&winner_id));
            self.stats_manager.record_claim(&winner_id, item_type_str);

            return Some(ScuffleOutcome {
                item_id,
                item_type: item_type_str.to_string(),
                winner_id,
                loser_ids: Vec::new(),
            });
        }

        // Multiple contenders engage in scuffle: determine winner using deterministic pseudo-random hash
        let winner_idx = (seed as usize) % contenders.len();
        let winner_id = contenders[winner_idx].companion_id.clone();
        let mut loser_ids = Vec::with_capacity(contenders.len() - 1);

        for (idx, c) in contenders.iter_mut().enumerate() {
            if idx == winner_idx {
                c.fights_won += 1;
                *c.items_collected
                    .entry(item_type_str.to_string())
                    .or_insert(0) += 1;
            } else {
                c.fights_lost += 1;
                loser_ids.push(c.companion_id.clone());
            }
        }

        self.active_items[item_pos].state = ItemState::Claimed;
        self.active_items[item_pos].claimer_id = Some(parse_claimer(&winner_id));

        let loser_refs: Vec<&str> = loser_ids.iter().map(|s| s.as_str()).collect();
        self.stats_manager.record_claim(&winner_id, item_type_str);
        self.stats_manager.record_scuffle(&winner_id, &loser_refs);

        Some(ScuffleOutcome {
            item_id,
            item_type: item_type_str.to_string(),
            winner_id,
            loser_ids,
        })
    }
}
