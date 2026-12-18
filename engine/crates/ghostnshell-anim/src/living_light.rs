use serde::{Deserialize, Serialize};

// =========================================================================
// 1. Living Light Contact Shadow
// =========================================================================

/// Computed contact shadow parameters based on companion elevation and altitude.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct ContactShadow {
    pub shadow_y: f32,
    pub opacity: f32,
    pub scale_x: f32,
    pub scale_y: f32,
    pub blur_radius: f32,
}

impl Default for ContactShadow {
    fn default() -> Self {
        Self {
            shadow_y: 0.0,
            opacity: 0.45,
            scale_x: 1.0,
            scale_y: 0.25,
            blur_radius: 8.0,
        }
    }
}

impl ContactShadow {
    /// Calculate contact shadow dynamically from character position relative to floor.
    pub fn compute(companion_y: f32, floor_y: f32, base_scale: f32, base_opacity: f32) -> Self {
        let altitude = (floor_y - companion_y).max(0.0);
        let max_height = 600.0;
        let alt_norm = (altitude / max_height).clamp(0.0, 1.0);

        // Opacity drops smoothly to zero with distance from ground
        let opacity = base_opacity * (1.0 - alt_norm);

        // Shadow expands laterally and blurs as distance increases
        let scale_x = base_scale * (1.0 + alt_norm * 0.75);
        let scale_y = base_scale * 0.25 * (1.0 + alt_norm * 0.50);
        let blur_radius = 6.0 + alt_norm * 24.0;

        Self {
            shadow_y: floor_y - 2.0,
            opacity: opacity.max(0.0),
            scale_x,
            scale_y,
            blur_radius,
        }
    }
}

// =========================================================================
// 2. Squash & Stretch Harmonic Spring
// =========================================================================

/// Damped harmonic oscillator simulating physical squash and stretch deformation.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct HarmonicSpring {
    pub position: f32,
    pub velocity: f32,
    pub target: f32,
    pub stiffness: f32, // k
    pub damping: f32,   // c
    pub mass: f32,      // m
}

impl Default for HarmonicSpring {
    fn default() -> Self {
        Self {
            position: 0.0,
            velocity: 0.0,
            target: 0.0,
            stiffness: 180.0,
            damping: 14.0, // Near critical damping for natural jelly-like snap
            mass: 1.0,
        }
    }
}

impl HarmonicSpring {
    pub fn new(stiffness: f32, damping: f32, mass: f32) -> Self {
        Self {
            position: 0.0,
            velocity: 0.0,
            target: 0.0,
            stiffness,
            damping,
            mass: mass.max(0.001),
        }
    }

    /// Apply an instantaneous velocity impulse (e.g. on impact or jump takeoff).
    pub fn apply_impulse(&mut self, impulse: f32) {
        self.velocity += impulse;
    }

    /// Step simulation forward by dt seconds.
    pub fn update(&mut self, dt: f32) {
        let dt_clamped = dt.clamp(0.0001, 0.1);
        let displacement = self.position - self.target;
        let spring_force = -self.stiffness * displacement;
        let damping_force = -self.damping * self.velocity;
        let acceleration = (spring_force + damping_force) / self.mass;

        self.velocity += acceleration * dt_clamped;
        self.position += self.velocity * dt_clamped;

        // Settling threshold
        if displacement.abs() < 0.0001 && self.velocity.abs() < 0.0001 {
            self.position = self.target;
            self.velocity = 0.0;
        }
    }

    /// Convert displacement into volume-preserving (scale_x, scale_y) factors.
    pub fn get_deformation_scales(&self) -> (f32, f32) {
        // Position represents vertical compression (negative) or elongation (positive)
        let scale_y = (1.0 + self.position).clamp(0.4, 2.5);
        // Conserve 2D area/volume: scale_x = 1 / scale_y
        let scale_x = 1.0 / scale_y;
        (scale_x, scale_y)
    }
}

// =========================================================================
// 3. Aura States
// =========================================================================

/// Aura illumination states for Living Light companion presence.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
pub enum AuraState {
    None,
    Glow,
    Charged,
    Supercharged,
}

impl AuraState {
    pub fn intensity(&self) -> f32 {
        match self {
            Self::None => 0.0,
            Self::Glow => 0.35,
            Self::Charged => 0.70,
            Self::Supercharged => 1.00,
        }
    }

    pub fn radius_px(&self) -> f32 {
        match self {
            Self::None => 0.0,
            Self::Glow => 32.0,
            Self::Charged => 64.0,
            Self::Supercharged => 108.0,
        }
    }

