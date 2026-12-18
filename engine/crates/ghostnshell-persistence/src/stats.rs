use serde::{Deserialize, Serialize};
use std::collections::HashMap;

/// Per-companion persistent foraging and combat statistics.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct CompanionForagingStats {
    pub companion_id: String,
    pub coins_collected: u32,
    pub meat_collected: u32,
    pub food_collected: u32,
    pub total_items: u32,
    pub fights_won: u32,
    pub fights_lost: u32,
}

impl CompanionForagingStats {
    pub fn new(companion_id: impl Into<String>) -> Self {
        Self {
            companion_id: companion_id.into(),
            coins_collected: 0,
            meat_collected: 0,
            food_collected: 0,
            total_items: 0,
            fights_won: 0,
            fights_lost: 0,
        }
    }

    pub fn win_rate(&self) -> f32 {
        let total_fights = self.fights_won + self.fights_lost;
        if total_fights == 0 {
            0.0
        } else {
            (self.fights_won as f32) / (total_fights as f32)
        }
    }

    pub fn record_coin(&mut self) {
        self.coins_collected += 1;
        self.total_items += 1;
    }

    pub fn record_meat(&mut self) {
        self.meat_collected += 1;
        self.total_items += 1;
    }

    pub fn record_food(&mut self) {
        self.food_collected += 1;
        self.total_items += 1;
    }

    pub fn record_fight_win(&mut self) {
        self.fights_won += 1;
    }

    pub fn record_fight_loss(&mut self) {
        self.fights_lost += 1;
    }
}

/// Global foraging summary and leaderboard store.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct ForagingStatsManager {
    pub global_coins: u32,
    pub global_meat: u32,
    pub global_food: u32,
    pub global_total_items: u32,
    pub global_fights: u32,
    pub per_companion: HashMap<String, CompanionForagingStats>,
}

impl ForagingStatsManager {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn record_claim(&mut self, companion_id: &str, item_type_str: &str) {
        let stats = self
            .per_companion
            .entry(companion_id.to_string())
            .or_insert_with(|| CompanionForagingStats::new(companion_id));

        match item_type_str {
            "coin" => {
                stats.record_coin();
                self.global_coins += 1;
            }
            "meat" => {
                stats.record_meat();
                self.global_meat += 1;
            }
            _ => {
                stats.record_food();
                self.global_food += 1;
            }
        }
        self.global_total_items += 1;
    }

    pub fn record_scuffle(&mut self, winner_id: &str, loser_ids: &[&str]) {
        self.global_fights += 1;

        let winner = self
            .per_companion
            .entry(winner_id.to_string())
            .or_insert_with(|| CompanionForagingStats::new(winner_id));
        winner.record_fight_win();

        for loser_id in loser_ids {
            let loser = self
                .per_companion
                .entry(loser_id.to_string())
                .or_insert_with(|| CompanionForagingStats::new(*loser_id));
            loser.record_fight_loss();
        }
    }

    /// Retrieve leaderboard sorted by total items collected descending.
    pub fn get_leaderboard_by_items(&self) -> Vec<CompanionForagingStats> {
        let mut list: Vec<CompanionForagingStats> = self.per_companion.values().cloned().collect();
        list.sort_by(|a, b| {
            b.total_items
                .cmp(&a.total_items)
                .then_with(|| b.fights_won.cmp(&a.fights_won))
        });
        list
    }

    /// Retrieve leaderboard sorted by fights won descending.
    pub fn get_leaderboard_by_fights(&self) -> Vec<CompanionForagingStats> {
        let mut list: Vec<CompanionForagingStats> = self.per_companion.values().cloned().collect();
        list.sort_by(|a, b| {
            b.fights_won
                .cmp(&a.fights_won)
                .then_with(|| b.total_items.cmp(&a.total_items))
        });
        list
    }
}
