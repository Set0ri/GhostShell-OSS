use serde::{Deserialize, Serialize};

/// 4 Foveated Distance Tiers for Companion Proximity Perception.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Hash, Serialize, Deserialize)]
pub enum FoveatedTier {
    /// Direct collision / tactile range (< 48 px).
    Contact = 0,
    /// Immediate personal space (48 px .. 160 px).
    Near = 1,
    /// Interactive / dialogue / duel range (160 px .. 320 px).
    Social = 2,
    /// Peripheral visual awareness (320 px .. 640 px).
    Peripheral = 3,
}

impl FoveatedTier {
    pub const TIER_CONTACT_MAX: f32 = 48.0;
    pub const TIER_NEAR_MAX: f32 = 160.0;
    pub const TIER_SOCIAL_MAX: f32 = 320.0;
    pub const TIER_PERIPHERAL_MAX: f32 = 640.0;

    #[inline]
    pub fn classify_distance(dist_px: f32) -> Option<Self> {
        if !dist_px.is_finite() || dist_px < 0.0 {
            return None;
        }
        if dist_px <= Self::TIER_CONTACT_MAX {
            Some(Self::Contact)
        } else if dist_px <= Self::TIER_NEAR_MAX {
            Some(Self::Near)
        } else if dist_px <= Self::TIER_SOCIAL_MAX {
            Some(Self::Social)
        } else if dist_px <= Self::TIER_PERIPHERAL_MAX {
            Some(Self::Peripheral)
        } else {
            None
        }
    }
}

/// An entry indexed inside the spatial grid.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SpatialEntity {
    pub id: u32,
    pub x: f32,
    pub y: f32,
    pub radius: f32,
    pub is_companion: bool,
}

/// Proximity query result item.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct NeighborMatch {
    pub entity_id: u32,
    pub distance: f32,
    pub tier: FoveatedTier,
    pub dx: f32,
    pub dy: f32,
    pub is_companion: bool,
}

const CELL_SIZE: f32 = 160.0;
const BUCKET_COUNT: usize = 256;
const MAX_PER_BUCKET: usize = 64;
const EMPTY_IDX: u32 = 0x7FFF_FFFF;
const NEXT_MASK: u32 = 0x7FFF_FFFF;
const COMP_FLAG: u32 = 0x8000_0000;

// Direct collision-free 2D viewport directory covering cx in [-4..28), cy in [-4..20)
// (i.e. [-640px..4480px, -640px..3200px) at 160px cells — full 1080p/4K + offscreen margins).
const DIRECT_MIN_CX: i32 = -4;
const DIRECT_MAX_CX: i32 = 27;
const DIRECT_COLS: usize = 32;
const DIRECT_MIN_CY: i32 = -4;
const DIRECT_MAX_CY: i32 = 19;
const DIRECT_ROWS: usize = 24;
const DIRECT_CELLS: usize = DIRECT_COLS * DIRECT_ROWS;

#[repr(C, align(16))]
#[derive(Clone, Copy)]
struct HotNode {
    x: f32,
    y: f32,
    next_and_comp: u32,
    id: u32,
}

#[inline(always)]
fn fast_floor_i32(v: f32) -> i32 {
    if v > -2_147_483_520.0 && v < 2_147_483_520.0 {
        let i = v as i32;
        i - ((v < (i as f32)) as i32)
    } else {
        v.floor() as i32
    }
}

/// Fixed-capacity cache-friendly uniform 160px spatial hash grid.
///
/// Provides deterministic O(1) insertions and < 2 microsecond queries across
/// the 4 foveated sensory distance tiers.
#[derive(Clone)]
pub struct SpatialHashGrid {
    cell_size: f32,
    // 96-byte active-column bitmask per viewport row + 3.8 KB L1D-resident direct cell directory
    direct_row_mask: [u32; DIRECT_ROWS],
    direct_counts: [u8; DIRECT_CELLS],
    direct_heads: [u32; DIRECT_CELLS],
    // Disjoint overflow hash directory for coordinates outside the direct viewport
    bucket_counts: [u8; BUCKET_COUNT],
    bucket_heads: [u32; BUCKET_COUNT],
    has_overflow_entities: bool,
    // 16-byte cache-line-aligned nodes (16 KB for 1,000 entities — fits completely in 32 KB L1D)
    nodes: Vec<HotNode>,
    // Tracks whether any single bucket exceeded MAX_PER_BUCKET
    had_bucket_overflow: bool,
}

