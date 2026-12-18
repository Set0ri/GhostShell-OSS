use ghostnshell_core::kinematics::ScreenBoundaries;
use serde::{Deserialize, Serialize};

/// Collectible item types ported from desktop_electron item spawner.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum ItemType {
    Coin = 0,
    Meat = 1,
    Food = 2,
}

impl ItemType {
    pub fn name(self) -> &'static str {
        match self {
            Self::Coin => "coin",
            Self::Meat => "meat",
            Self::Food => "food",
        }
    }

    pub fn icon_label(self) -> &'static str {
        match self {
            Self::Coin => "Gold Coin / Berry / Galleon",
            Self::Meat => "Pirate Meat on the Bone",
            Self::Food => "Sweet Food / Treacle Tart / Honey Toast",
        }
    }

    pub fn value(self) -> u32 {
        match self {
            Self::Coin => 10,
            Self::Meat => 25,
            Self::Food => 15,
        }
    }
}

/// Lifecycle state of a spawned collectible item.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum ItemState {
    Dropping,
    Bouncing,
    Resting,
    Contested,
    Claimed,
}

/// A collectible item in the desktop spatial overlay.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CollectibleItem {
    pub id: u32,
    pub item_type: ItemType,
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub state: ItemState,
    pub bounce_count: u8,
    pub max_bounces: u8,
    pub claimer_id: Option<u32>,
    pub contestants: Vec<u32>,
    pub scuffle_timer: f32,
    #[serde(default)]
    pub solo_claim_timer: f32,
}

impl CollectibleItem {
    pub fn new(id: u32, item_type: ItemType, x: f32, y: f32) -> Self {
        Self {
            id,
            item_type,
            x,
            y,
            vx: 0.0,
            vy: 0.0,
            state: ItemState::Dropping,
            bounce_count: 0,
            max_bounces: 3,
            claimer_id: None,
            contestants: Vec::new(),
            scuffle_timer: 0.0,
            solo_claim_timer: 0.0,
        }
    }

    /// Step item physics (gravity, ground bounce, damping).
    pub fn step(&mut self, dt: f32, bounds: &ScreenBoundaries) {
        if matches!(self.state, ItemState::Resting | ItemState::Claimed) {
            return;
        }

        // Apply item gravity (scaled to px/s^2)
        let gravity = 650.0;
        let terminal_velocity = 800.0;
        let ground_elasticity = 0.45;

        self.vy = (self.vy + gravity * dt).min(terminal_velocity);
        self.x = (self.x + self.vx * dt).clamp(bounds.min_x, bounds.max_x);
        self.y += self.vy * dt;

        // Ground impact
        if self.y >= bounds.max_y {
            self.y = bounds.max_y;
            if self.bounce_count < self.max_bounces && self.vy.abs() > 60.0 {
                self.vy = -self.vy * ground_elasticity;
                self.vx *= 0.8; // ground roll friction
                self.bounce_count += 1;
                if self.state != ItemState::Contested {
                    self.state = ItemState::Bouncing;
                }
            } else {
                self.vy = 0.0;
                self.vx = 0.0;
                if self.state != ItemState::Contested {
                    self.state = ItemState::Resting;
                }
            }
        }
    }

    /// Register a companion reaching this item.
    /// Solo companions initiate a short pickup window (`0.22s`) so nearby rivals can still contest;
    /// 2+ companions trigger an active `Contested` scuffle (`0.60s`).
    pub fn add_contestant(&mut self, companion_id: u32) {
        if self.state == ItemState::Claimed {
            return;
        }
        if !self.contestants.contains(&companion_id) {
            self.contestants.push(companion_id);
            if self.contestants.len() == 1 {
                self.solo_claim_timer = 0.22;
            } else if self.contestants.len() >= 2 {
                self.state = ItemState::Contested;
                self.scuffle_timer = 0.6; // 600ms clash duration
            }
        }
    }

    /// Advance solo pickup or contested scuffle timer and resolve winner if elapsed.
    ///
    /// Returns `Some((winner_id, Vec<loser_ids>))` when resolved (`loser_ids` is empty for solo claim).
    pub fn step_scuffle(&mut self, dt: f32) -> Option<(u32, Vec<u32>)> {
        if self.state == ItemState::Claimed {
            return None;
        }
        if self.contestants.len() >= 2 && self.state != ItemState::Contested {
            self.state = ItemState::Contested;
        }

        if self.state == ItemState::Contested {
            self.scuffle_timer -= dt;
            if self.scuffle_timer <= 0.0 && !self.contestants.is_empty() {
                let winner_idx = ((self.id as usize)
                    .wrapping_mul(31)
                    .wrapping_add(self.contestants.len()))
                    % self.contestants.len();
                let winner_id = self.contestants[winner_idx];
                let losers: Vec<u32> = self
                    .contestants
                    .iter()
                    .copied()
                    .filter(|&id| id != winner_id)
                    .collect();

                self.state = ItemState::Claimed;
                self.claimer_id = Some(winner_id);
                return Some((winner_id, losers));
            }
            return None;
        }

        if self.contestants.len() == 1 {
            self.solo_claim_timer -= dt;
            if self.solo_claim_timer <= 0.0 {
                let winner_id = self.contestants[0];
                self.state = ItemState::Claimed;
                self.claimer_id = Some(winner_id);
                return Some((winner_id, Vec::new()));
            }
        }

        None
    }
}