    pub fn pulse_frequency_hz(&self) -> f32 {
        match self {
            Self::None => 0.0,
            Self::Glow => 1.0,
            Self::Charged => 2.5,
            Self::Supercharged => 5.0,
        }
    }

    pub fn base_color(&self) -> [f32; 4] {
        match self {
            Self::None => [0.0, 0.0, 0.0, 0.0],
            Self::Glow => [0.85, 0.80, 1.0, 0.35], // Soft starlight violet
            Self::Charged => [0.30, 0.85, 1.0, 0.70], // Hextech electric cyan
            Self::Supercharged => [1.0, 0.80, 0.20, 1.0], // Supercharged golden flare
        }
    }

    /// Computes pulsating aura intensity at elapsed time t.
    pub fn evaluate_pulse(&self, elapsed_seconds: f32) -> f32 {
        if *self == Self::None {
            return 0.0;
        }
        let freq = self.pulse_frequency_hz();
        let base = self.intensity();
        let wave = (elapsed_seconds * freq * std::f32::consts::TAU).sin() * 0.15;
        (base + wave).clamp(0.0, 1.0)
    }
}

// =========================================================================
// 4. Particle Motes Emitter
// =========================================================================

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ParticleMote {
    pub x: f32,
    pub y: f32,
    pub vx: f32,
    pub vy: f32,
    pub lifetime_sec: f32,
    pub max_lifetime_sec: f32,
    pub alpha: f32,
    pub size: f32,
    pub color: [f32; 4],
}

impl ParticleMote {
    pub fn is_alive(&self) -> bool {
        self.lifetime_sec < self.max_lifetime_sec
    }

    pub fn update(&mut self, dt: f32) {
        self.lifetime_sec += dt;
        self.x += self.vx * dt;
        self.y += self.vy * dt;

        // Upward air drag & gentle deceleration
        self.vy += -9.8 * 0.1 * dt;

        let progress = (self.lifetime_sec / self.max_lifetime_sec).clamp(0.0, 1.0);
        // Fade in then fade out
        if progress < 0.2 {
            self.alpha = progress / 0.2;
        } else {
            self.alpha = (1.0 - progress) / 0.8;
        }
    }
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct MoteEmitter {
    pub motes: Vec<ParticleMote>,
    pub spawn_accumulator: f32,
    pub max_particles: usize,
    pub seed: u64,
}

impl Default for MoteEmitter {
    fn default() -> Self {
        Self {
            motes: Vec::new(),
            spawn_accumulator: 0.0,
            max_particles: 64,
            seed: 0xCAFE_BABE,
        }
    }
}

impl MoteEmitter {
    pub fn new(max_particles: usize) -> Self {
        Self {
            motes: Vec::with_capacity(max_particles),
            spawn_accumulator: 0.0,
            max_particles,
            seed: 0x1234_5678,
        }
    }

    fn pseudo_random(&mut self) -> f32 {
        self.seed = self.seed.wrapping_mul(6364136223846793005).wrapping_add(1);
        ((self.seed >> 32) as u32 as f32) / (u32::MAX as f32)
    }