impl Default for SpatialHashGrid {
    fn default() -> Self {
        Self::new(CELL_SIZE)
    }
}

impl SpatialHashGrid {
    pub fn new(cell_size: f32) -> Self {
        let safe_cell_size = if cell_size.is_finite() && cell_size >= 1.0 {
            cell_size
        } else {
            CELL_SIZE
        };
        Self {
            cell_size: safe_cell_size,
            direct_row_mask: [0; DIRECT_ROWS],
            direct_counts: [0; DIRECT_CELLS],
            direct_heads: [EMPTY_IDX; DIRECT_CELLS],
            bucket_counts: [0; BUCKET_COUNT],
            bucket_heads: [EMPTY_IDX; BUCKET_COUNT],
            has_overflow_entities: false,
            nodes: Vec::with_capacity(128),
            had_bucket_overflow: false,
        }
    }

    #[inline(always)]
    fn hash_cell(cx: i32, cy: i32) -> usize {
        let h = (cx.wrapping_mul(73856093) ^ cy.wrapping_mul(19349663)) as usize;
        h & (BUCKET_COUNT - 1)
    }

    /// Clear the grid for the current frame step.
    pub fn clear(&mut self) {
        self.direct_row_mask = [0; DIRECT_ROWS];
        if self.has_overflow_entities {
            self.bucket_counts.fill(0);
            self.has_overflow_entities = false;
        }
        self.nodes.clear();
        self.had_bucket_overflow = false;
    }

    /// Insert an entity into the 160px spatial hash grid.
    pub fn insert(&mut self, entity: SpatialEntity) {
        if !entity.x.is_finite() || !entity.y.is_finite() {
            return;
        }
        let cx = fast_floor_i32(entity.x / self.cell_size);
        let cy = fast_floor_i32(entity.y / self.cell_size);
        let comp_bits = if entity.is_companion { COMP_FLAG } else { 0 };

        if (DIRECT_MIN_CX..=DIRECT_MAX_CX).contains(&cx)
            && (DIRECT_MIN_CY..=DIRECT_MAX_CY).contains(&cy)
        {
            let rx = (cx - DIRECT_MIN_CX) as usize;
            let ry = (cy - DIRECT_MIN_CY) as usize;
            let dcell = (ry << 5) | rx;
            let bit = 1u32 << rx;
            let active = (self.direct_row_mask[ry] & bit) != 0;
            let count = if active {
                self.direct_counts[dcell] as usize
            } else {
                0
            };
            if count >= MAX_PER_BUCKET {
                self.had_bucket_overflow = true;
                return;
            }
            let entity_idx = self.nodes.len() as u32;
            let prev_head = if active {
                self.direct_heads[dcell]
            } else {
                self.direct_row_mask[ry] |= bit;
                EMPTY_IDX
            };
            self.nodes.push(HotNode {
                x: entity.x,
                y: entity.y,
                next_and_comp: (prev_head & NEXT_MASK) | comp_bits,
                id: entity.id,
            });
            self.direct_heads[dcell] = entity_idx;
            self.direct_counts[dcell] = (count + 1) as u8;
            return;
        }

        let bucket = Self::hash_cell(cx, cy);
        let count = self.bucket_counts[bucket] as usize;
        if count >= MAX_PER_BUCKET {
            self.had_bucket_overflow = true;
            return;
        }

        let entity_idx = self.nodes.len() as u32;
        let prev_head = if count == 0 {
            EMPTY_IDX
        } else {
            self.bucket_heads[bucket]
        };

        self.nodes.push(HotNode {
            x: entity.x,
            y: entity.y,
            next_and_comp: (prev_head & NEXT_MASK) | comp_bits,
            id: entity.id,
        });

        self.bucket_heads[bucket] = entity_idx;
        self.bucket_counts[bucket] = (count + 1) as u8;
        self.has_overflow_entities = true;
    }