    #[inline]
    pub fn update(&mut self, dt: f32, center_x: f32, center_y: f32, aura: AuraState) {
        if aura == AuraState::None && self.motes.is_empty() {
            return;
        }

        // Update existing particles in-place and swap_remove expired ones (O(N), zero closure/shift overhead)
        let mut i = 0;
        while i < self.motes.len() {
            self.motes[i].update(dt);
            if self.motes[i].is_alive() {
                i += 1;
            } else {
                self.motes.swap_remove(i);
            }
        }

        if aura == AuraState::None {
            return;
        }

        // Spawn rate scales with aura state
        let spawn_rate = match aura {
            AuraState::None => 0.0,
            AuraState::Glow => 6.0,
            AuraState::Charged => 18.0,
            AuraState::Supercharged => 45.0,
        };

        self.spawn_accumulator += dt * spawn_rate;
        if self.motes.len() >= self.max_particles {
            self.spawn_accumulator = self.spawn_accumulator.min(1.0);
            return;
        }
        let color = aura.base_color();

        while self.spawn_accumulator >= 1.0 && self.motes.len() < self.max_particles {
            self.spawn_accumulator -= 1.0;
            let offset_x = (self.pseudo_random() - 0.5) * 60.0;
            let offset_y = (self.pseudo_random() - 0.5) * 60.0;
            let vx = (self.pseudo_random() - 0.5) * 20.0;
            let vy = -20.0 - self.pseudo_random() * 30.0; // Float upward
            let lifetime = 1.0 + self.pseudo_random() * 1.5;
            let size = 2.0 + self.pseudo_random() * 3.5;

            self.motes.push(ParticleMote {
                x: center_x + offset_x,
                y: center_y + offset_y,
                vx,
                vy,
                lifetime_sec: 0.0,
                max_lifetime_sec: lifetime,
                alpha: 0.0,
                size,
                color,
            });
        }
    }
}

// =========================================================================
// 5. Sound & Shader Hook Event Dispatch
// =========================================================================

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum HookEventType {
    Footstep,
    Jump,
    Land,
    CastSpell,
    Cheer,
    Clash,
    Custom(String),
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct HookEvent {
    pub event_type: HookEventType,
    pub companion_id: u32,
    pub timestamp_ms: u64,
    pub intensity: f32,
    pub tag: String,
}

#[derive(Debug, Default, Clone)]
pub struct HookDispatcher {
    events: Vec<HookEvent>,
}

impl HookDispatcher {
    pub fn new() -> Self {
        Self { events: Vec::new() }
    }

    pub fn dispatch(&mut self, event: HookEvent) {
        self.events.push(event);
    }

    pub fn drain_events(&mut self) -> Vec<HookEvent> {
        std::mem::take(&mut self.events)
    }

    pub fn has_events(&self) -> bool {
        !self.events.is_empty()
    }
}

// =========================================================================
// 6. Extensible JSON Action Visual Hooks (Lighting / Aura / Spring / Shader)
// =========================================================================

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ActionVisualHook {
    pub action_id: String,
    pub aura_state: AuraState,
    #[serde(default)]
    pub aura_color_override: Option<[f32; 4]>,
    #[serde(default)]
    pub spring_impulse: f32,
    #[serde(default = "default_shadow_scale")]
    pub contact_shadow_scale: f32,
    #[serde(default)]
    pub emit_particles: bool,
    #[serde(default)]
    pub sound_tag: Option<String>,
    #[serde(default)]
    pub shader_preset: Option<String>,
}

fn default_shadow_scale() -> f32 {
    1.0
}

impl ActionVisualHook {
    pub fn new(action_id: impl Into<String>, aura_state: AuraState, spring_impulse: f32) -> Self {
        Self {
            action_id: action_id.into(),
            aura_state,
            aura_color_override: None,
            spring_impulse,
            contact_shadow_scale: 1.0,
            emit_particles: aura_state != AuraState::None,
            sound_tag: None,
            shader_preset: None,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct ActionVisualHookRegistry {
    pub hooks: std::collections::HashMap<String, ActionVisualHook>,
}

impl ActionVisualHookRegistry {
    pub fn with_builtins() -> Self {
        let mut reg = Self {
            hooks: std::collections::HashMap::new(),
        };
        reg.register(ActionVisualHook {
            action_id: "eat_popcorn".to_string(),
            aura_state: AuraState::Glow,
            aura_color_override: Some([1.0, 0.88, 0.42, 0.45]),
            spring_impulse: 1.2,
            contact_shadow_scale: 1.05,
            emit_particles: true,
            sound_tag: Some("popcorn_crunch".to_string()),
            shader_preset: Some("warm_cinema_bloom".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "wand_duel".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([0.20, 0.95, 0.65, 0.78]),
            spring_impulse: 2.4,
            contact_shadow_scale: 1.15,
            emit_particles: true,
            sound_tag: Some("wand_spark".to_string()),
            shader_preset: Some("hextech_arcane_flare".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "expelliarmus".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([1.0, 0.25, 0.25, 0.90]),
            spring_impulse: 3.0,
            contact_shadow_scale: 1.20,
            emit_particles: true,
            sound_tag: Some("spell_scarlet".to_string()),
            shader_preset: Some("scarlet_disarm_arc".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "serpensortia".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([0.16, 0.88, 0.52, 0.90]),
            spring_impulse: 2.8,
            contact_shadow_scale: 1.20,
            emit_particles: true,
            sound_tag: Some("spell_emerald".to_string()),
            shader_preset: Some("slytherin_emerald_arc".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "zero_g_singularity".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([0.66, 0.33, 0.97, 0.95]),
            spring_impulse: -1.8,
            contact_shadow_scale: 0.65,
            emit_particles: true,
            sound_tag: Some("singularity_hum".to_string()),
            shader_preset: Some("orbital_singularity_ring".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "couple_kiss".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([0.96, 0.45, 0.71, 0.75]),
            spring_impulse: 1.5,
            contact_shadow_scale: 1.0,
            emit_particles: true,
            sound_tag: Some("heart_chime".to_string()),
            shader_preset: Some("pastel_heart_glow".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "gear_5_transform".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([1.0, 0.96, 0.82, 0.98]),
            spring_impulse: 3.4,
            contact_shadow_scale: 1.30,
            emit_particles: true,
            sound_tag: Some("drums_of_liberation".to_string()),
            shader_preset: Some("nika_cloud_radiance".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "bajrang_dawn_punch".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([1.0, 0.32, 0.22, 0.95]),
            spring_impulse: -3.2,
            contact_shadow_scale: 1.45,
            emit_particles: true,
            sound_tag: Some("bajrang_impact".to_string()),
            shader_preset: Some("haki_lightning_flare".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "drums_of_liberation".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([1.0, 0.90, 0.55, 0.85]),
            spring_impulse: 2.2,
            contact_shadow_scale: 1.15,
            emit_particles: true,
            sound_tag: Some("nika_heartbeat".to_string()),
            shader_preset: Some("sun_drum_pulse".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "conquerors_haki".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([0.88, 0.12, 0.25, 0.92]),
            spring_impulse: 2.8,
            contact_shadow_scale: 1.25,
            emit_particles: true,
            sound_tag: Some("haki_burst".to_string()),
            shader_preset: Some("crimson_haki_shockwave".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "eva_entry_plug_boarding".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([0.38, 0.86, 1.0, 0.82]),
            spring_impulse: 1.6,
            contact_shadow_scale: 0.90,
            emit_particles: true,
            sound_tag: Some("lcl_synchro".to_string()),
            shader_preset: Some("lcl_neural_bloom".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "at_field_barrier".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([1.0, 0.62, 0.18, 0.92]),
            spring_impulse: 2.5,
            contact_shadow_scale: 1.20,
            emit_particles: true,
            sound_tag: Some("at_field_hum".to_string()),
            shader_preset: Some("octagonal_phase_prism".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "lance_of_longinus_throw".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([0.95, 0.14, 0.28, 0.95]),
            spring_impulse: 3.0,
            contact_shadow_scale: 1.25,
            emit_particles: true,
            sound_tag: Some("longinus_sonic".to_string()),
            shader_preset: Some("crimson_helix_lance".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "playful_toss".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([0.55, 0.82, 1.0, 0.72]),
            spring_impulse: 2.6,
            contact_shadow_scale: 1.10,
            emit_particles: true,
            sound_tag: Some("playful_whoosh".to_string()),
            shader_preset: Some("kinetic_arc_ribbon".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "deploy_into_shell".to_string(),
            aura_state: AuraState::Supercharged,
            aura_color_override: Some([0.22, 0.70, 0.59, 0.95]),
            spring_impulse: 3.2,
            contact_shadow_scale: 1.35,
            emit_particles: true,
            sound_tag: Some("ghostshell_deploy_sync".to_string()),
            shader_preset: Some("radial_teal_sync_pulse".to_string()),
        });
        reg.register(ActionVisualHook {
            action_id: "eject_ghost".to_string(),
            aura_state: AuraState::Charged,
            aura_color_override: Some([0.49, 0.91, 0.82, 0.85]),
            spring_impulse: -2.0,
            contact_shadow_scale: 0.75,
            emit_particles: true,
            sound_tag: Some("ghostshell_spirit_eject".to_string()),
            shader_preset: Some("ethereal_spirit_mist".to_string()),
        });
        reg
    }

    pub fn register(&mut self, hook: ActionVisualHook) {
        self.hooks.insert(hook.action_id.to_ascii_lowercase(), hook);
    }

    pub fn resolve(&self, action_id: &str) -> Option<&ActionVisualHook> {
        self.hooks.get(&action_id.to_ascii_lowercase())
    }

    pub fn load_json(&mut self, json_str: &str) -> Result<usize, String> {
        if let Ok(list) = serde_json::from_str::<Vec<ActionVisualHook>>(json_str) {
            let count = list.len();
            for h in list {
                self.register(h);
            }
            return Ok(count);
        }
        let single: ActionVisualHook = serde_json::from_str(json_str)
            .map_err(|e| format!("Invalid ActionVisualHook JSON: {e}"))?;
        self.register(single);
        Ok(1)
    }

    pub fn export_json(&self) -> Result<String, String> {
        let mut list: Vec<&ActionVisualHook> = self.hooks.values().collect();
        list.sort_by(|a, b| a.action_id.cmp(&b.action_id));
        serde_json::to_string_pretty(&list).map_err(|e| e.to_string())
    }
}