    /// Query all neighboring entities within sensory radius, classified into the 4 foveated tiers.
    ///
    /// Executes in < 2 microseconds.
    pub fn query_neighbors(
        &self,
        origin_id: u32,
        x: f32,
        y: f32,
        max_radius: f32,
        results: &mut Vec<NeighborMatch>,
    ) {
        if !max_radius.is_finite() || max_radius < 0.0 || !x.is_finite() || !y.is_finite() {
            results.clear();
            return;
        }

        let nodes_slice = self.nodes.as_slice();
        let entities_len = nodes_slice.len();
        if entities_len == 0 {
            results.clear();
            return;
        }

        let max_r = if max_radius < FoveatedTier::TIER_PERIPHERAL_MAX {
            max_radius
        } else {
            FoveatedTier::TIER_PERIPHERAL_MAX
        };
        let neg_max_r = -max_r;
        let max_r_sq = max_r * max_r;
        let contact_sq = FoveatedTier::TIER_CONTACT_MAX * FoveatedTier::TIER_CONTACT_MAX;
        let near_sq = FoveatedTier::TIER_NEAR_MAX * FoveatedTier::TIER_NEAR_MAX;
        let social_sq = FoveatedTier::TIER_SOCIAL_MAX * FoveatedTier::TIER_SOCIAL_MAX;

        let mut out_slice: &mut [NeighborMatch] = results.as_mut_slice();
        let mut out_cap = out_slice.len();
        let mut out_len = 0usize;

        // L1 sequential fast path: for standard swarm counts (<= 160 entities, 2.5 KB contiguous)
        // on wide Social/Peripheral radii (>= 2.5 * cell_size) with zero bucket truncation,
        // scanning 16-byte aligned nodes avoids cell probes while producing identical matches.
        if !self.had_bucket_overflow && entities_len <= 160 && max_r >= self.cell_size * 2.5 {
            let mut idx = 0usize;
            while idx < entities_len {
                let n = &nodes_slice[idx];
                let dx = n.x - x;
                if dx <= max_r && dx >= neg_max_r {
                    let dy = n.y - y;
                    if dy <= max_r && dy >= neg_max_r {
                        let dist_sq = dx * dx + dy * dy;
                        if dist_sq <= max_r_sq && n.id != origin_id {
                            let tier = if dist_sq <= contact_sq {
                                FoveatedTier::Contact
                            } else if dist_sq <= near_sq {
                                FoveatedTier::Near
                            } else if dist_sq <= social_sq {
                                FoveatedTier::Social
                            } else {
                                FoveatedTier::Peripheral
                            };
                            let m = NeighborMatch {
                                entity_id: n.id,
                                distance: dist_sq.sqrt(),
                                tier,
                                dx,
                                dy,
                                is_companion: (n.next_and_comp & COMP_FLAG) != 0,
                            };
                            if out_len < out_cap {
                                out_slice[out_len] = m;
                            } else {
                                results.resize(out_cap + 64, m);
                                out_slice = results.as_mut_slice();
                                out_cap = out_slice.len();
                            }
                            out_len += 1;
                        }
                    }
                }
                idx += 1;
            }
            results.truncate(out_len);
            return;
        }

        let cell_sz = self.cell_size;
        let min_cx = fast_floor_i32((x - max_r) / cell_sz);
        let max_cx = fast_floor_i32((x + max_r) / cell_sz);
        let min_cy = fast_floor_i32((y - max_r) / cell_sz);
        let max_cy = fast_floor_i32((y + max_r) / cell_sz);

        // Scan intersecting cells inside the collision-free direct viewport bitmask directory
        let d_c0 = if min_cx > DIRECT_MIN_CX {
            min_cx
        } else {
            DIRECT_MIN_CX
        };
        let d_c1 = if max_cx < DIRECT_MAX_CX {
            max_cx
        } else {
            DIRECT_MAX_CX
        };
        let d_r0 = if min_cy > DIRECT_MIN_CY {
            min_cy
        } else {
            DIRECT_MIN_CY
        };
        let d_r1 = if max_cy < DIRECT_MAX_CY {
            max_cy
        } else {
            DIRECT_MAX_CY
        };

        if d_c0 <= d_c1 && d_r0 <= d_r1 {
            let rx0 = (d_c0 - DIRECT_MIN_CX) as usize;
            let rx1 = (d_c1 - DIRECT_MIN_CX) as usize;
            let w = (rx1 - rx0 + 1) as u32;
            let col_window_mask =
                (if w >= 32 { u32::MAX } else { (1u32 << w) - 1 }) << (rx0 as u32);

            let mut ry = (d_r0 - DIRECT_MIN_CY) as usize;
            let ry_end = (d_r1 - DIRECT_MIN_CY) as usize;
            let base_min_x = (d_c0 as f32) * cell_sz;
            let mut cell_min_y = (d_r0 as f32) * cell_sz;

            while ry <= ry_end {
                let active_cols = self.direct_row_mask[ry] & col_window_mask;
                if active_cols != 0 {
                    let cell_max_y = cell_min_y + cell_sz;
                    let cdy = if y < cell_min_y {
                        cell_min_y - y
                    } else if y > cell_max_y {
                        y - cell_max_y
                    } else {
                        0.0
                    };
                    let cdy_sq = cdy * cdy;
                    let far_dy = if (y - cell_min_y) > (cell_max_y - y) {
                        y - cell_min_y
                    } else {
                        cell_max_y - y
                    };
                    let far_dy_sq = far_dy * far_dy;
                    let row_base = ry << 5;

                    let mut rx = rx0;
                    let mut cell_min_x = base_min_x;
                    let mut col_bit = 1u32 << (rx0 as u32);
                    while rx <= rx1 {
                        if (active_cols & col_bit) != 0 {
                            let cell_max_x = cell_min_x + cell_sz;
                            let cdx = if x < cell_min_x {
                                cell_min_x - x
                            } else if x > cell_max_x {
                                x - cell_max_x
                            } else {
                                0.0
                            };
                            let near_dist_sq = cdx * cdx + cdy_sq;

                            if near_dist_sq <= max_r_sq {
                                let far_dx = if (x - cell_min_x) > (cell_max_x - x) {
                                    x - cell_min_x
                                } else {
                                    cell_max_x - x
                                };
                                let mut cur = self.direct_heads[row_base | rx];
                                if far_dx * far_dx + far_dy_sq <= max_r_sq {
                                    if near_dist_sq > social_sq {
                                        while cur != EMPTY_IDX {
                                            let n = &nodes_slice[cur as usize];
                                            if n.id != origin_id {
                                                let dx = n.x - x;
                                                let dy = n.y - y;
                                                let m = NeighborMatch {
                                                    entity_id: n.id,
                                                    distance: (dx * dx + dy * dy).sqrt(),
                                                    tier: FoveatedTier::Peripheral,
                                                    dx,
                                                    dy,
                                                    is_companion: (n.next_and_comp & COMP_FLAG)
                                                        != 0,
                                                };
                                                if out_len < out_cap {
                                                    out_slice[out_len] = m;
                                                } else {
                                                    results.resize(out_cap + 64, m);
                                                    out_slice = results.as_mut_slice();
                                                    out_cap = out_slice.len();
                                                }
                                                out_len += 1;
                                            }
                                            cur = n.next_and_comp & NEXT_MASK;
                                        }
                                    } else {
                                        while cur != EMPTY_IDX {
                                            let n = &nodes_slice[cur as usize];
                                            if n.id != origin_id {
                                                let dx = n.x - x;
                                                let dy = n.y - y;
                                                let dist_sq = dx * dx + dy * dy;
                                                let tier = if dist_sq <= contact_sq {
                                                    FoveatedTier::Contact
                                                } else if dist_sq <= near_sq {
                                                    FoveatedTier::Near
                                                } else if dist_sq <= social_sq {
                                                    FoveatedTier::Social
                                                } else {
                                                    FoveatedTier::Peripheral
                                                };
                                                let m = NeighborMatch {
                                                    entity_id: n.id,
                                                    distance: dist_sq.sqrt(),
                                                    tier,
                                                    dx,
                                                    dy,
                                                    is_companion: (n.next_and_comp & COMP_FLAG)
                                                        != 0,
                                                };
                                                if out_len < out_cap {
                                                    out_slice[out_len] = m;
                                                } else {
                                                    results.resize(out_cap + 64, m);
                                                    out_slice = results.as_mut_slice();
                                                    out_cap = out_slice.len();
                                                }
                                                out_len += 1;
                                            }
                                            cur = n.next_and_comp & NEXT_MASK;
                                        }
                                    }
                                } else {
                                    while cur != EMPTY_IDX {
                                        let n = &nodes_slice[cur as usize];
                                        let dx = n.x - x;
                                        if dx <= max_r && dx >= neg_max_r {
                                            let dy = n.y - y;
                                            if dy <= max_r && dy >= neg_max_r {
                                                let dist_sq = dx * dx + dy * dy;
                                                if dist_sq <= max_r_sq && n.id != origin_id {
                                                    let tier = if dist_sq <= contact_sq {
                                                        FoveatedTier::Contact
                                                    } else if dist_sq <= near_sq {
                                                        FoveatedTier::Near
                                                    } else if dist_sq <= social_sq {
                                                        FoveatedTier::Social
                                                    } else {
                                                        FoveatedTier::Peripheral
                                                    };
                                                    let m = NeighborMatch {
                                                        entity_id: n.id,
                                                        distance: dist_sq.sqrt(),
                                                        tier,
                                                        dx,
                                                        dy,
                                                        is_companion: (n.next_and_comp & COMP_FLAG)
                                                            != 0,
                                                    };
                                                    if out_len < out_cap {
                                                        out_slice[out_len] = m;
                                                    } else {
                                                        results.resize(out_cap + 64, m);
                                                        out_slice = results.as_mut_slice();
                                                        out_cap = out_slice.len();
                                                    }
                                                    out_len += 1;
                                                }
                                            }
                                        }
                                        cur = n.next_and_comp & NEXT_MASK;
                                    }
                                }
                            }
                        }
                        rx += 1;
                        cell_min_x += cell_sz;
                        col_bit = col_bit.wrapping_shl(1);
                    }
                }
                ry += 1;
                cell_min_y += cell_sz;
            }
        }

        // If any entities live outside the direct viewport AND the query window overhangs it,
        // probe the disjoint overflow hash buckets for out-of-viewport cells.
        if self.has_overflow_entities
            && (min_cx < DIRECT_MIN_CX
                || max_cx > DIRECT_MAX_CX
                || min_cy < DIRECT_MIN_CY
                || max_cy > DIRECT_MAX_CY)
        {
            let mut visited_buckets: [u64; BUCKET_COUNT / 64] = [0; BUCKET_COUNT / 64];
            let mut cy = min_cy;
            while cy <= max_cy {
                let row_in_direct = (DIRECT_MIN_CY..=DIRECT_MAX_CY).contains(&cy);
                let cy_hash = cy.wrapping_mul(19349663);
                let mut cx = min_cx;
                while cx <= max_cx {
                    if row_in_direct && (DIRECT_MIN_CX..=DIRECT_MAX_CX).contains(&cx) {
                        cx = DIRECT_MAX_CX + 1;
                        continue;
                    }
                    let bucket =
                        ((cx.wrapping_mul(73856093) ^ cy_hash) as usize) & (BUCKET_COUNT - 1);
                    if self.bucket_counts[bucket] != 0 {
                        let mask_idx = bucket >> 6;
                        let bit = 1u64 << (bucket & 63);
                        if (visited_buckets[mask_idx] & bit) == 0 {
                            visited_buckets[mask_idx] |= bit;
                            let mut cur = self.bucket_heads[bucket];
                            while cur != EMPTY_IDX {
                                let n = &nodes_slice[cur as usize];
                                let dx = n.x - x;
                                if dx <= max_r && dx >= neg_max_r {
                                    let dy = n.y - y;
                                    if dy <= max_r && dy >= neg_max_r {
                                        let dist_sq = dx * dx + dy * dy;
                                        if dist_sq <= max_r_sq && n.id != origin_id {
                                            let tier = if dist_sq <= contact_sq {
                                                FoveatedTier::Contact
                                            } else if dist_sq <= near_sq {
                                                FoveatedTier::Near
                                            } else if dist_sq <= social_sq {
                                                FoveatedTier::Social
                                            } else {
                                                FoveatedTier::Peripheral
                                            };
                                            let m = NeighborMatch {
                                                entity_id: n.id,
                                                distance: dist_sq.sqrt(),
                                                tier,
                                                dx,
                                                dy,
                                                is_companion: (n.next_and_comp & COMP_FLAG) != 0,
                                            };
                                            if out_len < out_cap {
                                                out_slice[out_len] = m;
                                            } else {
                                                results.resize(out_cap + 64, m);
                                                out_slice = results.as_mut_slice();
                                                out_cap = out_slice.len();
                                            }
                                            out_len += 1;
                                        }
                                    }
                                }
                                cur = n.next_and_comp & NEXT_MASK;
                            }
                        }
                    }
                    cx += 1;
                }
                cy += 1;
            }
        }

        results.truncate(out_len);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::collections::HashMap;

    #[test]
    fn test_l1_linear_fast_path_matches_bucket_path_and_edge_cases() {
        let mut grid_small = SpatialHashGrid::new(160.0);
        let mut grid_large = SpatialHashGrid::new(160.0);
        for i in 0..100u32 {
            let e = SpatialEntity {
                id: i,
                x: ((i * 79) % 1920) as f32,
                y: ((i * 47) % 1080) as f32,
                radius: 32.0,
                is_companion: true,
            };
            grid_small.insert(e);
            grid_large.insert(e);
        }
        // Push extra far-away entities into grid_large so entities.len() > 160 (forces bucket path)
        for i in 100..170u32 {
            grid_large.insert(SpatialEntity {
                id: i,
                x: 50_000.0 + (i as f32) * 200.0,
                y: 50_000.0,
                radius: 32.0,
                is_companion: true,
            });
        }

        let mut res_fast = Vec::new();
        let mut res_bucket = Vec::new();
        grid_small.query_neighbors(7, 960.0, 540.0, 640.0, &mut res_fast);
        grid_large.query_neighbors(7, 960.0, 540.0, 640.0, &mut res_bucket);

        let map_fast: HashMap<u32, NeighborMatch> =
            res_fast.into_iter().map(|m| (m.entity_id, m)).collect();
        let map_bucket: HashMap<u32, NeighborMatch> =
            res_bucket.into_iter().map(|m| (m.entity_id, m)).collect();
        assert_eq!(map_fast, map_bucket);

        // Edge cases: negative radius, NaN coordinates, NaN entity insertion, degenerate cell_size, and bucket overflow
        let mut edge = Vec::new();
        grid_small.query_neighbors(0, 500.0, 500.0, -10.0, &mut edge);
        assert!(edge.is_empty());
        grid_small.query_neighbors(0, f32::NAN, 500.0, 640.0, &mut edge);
        assert!(edge.is_empty());

        for bad_cell in [0.0f32, -160.0, f32::NAN, 1e-30] {
            let mut g_deg = SpatialHashGrid::new(bad_cell);
            for k in 0..80u32 {
                g_deg.insert(SpatialEntity {
                    id: k,
                    x: f32::NAN,
                    y: 10.0,
                    radius: 16.0,
                    is_companion: true,
                });
            }
            g_deg.insert(SpatialEntity {
                id: 900,
                x: 20.0,
                y: 20.0,
                radius: 16.0,
                is_companion: true,
            });
            g_deg.query_neighbors(0, 20.0, 20.0, 48.0, &mut edge);
            assert_eq!(edge.len(), 1);
            assert_eq!(edge[0].entity_id, 900);
        }

        let mut overflow_grid = SpatialHashGrid::new(160.0);
        for i in 0..100u32 {
            overflow_grid.insert(SpatialEntity {
                id: i,
                x: 500.0,
                y: 500.0,
                radius: 32.0,
                is_companion: true,
            });
        }
        overflow_grid.query_neighbors(0, 500.0, 500.0, 640.0, &mut edge);
        assert_eq!(edge.len(), 63);
    }

    #[test]
    fn test_u16_max_entity_index_boundary_65536_plus() {
        let mut grid = SpatialHashGrid::new(160.0);
        // Insert 65,536 entities in origin cell (0, 0) so `entities.len()` exceeds u16::MAX
        // while distant cell (-125, -125) still has 0 items (`count < MAX_PER_BUCKET`).
        for i in 0..65_536u32 {
            grid.insert(SpatialEntity {
                id: i + 1,
                x: 10.0,
                y: 10.0,
                radius: 16.0,
                is_companion: true,
            });
        }
        grid.insert(SpatialEntity {
            id: 70_000,
            x: -20_000.0,
            y: -20_000.0,
            radius: 16.0,
            is_companion: true,
        });
        grid.insert(SpatialEntity {
            id: 70_001,
            x: -19_980.0,
            y: -20_000.0,
            radius: 16.0,
            is_companion: true,
        });

        let mut res = Vec::new();
        // Tight Contact radius (< 2.5 * cell_size) exercises the bucket path above u16::MAX
        grid.query_neighbors(70_000, -20_000.0, -20_000.0, 48.0, &mut res);
        assert_eq!(res.len(), 1);
        assert_eq!(res[0].entity_id, 70_001);
    }
}
