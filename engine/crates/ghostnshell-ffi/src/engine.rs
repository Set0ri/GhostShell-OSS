use ghostnshell_ai::{
    AiProvider, AtomicBudgetEngine, BudgetExecutionOutcome, DynamicAiModelHub, KeyStorage,
    LocalGemmaManager, LocalGemmaStatus,
};
use ghostnshell_anim::{
    ActionVisualHookRegistry, AuraState, ContactShadow, HarmonicSpring, HookDispatcher, HookEvent,
    HookEventType, MoteEmitter,
};
use ghostnshell_catalog::{ComposableStore, ShellManifest, ShellRegistry, SortField, SortOrder};
use ghostnshell_core::group;
use ghostnshell_core::kinematics::{KinematicIntegrator, ScreenBoundaries};
use ghostnshell_core::performance::PerformanceMode;
use ghostnshell_core::snapshot::CompanionStateSnapshot;
use ghostnshell_core::state::LocomotionState;
use ghostnshell_lab::{
    CharacterStudioStateMachine, ComponentMetadata, DebouncedSettingsStore, EffectiveSettings,
    ErrorSeverity, GenUiLookupEngine, InboundMcpServer, McpClientBridge, TelemetryHudSnapshot,
    TelemetryLab,
};
use ghostnshell_persistence::ring_buffer::{EngineEvent, SpmcRingBuffer};
use ghostnshell_persistence::wal::CheckpointWal;
use ghostnshell_spatial::boundaries::BoundaryDetector;
use ghostnshell_spatial::grid::{SpatialEntity, SpatialHashGrid};
use ghostnshell_spatial::items::{CollectibleItem, ItemState, ItemType};
use ghostnshell_swarm::{
    BehaviorAction, BumpCollisionEngine, CharacterSubsetEngine, CoupleProgressionState,
    CoupleStage, CustomBehaviorEngine, CustomBehaviorRule, DuelResult, FormationLayout,
    FormationSlot, FoveatedPerceptionSystem, GenericGroupBehavior, GenericGroupBehaviorResult,
    GenericGroupPlayEngine, OrbiGroupEngine, OrbiGroupInteractionResult, OrbiGroupStage,
    PersistentAiNamesService, RivalryRomanceEngine, SafeLinearMacroEngine, SquadAssemblyEngine,
    SwarmFoveatedTier, WandDuelEngine, DEFAULT_RECOIL_DAMPING, VANGUARD_SQUAD,
};
use ghostnshell_ui::{
    BubbleClickResult, ControlLeaseManager, ControlPriority, MicPortState, MultimodalSensoryHub,
    ShellUiEvent, ShellUiStateMachine,
};
use std::collections::HashMap;

use ghostnshell_core::{BehaviorArchetype, PhysicalBehaviorPreset};
use ghostnshell_lab::settings_cascade::{
    CharacterDefaultProfile, ChatAiMode, ChatDisplayMode, PhysicalBehavior, SpeechCadence,
};
use ghostnshell_persistence::ForagingStatsManager;

mod air_ride;
mod group_motion;
mod orbi_motion;
mod surface_motion;
use orbi_motion::PairMotion;

/// Maximum pinned zero-copy companion snapshot slots exported across C-ABI / JNI / Swift.
pub const MAX_SNAPSHOT_SLOTS: usize = 256;

#[derive(Debug, Clone)]
pub struct ActiveGroupRace {
    pub runners: Vec<u32>,
    pub dir: f32,
    pub remaining_sec: f32,
}

#[derive(Debug, Clone)]
pub struct ActiveLeapfrog {
    pub participants: Vec<u32>,
    pub dir: f32,
    pub hops_remaining: u8,
    pub hop_cooldown_sec: f32,
}

/// Central GhostNShell 2.0 Shared Native Engine Instance.
pub struct SharedGhostEngine {
    pub width: i16,
    pub height: i16,
    pub bounds: ScreenBoundaries,
    pub companions: Vec<CompanionStateSnapshot>,
    pub companion_shell_ids: HashMap<u32, String>,
    pub integrators: HashMap<u32, KinematicIntegrator>,
    pub spatial_grid: SpatialHashGrid,
    pub boundary_detector: BoundaryDetector,
    pub performance_mode: PerformanceMode,
    pub ring_buffer: SpmcRingBuffer,
    pub items: Vec<CollectibleItem>,
    pub checkpoint_wal: Option<CheckpointWal>,
    // Living Light & Animation Engine hooks
    pub catalog: ShellRegistry,
    pub store: ComposableStore,
    pub hook_dispatcher: HookDispatcher,
    pub visual_hooks: ActionVisualHookRegistry,
    pub springs: HashMap<u32, HarmonicSpring>,
    pub auras: HashMap<u32, AuraState>,
    pub emitters: HashMap<u32, MoteEmitter>,
    pub elapsed_seconds: f32,
    // AI Hub, Local Gemma & Budget Engine
    pub ai_keys: std::sync::Arc<KeyStorage>,
    pub ai_hub: std::sync::Arc<DynamicAiModelHub>,
    pub local_gemma: std::sync::Arc<LocalGemmaManager>,
    pub budget_engine: AtomicBudgetEngine,
    // Swarm Behaviors & Macro Engine (M4)
    pub duel_engine: WandDuelEngine,
    pub romance_state: CoupleProgressionState,
    pub foraging_stats: ForagingStatsManager,
    pub persisted_names: PersistentAiNamesService,
    pub custom_behavior_engine: CustomBehaviorEngine,
    pub active_rival_a_id: Option<u32>,
    pub active_rival_b_id: Option<u32>,
    pub active_speeches: HashMap<u32, (String, f32)>,
    pub active_actions: HashMap<u32, (String, f32)>,
    pub pair_dialogue_cooldowns: HashMap<(u32, u32), f32>,
    pub bump_cooldowns: HashMap<(u32, u32), f32>,
    pub rule_cooldowns: HashMap<(u32, String), f32>,
    pub straw_hat_assembled: bool,
    pub vanguard_assembled: bool,
    pub orbi_assembled: bool,
    pub orbi_group_stage_index: usize,
    pub orbi_comfort_flip: bool,
    orbi_motion: Option<PairMotion>,
    routes: HashMap<u32, surface_motion::Route>,
    flights: HashMap<u32, air_ride::Flight>,
    /// Stacked rider -> (carrier_id, offset_y, remaining_sec)
    pub stack_links: HashMap<u32, (u32, f32, f32)>,
    pub active_group_race: Option<ActiveGroupRace>,
    pub active_leapfrog: Option<ActiveLeapfrog>,
    pub generic_group_play_index: usize,
    // Floating UI & UX State Machine (M4)
    pub ui_state_machines: HashMap<u32, ShellUiStateMachine>,
    pub control_leases: HashMap<u32, ControlLeaseManager>,
    pub multimodal_hub: MultimodalSensoryHub,
    // Settings, Lab, Studio, GenUI & MCP Bridge (M5)
    pub settings_store: DebouncedSettingsStore,
    pub telemetry_lab: TelemetryLab,
    pub character_studio: CharacterStudioStateMachine,
    pub genui_engine: GenUiLookupEngine,
    pub mcp_client: std::sync::Arc<McpClientBridge>,
    pub inbound_mcp: InboundMcpServer,
    // Pinned fixed-address 256-slot contiguous snapshot buffer for zero-copy host export
    pub snapshot_buffer: Box<[CompanionStateSnapshot; MAX_SNAPSHOT_SLOTS]>,
    pub snapshot_count: usize,
    // High-Frequency SPSC Triple-Buffer Datapath (Approved Protocol)
    pub buffer_pool: std::sync::Arc<crate::triple_buffer::PinnedBufferPool>,
    pub producer_lock: std::sync::Arc<parking_lot::Mutex<crate::triple_buffer::ProducerState>>,
    pub producer_idx: usize,
    pub is_poisoned: bool,
    // v1 Parity: per-companion runtime scale, pin/snooze locks & autonomous sky-drop spawner
    pub companion_scales: HashMap<u32, f32>,
    pub pinned_companions: std::collections::HashSet<u32>,
    pub snoozed_companions: std::collections::HashSet<u32>,
    pub auto_item_timer: f32,
    pub auto_item_counter: u32,
    pub spatial_grid_dirty: bool,
}

// Wrap the unbounded frame count before the snapshot's saturating u16 cast.
fn clip_frame(phase_seconds: f32, fps: f32, frames: u16) -> u16 {
    ((phase_seconds * fps).floor() % f32::from(frames.max(1))) as u16
}

impl SharedGhostEngine {
    pub fn new(width: u32, height: u32) -> Self {
        let w = width.clamp(320, 7680) as i16;
        let h = height.clamp(240, 4320) as i16;
        let bounds = ScreenBoundaries {
            min_x: 0.0,
            max_x: w as f32,
            min_y: 0.0,
            max_y: h as f32,
        };

        let buffer_pool = crate::triple_buffer::PinnedBufferPool::new();
        let producer_lock = std::sync::Arc::new(parking_lot::Mutex::new(
            crate::triple_buffer::ProducerState::new(buffer_pool.clone()),
        ));

        let mut engine = Self {
            width: w,
            height: h,
            bounds,
            companions: Vec::with_capacity(32),
            companion_shell_ids: HashMap::new(),
            integrators: HashMap::new(),
            spatial_grid: SpatialHashGrid::new(160.0),
            boundary_detector: BoundaryDetector::default(),
            performance_mode: PerformanceMode::Balanced,
            ring_buffer: SpmcRingBuffer::new(),
            items: Vec::new(),
            checkpoint_wal: None,
            catalog: ShellRegistry::new(),
            store: ComposableStore::new(),
            hook_dispatcher: HookDispatcher::new(),
            visual_hooks: ActionVisualHookRegistry::with_builtins(),
            springs: HashMap::new(),
            auras: HashMap::new(),
            emitters: HashMap::new(),
            elapsed_seconds: 0.0,
            ai_keys: std::sync::Arc::new(KeyStorage::new()),
            ai_hub: std::sync::Arc::new(DynamicAiModelHub::new()),
            local_gemma: std::sync::Arc::new(LocalGemmaManager::default()),
            budget_engine: AtomicBudgetEngine::new(1.00),
            duel_engine: WandDuelEngine::new(),
            romance_state: CoupleProgressionState::default(),
            foraging_stats: ForagingStatsManager::new(),
            persisted_names: PersistentAiNamesService::new(),
            custom_behavior_engine: CustomBehaviorEngine::new(),
            active_rival_a_id: None,
            active_rival_b_id: None,
            active_speeches: HashMap::new(),
            active_actions: HashMap::new(),
            pair_dialogue_cooldowns: HashMap::new(),
            bump_cooldowns: HashMap::new(),
            rule_cooldowns: HashMap::new(),
            straw_hat_assembled: false,
            vanguard_assembled: false,
            orbi_assembled: false,
            orbi_group_stage_index: 0,
            orbi_comfort_flip: false,
            orbi_motion: None,
            routes: HashMap::new(),
            flights: HashMap::new(),
            stack_links: HashMap::new(),
            active_group_race: None,
            active_leapfrog: None,
            generic_group_play_index: 0,
            ui_state_machines: HashMap::new(),
            control_leases: HashMap::new(),
            multimodal_hub: MultimodalSensoryHub::new(),
            settings_store: DebouncedSettingsStore::new(),
            telemetry_lab: TelemetryLab::new(),
            character_studio: CharacterStudioStateMachine::new(),
            genui_engine: GenUiLookupEngine::new_with_default_catalog(),
            mcp_client: std::sync::Arc::new(McpClientBridge::new()),
            inbound_mcp: InboundMcpServer::new(),
            snapshot_buffer: Box::new([CompanionStateSnapshot::default(); MAX_SNAPSHOT_SLOTS]),
            snapshot_count: 0,
            buffer_pool,
            producer_lock,
            producer_idx: 1,
            is_poisoned: false,
            companion_scales: HashMap::new(),
            pinned_companions: std::collections::HashSet::new(),
            snoozed_companions: std::collections::HashSet::new(),
            auto_item_timer: 0.0,
            auto_item_counter: 50_000,
            spatial_grid_dirty: true,
        };
        engine.populate_builtin_character_defaults();
        engine
    }

    /// Registers distinct, lore-accurate `CharacterDefaultProfile`s for all canonical shells
    /// in `self.catalog` (preserving any already-registered profile via `or_insert_with`).
    pub fn populate_builtin_character_defaults(&mut self) {
        let shells: Vec<(String, String, String)> = self
            .catalog
            .get_all()
            .into_iter()
            .map(|s| {
                (
                    s.id.clone(),
                    s.default_archetype.clone(),
                    s.theme.name.clone(),
                )
            })
            .collect();

        for (id, archetype, theme_name) in shells {
            self.settings_store
                .cascade
                .character_defaults
                .entry(id.clone())
                .or_insert_with(|| Self::builtin_character_profile(&id, &archetype, &theme_name));
        }
    }

    fn builtin_character_profile(
        id: &str,
        archetype: &str,
        theme_name: &str,
    ) -> CharacterDefaultProfile {
        let (default_chat_ai, default_speech_cadence, default_physical_behavior) = match id {
            "ghostshell" => (
                ChatAiMode::Generative,
                SpeechCadence::Active,
                PhysicalBehavior::Active,
            ),
            "ghostshell_ghost" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Balanced,
            ),
            "antigravity" | "aria" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Balanced,
            ),
            "cyber_ta" => (
                ChatAiMode::Antigravity,
                SpeechCadence::Active,
                PhysicalBehavior::Balanced,
            ),
            "serpent_heiress" | "serpent_duelist" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "lightning_wizard" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Active,
            ),
            "rubber_pirate" | "elastic_captain" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Active,
            ),
            "sun_liberator" => (
                ChatAiMode::Generative,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "plugsuit_pilot_zero" => (
                ChatAiMode::Generative,
                SpeechCadence::Zen,
                PhysicalBehavior::Zen,
            ),
            "triple_blade_wanderer" => (
                ChatAiMode::Static,
                SpeechCadence::Idle,
                PhysicalBehavior::Zen,
            ),
            "flora_archaeologist" => (
                ChatAiMode::Generative,
                SpeechCadence::Zen,
                PhysicalBehavior::Chill,
            ),
            "candy_reindeer" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Emotional,
            ),
            "weather_navigator" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Balanced,
            ),
            "flame_chef" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "slingshot_inventor" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Chill,
            ),
            "iron_shipwright" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Emotional,
            ),
            "soul_bard" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Balanced,
            ),
            "ocean_helmsman" => (
                ChatAiMode::Static,
                SpeechCadence::Zen,
                PhysicalBehavior::Zen,
            ),
            "room_surgeon" => (
                ChatAiMode::Static,
                SpeechCadence::Idle,
                PhysicalBehavior::Chill,
            ),
            "limitless_sorcerer" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Active,
            ),
            "chaos_cannon" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "impact_brawler" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Active,
            ),
            "elemental_avatar" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Active,
            ),
            "starlight_witch" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Balanced,
            ),
            "spotlight_dancer" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "pip" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Emotional,
            ),
            "hex_sheriff" => (
                ChatAiMode::Generative,
                SpeechCadence::Zen,
                PhysicalBehavior::Balanced,
            ),
            "cyra" => (
                ChatAiMode::Generative,
                SpeechCadence::Idle,
                PhysicalBehavior::Balanced,
            ),
            "mentor_ta" => (
                ChatAiMode::Generative,
                SpeechCadence::Active,
                PhysicalBehavior::Chill,
            ),
            "custom_holo_core" => (
                ChatAiMode::Antigravity,
                SpeechCadence::Zen,
                PhysicalBehavior::Balanced,
            ),
            "chronobreak_scout" => (
                ChatAiMode::Generative,
                SpeechCadence::Active,
                PhysicalBehavior::Active,
            ),
            "gilded_counselor" => (
                ChatAiMode::Generative,
                SpeechCadence::Zen,
                PhysicalBehavior::Chill,
            ),
            "vesper" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Zen,
            ),
            "forest_automaton" => (
                ChatAiMode::Static,
                SpeechCadence::Zen,
                PhysicalBehavior::Chill,
            ),
            "cosmic_singularity" => (
                ChatAiMode::Generative,
                SpeechCadence::Zen,
                PhysicalBehavior::Zen,
            ),
            "gentle_fist_maiden" => (
                ChatAiMode::Static,
                SpeechCadence::Idle,
                PhysicalBehavior::Chill,
            ),
            "bamboo_maiden" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Emotional,
            ),
            "horned_darling" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Active,
            ),
            "ignis" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Emotional,
            ),
            "kaori" => (
                ChatAiMode::Generative,
                SpeechCadence::Emotional,
                PhysicalBehavior::Balanced,
            ),
            "knight" => (
                ChatAiMode::Static,
                SpeechCadence::Zen,
                PhysicalBehavior::Active,
            ),
            "orbi_navy" => (
                ChatAiMode::Generative,
                SpeechCadence::Chill,
                PhysicalBehavior::Chill,
            ),
            "orbi_pink" => (
                ChatAiMode::Generative,
                SpeechCadence::Emotional,
                PhysicalBehavior::Balanced,
            ),
            "key_wanderer" => (
                ChatAiMode::Static,
                SpeechCadence::Active,
                PhysicalBehavior::Balanced,
            ),
            "viper" => (
                ChatAiMode::Generative,
                SpeechCadence::Idle,
                PhysicalBehavior::Active,
            ),
            "ruby_fashionista" => (
                ChatAiMode::Static,
                SpeechCadence::Chill,
                PhysicalBehavior::Chill,
            ),
            "hoodie_cutie" => (
                ChatAiMode::Static,
                SpeechCadence::Emotional,
                PhysicalBehavior::Chill,
            ),
            _ => {
                let chat = if theme_name.contains("Cosmic")
                    || theme_name.contains("Cyber")
                    || theme_name.contains("Holo")
                {
                    ChatAiMode::Generative
                } else {
                    ChatAiMode::Static
                };
                match archetype.to_ascii_uppercase().as_str() {
                    "HYPERACTIVE" => (chat, SpeechCadence::Active, PhysicalBehavior::Active),
                    "DYNAMIC_RUSHER" => (chat, SpeechCadence::Chill, PhysicalBehavior::Active),
                    "COSMIC_FLOAT" => (chat, SpeechCadence::Zen, PhysicalBehavior::Chill),
                    "ALOOF_CONFIDENT" => (chat, SpeechCadence::Chill, PhysicalBehavior::Balanced),
                    "TIMID_CURIOUS" => (chat, SpeechCadence::Emotional, PhysicalBehavior::Chill),
                    "METHODICAL_NAVIGATOR" => {
                        (chat, SpeechCadence::Zen, PhysicalBehavior::Balanced)
                    }
                    "STOIC_WANDERER" => (chat, SpeechCadence::Idle, PhysicalBehavior::Zen),
                    _ => (chat, SpeechCadence::Chill, PhysicalBehavior::Balanced),
                }
            }
        };
        CharacterDefaultProfile {
            default_chat_ai,
            default_speech_cadence,
            default_physical_behavior,
        }
    }

    pub fn map_archetype_str(arch: &str) -> BehaviorArchetype {
        BehaviorArchetype::from_id(arch)
    }

    pub fn map_physical_behavior(pb: &PhysicalBehavior) -> PhysicalBehaviorPreset {
        match pb {
            PhysicalBehavior::Default => PhysicalBehaviorPreset::Default,
            PhysicalBehavior::Idle => PhysicalBehaviorPreset::Idle,
            PhysicalBehavior::Zen => PhysicalBehaviorPreset::Zen,
            PhysicalBehavior::Chill => PhysicalBehaviorPreset::Chill,
            PhysicalBehavior::Balanced => PhysicalBehaviorPreset::Balanced,
            PhysicalBehavior::Active => PhysicalBehaviorPreset::Active,
            PhysicalBehavior::Emotional => PhysicalBehaviorPreset::Emotional,
            PhysicalBehavior::Random(_) => PhysicalBehaviorPreset::Random,
        }
    }

    pub fn set_performance_mode(&mut self, mode: PerformanceMode) {
        self.performance_mode = mode;
        self.ring_buffer
            .publish(EngineEvent::PerformanceModeChanged {
                new_mode: match mode {
                    PerformanceMode::HighestPerformance => 0,
                    PerformanceMode::Balanced => 1,
                    PerformanceMode::HighestQuality => 2,
                    PerformanceMode::Custom { .. } => 3,
                },
            });
    }

    pub fn spawn_companion(&mut self, id: u32, x: f32, y: f32) {
        if self.companions.iter().any(|c| c.companion_id == id) {
            return;
        }
        let snap = CompanionStateSnapshot::new(id, x, y, self.width, self.height);
        self.companions.push(snap);
        self.integrators.insert(id, KinematicIntegrator::new());
        self.springs.insert(id, HarmonicSpring::default());
        self.auras.insert(id, AuraState::None);
        self.emitters.insert(id, MoteEmitter::new(32));
        self.ui_state_machines
            .insert(id, ShellUiStateMachine::new(x, y));
        self.control_leases
            .insert(id, ControlLeaseManager::new(id.to_string()));
        self.spatial_grid_dirty = true;
        self.sync_snapshot_buffer();
    }

    /// Spawn a catalog shell with its canonical `BehaviorArchetype` (e.g. `CosmicFloat` 0.40x gravity)
    /// and resolved 3-tier `PhysicalBehaviorPreset` autonomous state machine.
    pub fn spawn_companion_with_shell(&mut self, id: u32, shell_id: &str, x: f32, y: f32) {
        if self.companions.iter().any(|c| c.companion_id == id) {
            return;
        }
        let shell_id =
            ghostnshell_catalog::registry::archived_redirect(shell_id).unwrap_or(shell_id);
        let is_main = self.companions.is_empty();
        let archetype = self
            .catalog
            .get(shell_id)
            .map(|m| Self::map_archetype_str(&m.default_archetype))
            .unwrap_or(BehaviorArchetype::StoicWanderer);
        let eff = self
            .settings_store
            .cascade
            .resolve_effective_settings(shell_id, is_main);
        let preset = Self::map_physical_behavior(&eff.physical_behavior);

        let mut snap = CompanionStateSnapshot::new(id, x, y, self.width, self.height);
        let init_scale = self
            .settings_store
            .cascade
            .resolve_size_scale(shell_id, is_main);
        snap.scale_x = init_scale;
        snap.scale_y = init_scale;
        if y < (self.height as f32) - 1.0 {
            snap.set_grounded(false);
            snap.set_locomotion_state(LocomotionState::Fall);
        }
        self.companions.push(snap);
        self.companion_shell_ids.insert(id, shell_id.to_string());
        let mut integrator = KinematicIntegrator::with_behavior(id, archetype, preset);
        integrator.pace_multiplier = self.settings_store.cascade.pace_multiplier.clamp(0.25, 2.0);
        integrator.gravity = 980.0 * self.settings_store.cascade.gravity_scale.clamp(0.50, 3.00);
        integrator.bounce_restitution = self
            .settings_store
            .cascade
            .bounce_restitution
            .clamp(0.10, 0.95);
        integrator.floor_friction =
            (1.0 - self.settings_store.cascade.floor_friction.clamp(0.70, 0.99)) * 85.0;
        self.integrators.insert(id, integrator);
        self.springs.insert(id, HarmonicSpring::default());
        self.auras.insert(id, AuraState::Glow);
        self.emitters.insert(id, MoteEmitter::new(32));
        let mut sm = ShellUiStateMachine::new(x, y);
        sm.auto_open_chat_on_unread = eff.chat_display_mode == ChatDisplayMode::ShowChatMessage;
        self.ui_state_machines.insert(id, sm);
        self.control_leases
            .insert(id, ControlLeaseManager::new(id.to_string()));
        self.inbound_mcp.register_shell(shell_id, x, y);

        let lower = shell_id.to_ascii_lowercase();
        if lower == "scarlet_duelist" || lower == "kaori" || lower == "lightning_wizard" {
            self.active_rival_a_id = Some(id);
        } else if lower == "serpent_heiress" || lower == "serpent_duelist" || lower == "vesper" {
            self.active_rival_b_id = Some(id);
        }

        self.spatial_grid_dirty = true;
        self.sync_snapshot_buffer();
    }

    pub fn despawn_companion(&mut self, id: u32) -> bool {
        let before = self.companions.len();
        self.companions.retain(|c| c.companion_id != id);
        self.companion_shell_ids.remove(&id);
        self.flights.remove(&id);
        self.integrators.remove(&id);
        self.springs.remove(&id);
        self.auras.remove(&id);
        self.emitters.remove(&id);
        self.ui_state_machines.remove(&id);
        self.control_leases.remove(&id);
        self.active_speeches.remove(&id);
        self.active_actions.remove(&id);
        self.companion_scales.remove(&id);
        self.pinned_companions.remove(&id);
        self.snoozed_companions.remove(&id);
        self.leave_group_motion(id);
        if self.active_rival_a_id == Some(id) {
            self.active_rival_a_id = self
                .companion_shell_ids
                .iter()
                .find(|(_, s)| {
                    let l = s.to_ascii_lowercase();
                    l == "scarlet_duelist" || l == "kaori" || l == "lightning_wizard"
                })
                .map(|(&cid, _)| cid);
        }
        if self.active_rival_b_id == Some(id) {
            self.active_rival_b_id = self
                .companion_shell_ids
                .iter()
                .find(|(_, s)| {
                    let l = s.to_ascii_lowercase();
                    l == "serpent_heiress" || l == "serpent_duelist" || l == "vesper"
                })
                .map(|(&cid, _)| cid);
        }
        let active_shells: Vec<String> = self.companion_shell_ids.values().cloned().collect();
        let shell_refs: Vec<&str> = active_shells.iter().map(|s| s.as_str()).collect();
        if !CharacterSubsetEngine::is_full_straw_hat_crew(&shell_refs) {
            self.straw_hat_assembled = false;
        }
        if !SquadAssemblyEngine::is_vanguard_assembled(&shell_refs) {
            self.vanguard_assembled = false;
        }
        if !OrbiGroupEngine::is_orbi_pair_assembled(&shell_refs) {
            self.orbi_assembled = false;
        }
        self.spatial_grid_dirty = true;
        self.sync_snapshot_buffer();
        self.companions.len() < before
    }

    pub fn refresh_companion_behaviors(&mut self) {
        let main_id = self.companions.first().map(|c| c.companion_id);
        let pace = self.settings_store.cascade.pace_multiplier.clamp(0.25, 2.0);
        let grav = 980.0 * self.settings_store.cascade.gravity_scale.clamp(0.50, 3.00);
        let bounce = self
            .settings_store
            .cascade
            .bounce_restitution
            .clamp(0.10, 0.95);
        let fric_damping =
            (1.0 - self.settings_store.cascade.floor_friction.clamp(0.70, 0.99)) * 85.0;

        let pairs: Vec<(u32, String)> = self
            .companion_shell_ids
            .iter()
            .map(|(&cid, s)| (cid, s.clone()))
            .collect();
        for (cid, shell_id) in pairs {
            let is_main = Some(cid) == main_id;
            let eff = self
                .settings_store
                .cascade
                .resolve_effective_settings(&shell_id, is_main);
            let preset = Self::map_physical_behavior(&eff.physical_behavior);
            let archetype = self
                .catalog
                .get(&shell_id)
                .map(|m| Self::map_archetype_str(&m.default_archetype))
                .unwrap_or(BehaviorArchetype::StoicWanderer);
            if let Some(integrator) = self.integrators.get_mut(&cid) {
                integrator.set_behavior_profile(cid, archetype, preset);
                integrator.pace_multiplier = pace;
                integrator.gravity = grav;
                integrator.bounce_restitution = bounce;
                integrator.floor_friction = fric_damping;
            }
            if let Some(sm) = self.ui_state_machines.get_mut(&cid) {
                sm.auto_open_chat_on_unread =
                    eff.chat_display_mode == ChatDisplayMode::ShowChatMessage;
                if eff.chat_display_mode == ChatDisplayMode::HideChatBubble {
                    sm.pending_unread_messages.clear();
                    sm.bubble.unread_message_count = 0;
                    sm.bubble.k = 0;
                    sm.bubble.snooze_until = 0.0;
                    sm.bubble.ambient_needs_anchor = false;
                    if !sm.bubble.chat_dialog_open {
                        sm.bubble.message_modal_open = false;
                    }
                }
            }
            if eff.chat_display_mode == ChatDisplayMode::HideChatBubble {
                let chat_open = self
                    .ui_state_machines
                    .get(&cid)
                    .map(|sm| sm.bubble.chat_dialog_open)
                    .unwrap_or(false);
                if !chat_open {
                    self.active_speeches.remove(&cid);
                }
            }
            let resolved_scale = self
                .companion_scales
                .get(&cid)
                .copied()
                .unwrap_or_else(|| {
                    self.settings_store
                        .cascade
                        .resolve_size_scale(&shell_id, is_main)
                })
                .clamp(0.01, 2.50);
            if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == cid) {
                snap.scale_x = resolved_scale;
                snap.scale_y = resolved_scale;
            }
        }
        self.sync_snapshot_buffer();
    }

    pub fn resolve_companion_size_scale(&self, cid: u32) -> f32 {
        if let Some(&s) = self.companion_scales.get(&cid) {
            if s.is_finite() {
                return s.clamp(0.01, 2.50);
            }
        }
        let is_main = self
            .companions
            .first()
            .map(|c| c.companion_id == cid)
            .unwrap_or(true);
        let shell_id = self
            .companion_shell_ids
            .get(&cid)
            .map(String::as_str)
            .unwrap_or("antigravity");
        self.settings_store
            .cascade
            .resolve_size_scale(shell_id, is_main)
    }

    pub fn set_companion_size_scale(&mut self, cid: u32, scale: f32) -> f32 {
        let clamped = if scale.is_finite() {
            scale.clamp(0.01, 2.50)
        } else {
            1.0
        };
        self.companion_scales.insert(cid, clamped);
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == cid) {
            snap.scale_x = clamped;
            snap.scale_y = clamped;
        }
        self.sync_snapshot_buffer();
        clamped
    }

    /// Live bidirectional runtime metamorphosis (`elastic_captain` <-> `sun_liberator`).
    pub fn transform_gear5(&mut self, id: u32) -> Option<String> {
        let current = self.companion_shell_ids.get(&id)?.clone();
        let next_shell = match current.as_str() {
            "elastic_captain" | "rubber_pirate" => "sun_liberator".to_string(),
            "sun_liberator" => "elastic_captain".to_string(),
            _ => return None,
        };
        self.companion_shell_ids.insert(id, next_shell.clone());
        let is_main = self
            .companions
            .first()
            .map(|c| c.companion_id == id)
            .unwrap_or(true);
        let eff = self
            .settings_store
            .cascade
            .resolve_effective_settings(&next_shell, is_main);
        let preset = Self::map_physical_behavior(&eff.physical_behavior);
        let archetype = self
            .catalog
            .get(&next_shell)
            .map(|m| Self::map_archetype_str(&m.default_archetype))
            .unwrap_or(BehaviorArchetype::CosmicFloat);
        if let Some(integrator) = self.integrators.get_mut(&id) {
            integrator.set_behavior_profile(id, archetype, preset);
        }
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            snap.vy = -260.0;
            snap.set_grounded(false);
            snap.set_locomotion_state(LocomotionState::Jump);
        }
        self.apply_action_visual_hook(id, "gear_5_transform");
        let line = if next_shell == "sun_liberator" {
            "The rhythm of liberation is soaring! Full power unlocked!".to_string()
        } else {
            "Phew! Back to base form! Ready for the next adventure!".to_string()
        };
        self.active_speeches.insert(id, (line, 5.5));
        self.sync_snapshot_buffer();
        Some(next_shell)
    }

    /// Live bidirectional GhostShell runtime metamorphosis (`ghostshell_ghost` <-> `ghostshell`).
    pub fn transform_ghostshell(&mut self, id: u32, to_target: Option<&str>) -> Option<String> {
        let current = self.companion_shell_ids.get(&id)?.clone();
        let cur_lower = current.to_ascii_lowercase();
        let target_norm = to_target.map(|t| match t.to_ascii_lowercase().as_str() {
            "ghostshell_shimeji" | "ghostshell" => "ghostshell".to_string(),
            "ghostshell_ghost_shimeji" | "ghostshell_ghost" => "ghostshell_ghost".to_string(),
            other => other.to_string(),
        });

        let next_shell = if let Some(target) = target_norm {
            target
        } else {
            match cur_lower.as_str() {
                "ghostshell_ghost" | "ghostshell_ghost_shimeji" => "ghostshell".to_string(),
                "ghostshell" | "ghostshell_shimeji" => "ghostshell_ghost".to_string(),
                _ => return None,
            }
        };

        if next_shell != "ghostshell" && next_shell != "ghostshell_ghost" {
            return None;
        }

        self.companion_shell_ids.insert(id, next_shell.clone());
        let is_main = self
            .companions
            .first()
            .map(|c| c.companion_id == id)
            .unwrap_or(true);
        let eff = self
            .settings_store
            .cascade
            .resolve_effective_settings(&next_shell, is_main);
        let preset = Self::map_physical_behavior(&eff.physical_behavior);
        let archetype = self
            .catalog
            .get(&next_shell)
            .map(|m| Self::map_archetype_str(&m.default_archetype))
            .unwrap_or(BehaviorArchetype::CosmicFloat);
        if let Some(integrator) = self.integrators.get_mut(&id) {
            integrator.set_behavior_profile(id, archetype, preset);
        }
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            snap.vy = -260.0;
            snap.set_grounded(false);
            snap.set_locomotion_state(LocomotionState::Jump);
        }

        let (action_hook, line) = if next_shell == "ghostshell" {
            (
                "deploy_into_shell",
                "Systems online! Ghost deployed into cockpit chassis!".to_string(),
            )
        } else {
            (
                "eject_ghost",
                "Wheee! Spirit unbound—free to float anywhere!".to_string(),
            )
        };

        self.apply_action_visual_hook(id, action_hook);
        self.active_speeches.insert(id, (line, 5.5));
        self.sync_snapshot_buffer();
        Some(next_shell)
    }

    /// Playful Shimeji Toss (`ThrowIe`): launches a nearby or specified companion in a cheerful arc.
    pub fn trigger_playful_toss(
        &mut self,
        tosser_id: u32,
        target_id: Option<u32>,
    ) -> Option<(u32, u32)> {
        let tosser_idx = self
            .companions
            .iter()
            .position(|c| c.companion_id == tosser_id)?;
        let tx = self.companions[tosser_idx].x;
        let ty = self.companions[tosser_idx].y;

        let chosen_target_id = if let Some(tid) = target_id.filter(|&t| t != tosser_id) {
            self.companions
                .iter()
                .find(|c| {
                    c.companion_id == tid && !self.is_companion_attentive_held(c.companion_id)
                })
                .map(|c| c.companion_id)
        } else {
            self.companions
                .iter()
                .filter(|c| {
                    c.companion_id != tosser_id && !self.is_companion_attentive_held(c.companion_id)
                })
                .min_by(|a, b| {
                    let da = (a.x - tx).powi(2) + (a.y - ty).powi(2);
                    let db = (b.x - tx).powi(2) + (b.y - ty).powi(2);
                    da.partial_cmp(&db).unwrap_or(std::cmp::Ordering::Equal)
                })
                .map(|c| c.companion_id)
        }?;

        let target_idx = self
            .companions
            .iter()
            .position(|c| c.companion_id == chosen_target_id)?;
        let dir = if self.companions[target_idx].x >= tx {
            1.0
        } else {
            -1.0
        };
        self.companions[tosser_idx].set_facing_left(dir < 0.0);
        self.companions[tosser_idx].set_locomotion_state(LocomotionState::Cheer);
        self.companions[target_idx].vx = dir * 240.0;
        self.companions[target_idx].vy = -440.0;
        self.companions[target_idx].set_grounded(false);
        self.companions[target_idx].set_locomotion_state(LocomotionState::Jump);

        self.apply_action_visual_hook(tosser_id, "playful_toss");
        self.apply_squash_impulse(chosen_target_id, -0.35);
        self.active_speeches
            .insert(tosser_id, ("Alley-oop! Up you go!".to_string(), 3.8));
        self.active_speeches
            .insert(chosen_target_id, ("Whaaa—wheee!!".to_string(), 3.8));
        self.sync_snapshot_buffer();
        Some((tosser_id, chosen_target_id))
    }

    pub fn apply_action_visual_hook(&mut self, id: u32, action_name: &str) -> bool {
        let hook_opt = self.visual_hooks.resolve(action_name).cloned();
        self.active_actions
            .insert(id, (action_name.to_string(), 4.0));
        if let Some(hook) = hook_opt {
            self.set_aura_state(id, hook.aura_state);
            if hook.spring_impulse.abs() > f32::EPSILON {
                self.apply_squash_impulse(id, hook.spring_impulse);
            }
            let tag = hook
                .sound_tag
                .clone()
                .unwrap_or_else(|| action_name.to_string());
            self.trigger_action_hook(
                id,
                HookEventType::Custom(action_name.to_string()),
                hook.aura_state.intensity().max(0.5),
                &tag,
            );
            true
        } else {
            self.set_aura_state(id, AuraState::Charged);
            self.apply_squash_impulse(id, 0.25);
            self.trigger_action_hook(
                id,
                HookEventType::Custom(action_name.to_string()),
                1.0,
                action_name,
            );
            false
        }
    }

    pub fn spawn_item(&mut self, id: u32, item_type_u8: u8, x: f32, y: f32) {
        let item_type = match item_type_u8 {
            0 => ItemType::Coin,
            1 => ItemType::Meat,
            _ => ItemType::Food,
        };
        let item = CollectibleItem::new(id, item_type, x, y);
        self.items.push(item);
        self.ring_buffer.publish(EngineEvent::ItemSpawned {
            item_id: id,
            item_type: item_type_u8,
            x,
            y,
        });
    }

    pub fn handle_drag(&mut self, id: u32, target_x: f32, target_y: f32) {
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            let prev_x = snap.x;
            let prev_y = snap.y;
            snap.x = target_x;
            snap.y = target_y;
            snap.set_dragging(true);

            // Instantaneous dragging velocity for fling momentum history
            snap.vx = (target_x - prev_x) * 60.0;
            snap.vy = (target_y - prev_y) * 60.0;

            if let Some(integrator) = self.integrators.get_mut(&id) {
                integrator.drag_history.push(snap.vx, snap.vy);
            }
        }
        self.sync_snapshot_buffer();
    }

    pub fn release_drag(&mut self, id: u32, vx: f32, vy: f32) {
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            if let Some(integrator) = self.integrators.get_mut(&id) {
                integrator.release_drag(snap, !integrator.viewport_fall);
                if integrator.viewport_fall {
                    // An explicit zero is a stationary release. Old drag samples can
                    // otherwise throw the shell after a pause or a cancelled touch.
                    snap.set_grounded(false);
                    snap.set_climbing(false);
                    let limit = self.height.max(1) as f32 * 2.5;
                    let speed = |v: f32| {
                        if v.is_finite() {
                            v.clamp(-limit, limit)
                        } else {
                            0.0
                        }
                    };
                    snap.vx = speed(vx);
                    snap.vy = speed(vy);
                } else if vx.is_finite() && vx.abs() > f32::EPSILON {
                    snap.vx = vx;
                }
                if !integrator.viewport_fall && vy.is_finite() && vy.abs() > f32::EPSILON {
                    snap.vy = vy;
                }
            }
        }
        self.hover_after_drag(id);
        self.sync_snapshot_buffer();
    }

    pub fn wall_jump_off(&mut self, id: u32, push_inward_speed: f32, upward_impulse: f32) {
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            if let Some(integrator) = self.integrators.get_mut(&id) {
                integrator.wall_jump_off(snap, push_inward_speed, upward_impulse);
            }
        }
        self.sync_snapshot_buffer();
    }

    /// Fixed-timestep tick integrating physics, boundaries, foraging steering, spatial lookups,
    /// item contests, and live swarm interactions.
    pub fn tick(&mut self, dt_seconds: f32) {
        if self.is_poisoned {
            return;
        }
        if !dt_seconds.is_finite() || dt_seconds <= 0.0 {
            return;
        }
        let mode = self.performance_mode;
        self.elapsed_seconds += dt_seconds;

        // Capture pre-tick X so the facing reconciler can compare against actual displacement.
        let pre_tick_x: Vec<(u32, f32)> = self
            .companions
            .iter()
            .map(|c| (c.companion_id, c.x))
            .collect();
        let has_snoozed = !self.snoozed_companions.is_empty();
        let has_pinned = !self.pinned_companions.is_empty();
        // Decay transient speech/action/cooldown timers
        if !self.active_speeches.is_empty() {
            self.active_speeches.retain(|_, (_, ttl)| {
                *ttl -= dt_seconds;
                *ttl > 0.0
            });
        }
        if !self.active_actions.is_empty() {
            self.active_actions.retain(|_, (_, ttl)| {
                *ttl -= dt_seconds;
                *ttl > 0.0
            });
        }
        if !self.pair_dialogue_cooldowns.is_empty() {
            self.pair_dialogue_cooldowns.retain(|_, cd| {
                *cd -= dt_seconds;
                *cd > 0.0
            });
        }
        if !self.bump_cooldowns.is_empty() {
            self.bump_cooldowns.retain(|_, cd| {
                *cd -= dt_seconds;
                *cd > 0.0
            });
        }
        if !self.rule_cooldowns.is_empty() {
            self.rule_cooldowns.retain(|_, cd| {
                *cd -= dt_seconds;
                *cd > 0.0
            });
        }

        // 0b. Autonomous Sky-Drop Item Spawner (`auto_item_spawn_enabled`, `item_spawn_interval_secs`)
        if self.settings_store.cascade.auto_item_spawn_enabled && !self.companions.is_empty() {
            let interval = self
                .settings_store
                .cascade
                .item_spawn_interval_secs
                .clamp(5.0, 60.0);
            self.auto_item_timer += dt_seconds;
            if self.auto_item_timer >= interval {
                self.auto_item_timer = 0.0;
                self.auto_item_counter = self.auto_item_counter.wrapping_add(1);
                let item_id = self.auto_item_counter;
                let item_type_u8 = (item_id % 3) as u8;
                let usable_w = (self.width as f32 - 160.0).max(80.0);
                let hash_frac =
                    (((item_id as u64).wrapping_mul(2654435761) & 0xFFFF) as f32) / 65535.0;
                let drop_x = 80.0 + hash_frac * usable_w;
                self.spawn_item(item_id, item_type_u8, drop_x, 48.0);
            }
        } else {
            self.auto_item_timer = 0.0;
        }

        // 1. Step items physics
        for item in &mut self.items {
            item.step(dt_seconds, &self.bounds);
        }

        // 2. Rebuild spatial hash grid when rules require it (otherwise defer lazily until queried)
        if !self.custom_behavior_engine.rules.is_empty() {
            self.rebuild_spatial_grid();
        } else {
            self.spatial_grid_dirty = true;
        }

        self.step_routes(dt_seconds);
        self.step_flights(dt_seconds);
        let pair = self.step_pair(dt_seconds);
        let relay = self.active_leapfrog.as_ref();
        // 2b. Solo & multi-companion ForagingDash steering toward dropped CollectibleItems
        let unclaimed_items: Vec<(f32, f32)> = self
            .items
            .iter()
            .filter(|it| it.state != ItemState::Claimed)
            .map(|it| (it.x, it.y))
            .collect();

        if !unclaimed_items.is_empty() {
            const PERIPHERAL_SQ: f32 =
                SwarmFoveatedTier::PERIPHERAL_MAX * SwarmFoveatedTier::PERIPHERAL_MAX;
            const CONTACT_SQ: f32 = SwarmFoveatedTier::CONTACT_MAX * SwarmFoveatedTier::CONTACT_MAX;
            for snap in &mut self.companions {
                if snap.is_dragging()
                    || self.routes.contains_key(&snap.companion_id)
                    || self.flights.contains_key(&snap.companion_id)
                    || pair.is_some_and(|ids| ids.contains(&snap.companion_id))
                    || relay.is_some_and(|r| r.participants.contains(&snap.companion_id))
                    || self.stack_links.contains_key(&snap.companion_id)
                    || self
                        .stack_links
                        .values()
                        .any(|link| link.0 == snap.companion_id)
                    || self
                        .active_group_race
                        .as_ref()
                        .is_some_and(|r| r.runners.contains(&snap.companion_id))
                {
                    continue;
                }
                let comp_id = snap.companion_id;
                if (has_pinned && self.pinned_companions.contains(&comp_id))
                    || (has_snoozed && self.snoozed_companions.contains(&comp_id))
                {
                    continue;
                }
                let is_attentive_held = self
                    .ui_state_machines
                    .get(&comp_id)
                    .map(|sm| sm.is_attentive_hold_active(false))
                    .unwrap_or(false);
                if is_attentive_held {
                    if matches!(
                        snap.locomotion_state_enum(),
                        LocomotionState::Walk
                            | LocomotionState::Run
                            | LocomotionState::ForagingDash
                            | LocomotionState::FloorCrawl
                    ) {
                        snap.vx = 0.0;
                        snap.set_locomotion_state(LocomotionState::Idle);
                    }
                    continue;
                }
                let state = snap.locomotion_state_enum();
                if matches!(
                    state,
                    LocomotionState::DuelCasting
                        | LocomotionState::CoupleConverge
                        | LocomotionState::ClimbingWall
                        | LocomotionState::CeilingCrawl
                ) {
                    continue;
                }

                let mut nearest_sq: Option<(f32, f32, f32)> = None;
                for &(ix, iy) in &unclaimed_items {
                    let dx = ix - snap.x;
                    let dy = iy - snap.y;
                    let dist_sq = dx * dx + dy * dy;
                    if dist_sq <= PERIPHERAL_SQ
                        && nearest_sq
                            .map(|(best_sq, _, _)| dist_sq < best_sq)
                            .unwrap_or(true)
                    {
                        nearest_sq = Some((dist_sq, ix, iy));
                    }
                }

                if let Some((dist_sq, ix, _iy)) = nearest_sq {
                    let is_idle_locked = self
                        .integrators
                        .get(&comp_id)
                        .map(|ig| ig.physical_preset == PhysicalBehaviorPreset::Idle)
                        .unwrap_or(false);
                    if is_idle_locked {
                        continue;
                    }
                    if dist_sq > CONTACT_SQ && snap.is_grounded() {
                        let dir = if ix < snap.x { -1.0 } else { 1.0 };
                        snap.set_facing_left(dir < 0.0);
                        snap.vx = dir * 210.0;
                        snap.set_locomotion_state(LocomotionState::ForagingDash);
                    } else if dist_sq <= CONTACT_SQ && state == LocomotionState::ForagingDash {
                        // Hold contenders inside Contact range during the 0.60s scuffle window
                        snap.set_facing_left(ix < snap.x);
                        snap.vx *= 0.25;
                    }
                } else if state == LocomotionState::ForagingDash {
                    snap.vx = 0.0;
                    snap.set_locomotion_state(LocomotionState::Idle);
                }
            }
        } else {
            for snap in &mut self.companions {
                if snap.locomotion_state_enum() == LocomotionState::ForagingDash {
                    snap.vx = 0.0;
                    snap.set_locomotion_state(LocomotionState::Idle);
                }
            }
        }

        // 3. Step companion kinematics, springs & living light hooks
        let floor_y = self.height as f32;
        let elapsed = self.elapsed_seconds;
        let main_comp_id = self.companions.first().map(|c| c.companion_id);
        let global_lighting = !matches!(self.performance_mode, PerformanceMode::HighestPerformance);
        let has_comp_scales = !self.companion_scales.is_empty();
        let has_per_shell_scales = !self.settings_store.cascade.per_shell_size_scales.is_empty();
        let has_light_overrides = !self
            .settings_store
            .cascade
            .per_shell_lighting_overrides
            .is_empty();
        let primary_scale = self
            .settings_store
            .cascade
            .primary_size_scale
            .clamp(0.01, 2.50);
        let secondary_scale = self
            .settings_store
            .cascade
            .secondary_size_scale
            .clamp(0.01, 2.50);

        for snap in &mut self.companions {
            let comp_id = snap.companion_id;
            let is_pinned = has_pinned && self.pinned_companions.contains(&comp_id);
            let is_snoozed = has_snoozed && self.snoozed_companions.contains(&comp_id);
            let is_main = Some(comp_id) == main_comp_id;
            let (size_scale, shell_lit) =
                if !has_comp_scales && !has_per_shell_scales && !has_light_overrides {
                    let s = if is_main {
                        primary_scale
                    } else {
                        secondary_scale
                    };
                    (s, global_lighting)
                } else {
                    let shell_id_ref = self
                        .companion_shell_ids
                        .get(&comp_id)
                        .map(String::as_str)
                        .unwrap_or("antigravity");
                    let s = if has_comp_scales {
                        self.companion_scales.get(&comp_id).copied()
                    } else {
                        None
                    }
                    .unwrap_or_else(|| {
                        if has_per_shell_scales {
                            self.settings_store
                                .cascade
                                .resolve_size_scale(shell_id_ref, is_main)
                        } else if is_main {
                            primary_scale
                        } else {
                            secondary_scale
                        }
                    })
                    .clamp(0.01, 2.50);
                    let lit = if has_light_overrides {
                        self.settings_store
                            .cascade
                            .resolve_shell_lighting(shell_id_ref, global_lighting)
                    } else {
                        global_lighting
                    };
                    (s, lit)
                };

            let is_attentive_held = !is_snoozed
                && self
                    .ui_state_machines
                    .get(&comp_id)
                    .map(|sm| sm.is_attentive_hold_active(false))
                    .unwrap_or(false);

            if (is_pinned || is_snoozed) && !snap.is_dragging() {
                snap.vx = 0.0;
                snap.vy = 0.0;
                snap.scale_x = size_scale;
                snap.scale_y = size_scale;
                snap.locomotion_state = if is_snoozed {
                    LocomotionState::Sleeping as u8
                } else {
                    LocomotionState::Sitting as u8
                };
            } else if self.routes.contains_key(&comp_id) || self.flights.contains_key(&comp_id) {
                snap.scale_x = 1.0;
                snap.scale_y = 1.0;
            } else if is_attentive_held && !snap.is_dragging() {
                snap.vx = 0.0;
                if !snap.is_grounded() && !snap.is_climbing() {
                    if let Some(integrator) = self.integrators.get_mut(&comp_id) {
                        let old_state = snap.locomotion_state;
                        integrator.update(snap, dt_seconds, mode, &self.bounds);
                        snap.vx = 0.0;
                        if snap.is_grounded()
                            && matches!(
                                snap.locomotion_state_enum(),
                                LocomotionState::Walk
                                    | LocomotionState::Run
                                    | LocomotionState::ForagingDash
                                    | LocomotionState::FloorCrawl
                            )
                        {
                            snap.set_locomotion_state(LocomotionState::Idle);
                        }
                        if snap.locomotion_state != old_state {
                            self.ring_buffer.publish(EngineEvent::StateChange {
                                companion_id: comp_id,
                                old_state,
                                new_state: snap.locomotion_state,
                            });
                        }
                    }
                } else {
                    let old_state = snap.locomotion_state;
                    snap.vy = 0.0;
                    snap.scale_x = 1.0;
                    snap.scale_y = 1.0;
                    if matches!(
                        snap.locomotion_state_enum(),
                        LocomotionState::Walk
                            | LocomotionState::Run
                            | LocomotionState::ForagingDash
                            | LocomotionState::FloorCrawl
                            | LocomotionState::Land
                    ) {
                        snap.set_locomotion_state(LocomotionState::Idle);
                    }
                    if snap.locomotion_state != old_state {
                        self.ring_buffer.publish(EngineEvent::StateChange {
                            companion_id: comp_id,
                            old_state,
                            new_state: snap.locomotion_state,
                        });
                    }
                }
            } else if self.stack_links.contains_key(&comp_id)
                || pair.is_some_and(|ids| ids.contains(&comp_id))
                || relay.is_some_and(|r| r.participants.contains(&comp_id))
                || self
                    .active_group_race
                    .as_ref()
                    .is_some_and(|r| r.runners.contains(&comp_id))
            {
                // Group motion is integrated separately from individual patrols.
                // Start each frame at unit scale before the shared spring pass.
                snap.scale_x = 1.0;
                snap.scale_y = 1.0;
            } else if let Some(integrator) = self.integrators.get_mut(&comp_id) {
                let old_state = snap.locomotion_state;
                integrator.update(snap, dt_seconds, mode, &self.bounds);

                if snap.locomotion_state != old_state {
                    self.ring_buffer.publish(EngineEvent::StateChange {
                        companion_id: comp_id,
                        old_state,
                        new_state: snap.locomotion_state,
                    });
                }
            }

            // Dampen baked kinematic landing squash FIRST so explicit HarmonicSpring impulses
            // applied below are never overwritten or suppressed.
            if !(is_pinned || is_snoozed) && snap.locomotion_state_enum() == LocomotionState::Land {
                const BAKED_LANDING_DAMPEN: f32 = 0.35;
                snap.scale_x = 1.0 + (snap.scale_x - 1.0) * BAKED_LANDING_DAMPEN;
                snap.scale_y = 1.0 + (snap.scale_y - 1.0) * BAKED_LANDING_DAMPEN;
            }

            // Living Light Contact Shadow
            let shadow = ContactShadow::compute(snap.y, floor_y, size_scale, 0.45);
            snap.contact_shadow_y = shadow.shadow_y;
            snap.contact_shadow_opacity = shadow.opacity;

            // Harmonic Spring Squash & Stretch combined multiplicatively with size_scale
            if let Some(spring) = self.springs.get_mut(&comp_id) {
                spring.update(dt_seconds);
                let (sx, sy) = spring.get_deformation_scales();
                if is_pinned || is_snoozed {
                    snap.scale_x = size_scale * sx;
                    snap.scale_y = size_scale * sy;
                } else {
                    snap.scale_x *= sx * size_scale;
                    snap.scale_y *= sy * size_scale;
                }
            } else if !(is_pinned || is_snoozed) {
                snap.scale_x *= size_scale;
                snap.scale_y *= size_scale;
            }

            // Living Light Aura Intensity (respecting per-shell lighting overrides)
            if shell_lit {
                let aura = self.auras.get(&comp_id).copied().unwrap_or(AuraState::None);
                snap.aura_intensity = aura.evaluate_pulse(elapsed);
                if let Some(emitter) = self.emitters.get_mut(&comp_id) {
                    emitter.update(dt_seconds, snap.x, snap.y, aura);
                }
            } else {
                snap.aura_intensity = 0.0;
            }

            // Deterministic sprite frame clock for 1:1 Rust <-> UI cadence sync
            let (total_frames, frame_fps): (u16, f32) = match snap.locomotion_state_enum() {
                LocomotionState::Sleeping => (2, 2.0),
                LocomotionState::Jump | LocomotionState::Fall => (2, 6.0),
                LocomotionState::Balloon => (2, 4.0),
                LocomotionState::ClimbingWall | LocomotionState::CeilingCrawl => (4, 7.0),
                LocomotionState::Walk => (6, 8.0),
                LocomotionState::FloorCrawl => (6, 7.0),
                LocomotionState::Run | LocomotionState::ForagingDash => (6, 12.0),
                LocomotionState::Cheer | LocomotionState::MeatFeast => (4, 6.0),
                _ => (4, 4.0),
            };
            snap.total_frames = total_frames;
            let phase_t = (elapsed + (comp_id as f32) * 0.37).max(0.0);
            snap.current_frame = clip_frame(phase_t, frame_fps, total_frames);
        }

        self.step_generic_group_behaviors(dt_seconds);

        // 4. Resolve item proximity and scuffles (solo claims + multi-companion scuffles)
        let mut claim_reactions: Vec<(u32, LocomotionState, Vec<u32>, f32)> = Vec::new();
        const CLAIM_CONTACT_SQ: f32 =
            SwarmFoveatedTier::CONTACT_MAX * SwarmFoveatedTier::CONTACT_MAX;
        for item in &mut self.items {
            if item.state == ItemState::Claimed {
                continue;
            }

            for snap in &self.companions {
                if self.flights.contains_key(&snap.companion_id)
                    || (has_snoozed && self.snoozed_companions.contains(&snap.companion_id))
                {
                    continue;
                }
                let dx = snap.x - item.x;
                if dx.abs() > SwarmFoveatedTier::CONTACT_MAX {
                    continue;
                }
                let dy = snap.y - item.y;
                if dy.abs() > SwarmFoveatedTier::CONTACT_MAX {
                    continue;
                }
                let dist_sq = dx * dx + dy * dy;

                // Unified Contact radius (<= 48.0px) triggers solo/contested claim
                if dist_sq <= CLAIM_CONTACT_SQ {
                    item.add_contestant(snap.companion_id);
                }
            }

            if let Some((winner, losers)) = item.step_scuffle(dt_seconds) {
                let item_type_str = match item.item_type {
                    ItemType::Coin => "coin",
                    ItemType::Meat => "meat",
                    ItemType::Food => "food",
                };
                let celebration = match item.item_type {
                    ItemType::Meat | ItemType::Food => LocomotionState::MeatFeast,
                    ItemType::Coin => LocomotionState::Cheer,
                };
                claim_reactions.push((winner, celebration, losers.clone(), item.x));

                let winner_key = self
                    .companion_shell_ids
                    .get(&winner)
                    .cloned()
                    .unwrap_or_else(|| winner.to_string());
                self.foraging_stats.record_claim(&winner_key, item_type_str);
                if !losers.is_empty() {
                    let loser_keys: Vec<String> = losers
                        .iter()
                        .map(|lid| {
                            self.companion_shell_ids
                                .get(lid)
                                .cloned()
                                .unwrap_or_else(|| lid.to_string())
                        })
                        .collect();
                    let loser_refs: Vec<&str> = loser_keys.iter().map(|s| s.as_str()).collect();
                    self.foraging_stats.record_scuffle(&winner_key, &loser_refs);
                }
                self.ring_buffer.publish(EngineEvent::ItemClaimed {
                    item_id: item.id,
                    winner_id: winner,
                    loser_ids: losers,
                });
            }
        }
        for (winner_id, celebration_state, loser_ids, item_x) in claim_reactions {
            if let Some(snap) = self
                .companions
                .iter_mut()
                .find(|c| c.companion_id == winner_id)
            {
                snap.vx = 0.0;
                snap.set_locomotion_state(celebration_state);
            }
            self.apply_squash_impulse(winner_id, 0.30);

            for loser_id in loser_ids {
                if let Some(l_snap) = self
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == loser_id)
                {
                    let push_dir = if l_snap.x < item_x { -1.0 } else { 1.0 };
                    l_snap.vx = push_dir * 45.0;
                    if l_snap.locomotion_state_enum() == LocomotionState::ForagingDash {
                        l_snap.set_locomotion_state(LocomotionState::Idle);
                    }
                }
                self.apply_squash_impulse(loser_id, 0.20);
            }
        }

        // 5. Live synchronized rival wand duels + 8-stage 2D proximity romance
        if let (Some(hid), Some(did)) = (self.active_rival_a_id, self.active_rival_b_id) {
            let mut h_idx = None;
            let mut d_idx = None;
            for (idx, c) in self.companions.iter().enumerate() {
                if c.companion_id == hid {
                    h_idx = Some(idx);
                } else if c.companion_id == did {
                    d_idx = Some(idx);
                }
            }
            if let (Some(hi), Some(di)) = (h_idx, d_idx) {
                let dragging_either = self.companions[hi].is_dragging()
                    || self.companions[di].is_dragging()
                    || self.snoozed_companions.contains(&hid)
                    || self.snoozed_companions.contains(&did);
                if !dragging_either && !self.in_group_motion(hid) && !self.in_group_motion(did) {
                    let hx0 = self.companions[hi].x;
                    let hy0 = self.companions[hi].y;
                    let dx0 = self.companions[di].x;
                    let dy0 = self.companions[di].y;
                    let pair_dist = ((hx0 - dx0).powi(2) + (hy0 - dy0).powi(2)).sqrt();
                    let pair_min = hid.min(did);

                    // 5a-1: Reactive counter-spell co-trigger when either casts a duel spell in Social tier
                    let mut triggered_duel: Option<(u32, u32, DuelResult, bool)> = None;
                    let reactive_cd_key = (pair_min, "rival_duel_reactive".to_string());
                    if pair_dist <= SwarmFoveatedTier::SOCIAL_MAX
                        && !self.rule_cooldowns.contains_key(&reactive_cd_key)
                    {
                        let h_act = self
                            .active_actions
                            .get(&hid)
                            .map(|(a, _)| a.as_str())
                            .filter(|a| self.duel_engine.is_duel_action(a))
                            .map(str::to_string);
                        let d_act = self
                            .active_actions
                            .get(&did)
                            .map(|(a, _)| a.as_str())
                            .filter(|a| self.duel_engine.is_duel_action(a))
                            .map(str::to_string);

                        if let Some(ref spell) = h_act {
                            if let Some(res) = self.duel_engine.trigger_duel(spell, hx0, dx0) {
                                if d_act.as_deref() != Some(res.partner_action.as_str()) {
                                    triggered_duel = Some((hid, did, res, false));
                                }
                            }
                        } else if let Some(ref spell) = d_act {
                            if let Some(res) = self.duel_engine.trigger_duel(spell, dx0, hx0) {
                                if h_act.as_deref() != Some(res.partner_action.as_str()) {
                                    triggered_duel = Some((did, hid, res, false));
                                }
                            }
                        }
                    }

                    // 5a-2: Autonomous periodic friendly duel / duo banter in Social range
                    let auto_cd_key = (pair_min, "rival_duel_auto".to_string());
                    if triggered_duel.is_none()
                        && pair_dist <= SwarmFoveatedTier::SOCIAL_MAX
                        && self.elapsed_seconds >= 8.5
                        && !self.rule_cooldowns.contains_key(&auto_cd_key)
                        && self.companions[hi].locomotion_state_enum()
                            != LocomotionState::CoupleConverge
                        && self.companions[di].locomotion_state_enum()
                            != LocomotionState::CoupleConverge
                        && self.companions[hi].locomotion_state_enum()
                            != LocomotionState::DuelCasting
                        && self.companions[di].locomotion_state_enum()
                            != LocomotionState::DuelCasting
                    {
                        const AUTO_SPELLS: [&str; 5] = [
                            "expelliarmus",
                            "stupefy",
                            "firebolt_flight",
                            "hedwig_post",
                            "golden_snitch",
                        ];
                        let idx = ((self.elapsed_seconds as usize) / 8) % AUTO_SPELLS.len();
                        if let Some(res) = self.duel_engine.trigger_duel(AUTO_SPELLS[idx], hx0, dx0)
                        {
                            self.rule_cooldowns.insert(auto_cd_key, 16.0);
                            triggered_duel = Some((hid, did, res, true));
                        }
                    }

                    if let Some((actor_id, partner_id, res, apply_actor_hook)) = triggered_duel {
                        self.rule_cooldowns.insert(reactive_cd_key, 5.0);
                        let (actor_idx, partner_idx) =
                            if actor_id == hid { (hi, di) } else { (di, hi) };
                        self.companions[actor_idx].vx = 0.0;
                        self.companions[actor_idx].set_facing_left(res.actor_facing_left);
                        self.companions[actor_idx]
                            .set_locomotion_state(LocomotionState::DuelCasting);

                        self.companions[partner_idx].vx = 0.0;
                        self.companions[partner_idx].set_facing_left(res.partner_facing_left);
                        self.companions[partner_idx]
                            .set_locomotion_state(LocomotionState::DuelCasting);

                        self.active_speeches
                            .insert(actor_id, (res.actor_dialogue.clone(), 4.5));
                        self.active_speeches
                            .insert(partner_id, (res.partner_dialogue.clone(), 4.5));
                        if apply_actor_hook {
                            self.apply_action_visual_hook(actor_id, &res.actor_action);
                        }
                        self.apply_action_visual_hook(partner_id, &res.partner_action);
                    }

                    // 5a-3: Autonomous 8-stage couple convergence when not actively dueling
                    if self.companions[hi].locomotion_state_enum() != LocomotionState::DuelCasting
                        && self.companions[di].locomotion_state_enum()
                            != LocomotionState::DuelCasting
                    {
                        let mut hx = self.companions[hi].x;
                        let hy = self.companions[hi].y;
                        let mut dx = self.companions[di].x;
                        let dy = self.companions[di].y;
                        if let Some((stage_idx, _)) = RivalryRomanceEngine::tick_autonomous_2d(
                            &mut self.romance_state,
                            dt_seconds,
                            &mut hx,
                            hy,
                            &mut dx,
                            dy,
                        ) {
                            self.companions[hi].x = hx;
                            self.companions[hi].vx = 0.0;
                            self.companions[hi].set_facing_left(hx > dx);
                            self.companions[hi]
                                .set_locomotion_state(LocomotionState::CoupleConverge);
                            self.companions[di].x = dx;
                            self.companions[di].vx = 0.0;
                            self.companions[di].set_facing_left(dx > hx);
                            self.companions[di]
                                .set_locomotion_state(LocomotionState::CoupleConverge);

                            let pair_key = (hid.min(did), hid.max(did));
                            if let std::collections::hash_map::Entry::Vacant(e) =
                                self.pair_dialogue_cooldowns.entry(pair_key)
                            {
                                e.insert(16.0);
                                let stage = CoupleStage::from_index(stage_idx);
                                let (h_line, d_line) = match stage_idx % 8 {
                                    0 => (
                                        "Watch where you're strolling!",
                                        "Hmph! Maybe keep your eyes forward on the screen.",
                                    ),
                                    1 => (
                                        "Need a hand with that spell scroll?",
                                        "As if I'd need extra notes... well, maybe one glance.",
                                    ),
                                    2 => (
                                        "Caught you smiling over there.",
                                        "I was merely admiring the desktop wallpaper!",
                                    ),
                                    3 => ("Care for a quick friendly duel?", "Keep up if you can!"),
                                    4 => (
                                        "Brought an extra cup of Earl Grey.",
                                        "...Surprisingly thoughtful of you.",
                                    ),
                                    5 => (
                                        "Quiet evening out here on the taskbar.",
                                        "Don't ruin the starlight by talking too loud.",
                                    ),
                                    6 => (
                                        "Always got your back.",
                                        "And I suppose I've got yours too.",
                                    ),
                                    _ => (stage.name(), "Right beside you."),
                                };
                                self.active_speeches.insert(hid, (h_line.to_string(), 4.5));
                                self.active_speeches.insert(did, (d_line.to_string(), 4.5));
                            }
                        }
                    }
                }
            }
        }

        // 5b. Live elastic captain + crewmate proximity dialogue & 10-crew auto-formation
        if self.companion_shell_ids.len() >= 2 {
            // Resolve eligible speakers from live snapshots, using actor ID
            // to break distance ties independently of HashMap iteration order.
            let available = |id: &u32| {
                !self.snoozed_companions.contains(id)
                    && !self.active_speeches.contains_key(id)
                    && !self.pinned_companions.contains(id)
            };
            let captain = self
                .companions
                .iter()
                .filter(|c| {
                    available(&c.companion_id)
                        && self
                            .companion_shell_ids
                            .get(&c.companion_id)
                            .is_some_and(|s| CharacterSubsetEngine::is_luffy_variant(s))
                })
                .min_by_key(|c| c.companion_id);
            if let Some(lead) = captain {
                let lid = lead.companion_id;
                let partner = self
                    .companions
                    .iter()
                    .filter_map(|c| {
                        let pid = c.companion_id;
                        let pair = (lid.min(pid), lid.max(pid));
                        if pid == lid
                            || !available(&pid)
                            || self.pair_dialogue_cooldowns.contains_key(&pair)
                        {
                            return None;
                        }
                        let distance = (lead.x - c.x).powi(2) + (lead.y - c.y).powi(2);
                        if distance > SwarmFoveatedTier::NEAR_MAX.powi(2) {
                            return None;
                        }
                        let shell = self.companion_shell_ids.get(&pid)?;
                        let lines = CharacterSubsetEngine::get_luffy_pair_dialogue(shell)?;
                        Some((distance, pid, lines))
                    })
                    .min_by(|a, b| a.0.total_cmp(&b.0).then(a.1.cmp(&b.1)));
                if let Some((_, pid, (line, response))) = partner {
                    self.pair_dialogue_cooldowns
                        .insert((lid.min(pid), lid.max(pid)), 18.0);
                    self.active_speeches.insert(lid, (line.to_string(), 5.0));
                    self.active_speeches
                        .insert(pid, (response.to_string(), 5.0));
                }
            }

            if !self.vanguard_assembled && self.companion_shell_ids.len() >= VANGUARD_SQUAD.len() {
                let active_shells: Vec<String> =
                    self.companion_shell_ids.values().cloned().collect();
                let shell_refs: Vec<&str> = active_shells.iter().map(|s| s.as_str()).collect();
                if SquadAssemblyEngine::is_vanguard_assembled(&shell_refs) {
                    self.vanguard_assembled = true;
                    let cx = self.width as f32 * 0.5;
                    let gy = (self.height as f32 - 72.0).max(120.0);
                    let slots = SquadAssemblyEngine::compute_vanguard_formation(
                        cx,
                        gy,
                        FormationLayout::ApexVee,
                    );
                    for slot in slots {
                        if let Some((&cid, _)) = self.companion_shell_ids.iter().find(|(_, s)| {
                            SquadAssemblyEngine::canonical_character_id(s) == slot.companion_id
                        }) {
                            if let Some(snap) =
                                self.companions.iter_mut().find(|c| c.companion_id == cid)
                            {
                                snap.x = slot.target_x;
                                snap.y = slot.target_y;
                                snap.set_facing_left(slot.facing_left);
                                snap.set_locomotion_state(LocomotionState::Cheer);
                            }
                            self.auras.insert(cid, AuraState::Charged);
                        }
                    }
                }
            }

            if !self.straw_hat_assembled && self.companion_shell_ids.len() >= 10 {
                let active_shells: Vec<String> =
                    self.companion_shell_ids.values().cloned().collect();
                let shell_refs: Vec<&str> = active_shells.iter().map(|s| s.as_str()).collect();
                if CharacterSubsetEngine::is_full_straw_hat_crew(&shell_refs) {
                    self.straw_hat_assembled = true;
                    let cx = self.width as f32 * 0.5;
                    let gy = (self.height as f32 - 72.0).max(120.0);
                    let slots = CharacterSubsetEngine::compute_straw_hat_formation(
                        cx,
                        gy,
                        FormationLayout::Line,
                    );
                    for slot in slots {
                        if let Some((&cid, _)) = self.companion_shell_ids.iter().find(|(_, s)| {
                            CharacterSubsetEngine::canonical_character_id(s) == slot.companion_id
                        }) {
                            if let Some(snap) =
                                self.companions.iter_mut().find(|c| c.companion_id == cid)
                            {
                                snap.x = slot.target_x;
                                snap.y = slot.target_y;
                                snap.set_locomotion_state(LocomotionState::Cheer);
                            }
                            self.auras.insert(cid, AuraState::Charged);
                        }
                    }
                }
            }

            // 5c. Autonomous Orbi Twins proximity group interaction (`orbi_pink` & `orbi_navy`)
            let pink_id = self
                .companion_shell_ids
                .iter()
                .find(|(cid, s)| {
                    !self.snoozed_companions.contains(cid)
                        && SquadAssemblyEngine::canonical_character_id(s) == "orbi_pink"
                })
                .map(|(&cid, _)| cid);
            let navy_id = self
                .companion_shell_ids
                .iter()
                .find(|(cid, s)| {
                    !self.snoozed_companions.contains(cid)
                        && SquadAssemblyEngine::canonical_character_id(s) == "orbi_navy"
                })
                .map(|(&cid, _)| cid);
            if let (Some(pid), Some(nid)) = (pink_id, navy_id) {
                let pair_key = (pid.min(nid), pid.max(nid));
                if !self.in_group_motion(pid)
                    && !self.in_group_motion(nid)
                    && !self.pair_dialogue_cooldowns.contains_key(&pair_key)
                {
                    let dist_opt = match (
                        self.companions.iter().find(|c| c.companion_id == pid),
                        self.companions.iter().find(|c| c.companion_id == nid),
                    ) {
                        (Some(ps), Some(ns)) => {
                            let is_grabbed = self
                                .ui_state_machines
                                .get(&pid)
                                .map(|u| u.is_dragging)
                                .unwrap_or(false)
                                || self
                                    .ui_state_machines
                                    .get(&nid)
                                    .map(|u| u.is_dragging)
                                    .unwrap_or(false);
                            if is_grabbed {
                                None
                            } else {
                                Some(((ps.x - ns.x).powi(2) + (ps.y - ns.y).powi(2)).sqrt())
                            }
                        }
                        _ => None,
                    };
                    if let Some(dist) = dist_opt {
                        if dist <= SwarmFoveatedTier::NEAR_MAX {
                            self.pair_dialogue_cooldowns.insert(pair_key, 14.0);
                            self.trigger_orbi_group_interaction(None);
                        }
                    }
                }
            }
        }

        // 6. Mid-walk bump collisions with spring recoil impulse and velocity reflection
        let n_comps = self.companions.len();
        if n_comps >= 2 {
            let has_bump_cooldowns = !self.bump_cooldowns.is_empty();
            let mut bumped_ids: Vec<u32> = Vec::new();
            for i in 0..n_comps {
                let mut x_a = self.companions[i].x;
                let y_a = self.companions[i].y;
                let id_a = self.companions[i].companion_id;
                if (has_snoozed && self.snoozed_companions.contains(&id_a))
                    || self.is_companion_attentive_held(id_a)
                    || self.routes.contains_key(&id_a)
                    || self.flights.contains_key(&id_a)
                    || self.stack_links.contains_key(&id_a)
                    || self
                        .active_leapfrog
                        .as_ref()
                        .map(|lf| lf.participants.contains(&id_a))
                        .unwrap_or(false)
                {
                    continue;
                }
                for j in (i + 1)..n_comps {
                    let x_b_init = self.companions[j].x;
                    if (x_a - x_b_init).abs() > 24.0 {
                        continue;
                    }
                    let y_b = self.companions[j].y;
                    if (y_a - y_b).abs() > 24.0 {
                        continue;
                    }
                    let id_b = self.companions[j].companion_id;
                    if (has_snoozed && self.snoozed_companions.contains(&id_b))
                        || self.is_companion_attentive_held(id_b)
                        || self.routes.contains_key(&id_b)
                        || self.flights.contains_key(&id_b)
                        || self.stack_links.contains_key(&id_b)
                        || self
                            .active_leapfrog
                            .as_ref()
                            .map(|lf| lf.participants.contains(&id_b))
                            .unwrap_or(false)
                    {
                        continue;
                    }
                    let pair_key = (id_a.min(id_b), id_a.max(id_b));
                    if has_bump_cooldowns && self.bump_cooldowns.contains_key(&pair_key) {
                        continue;
                    }
                    let mut vx_a = self.companions[i].vx;
                    let mut x_b = x_b_init;
                    let mut vx_b = self.companions[j].vx;

                    if BumpCollisionEngine::check_and_resolve_bump(
                        id_a,
                        &mut x_a,
                        y_a,
                        &mut vx_a,
                        id_b,
                        &mut x_b,
                        y_b,
                        &mut vx_b,
                        24.0,
                        DEFAULT_RECOIL_DAMPING,
                    )
                    .is_some()
                    {
                        self.companions[i].x = x_a;
                        self.companions[i].vx = vx_a;
                        self.companions[i].set_facing_left(vx_a < 0.0);
                        self.companions[j].x = x_b;
                        self.companions[j].vx = vx_b;
                        self.companions[j].set_facing_left(vx_b < 0.0);
                        self.bump_cooldowns.insert(pair_key, 0.30);
                        bumped_ids.push(id_a);
                        bumped_ids.push(id_b);
                    }
                }
            }
            for bid in bumped_ids {
                self.apply_squash_impulse(bid, 0.25);
            }

            // 6a-2. Spontaneous Playful Shimeji Toss (`ThrowIe`) for Active/Emotional companions
            if self.elapsed_seconds >= 22.0 && mode != PerformanceMode::HighestPerformance {
                let mut toss_pair: Option<(u32, u32)> = None;
                for i in 0..n_comps {
                    let a = &self.companions[i];
                    if a.is_dragging()
                        || !a.is_grounded()
                        || (has_pinned && self.pinned_companions.contains(&a.companion_id))
                        || (has_snoozed && self.snoozed_companions.contains(&a.companion_id))
                        || self.is_companion_attentive_held(a.companion_id)
                    {
                        continue;
                    }
                    for j in (i + 1)..n_comps {
                        let b = &self.companions[j];
                        if (a.x - b.x).abs() > 40.0 || (a.y - b.y).abs() > 40.0 {
                            continue;
                        }
                        if b.is_dragging()
                            || !b.is_grounded()
                            || (has_pinned && self.pinned_companions.contains(&b.companion_id))
                            || (has_snoozed && self.snoozed_companions.contains(&b.companion_id))
                            || self.is_companion_attentive_held(b.companion_id)
                        {
                            continue;
                        }
                        // Skip rival pair so romance/duel choreography stays uninterrupted
                        if (Some(a.companion_id) == self.active_rival_a_id
                            && Some(b.companion_id) == self.active_rival_b_id)
                            || (Some(b.companion_id) == self.active_rival_a_id
                                && Some(a.companion_id) == self.active_rival_b_id)
                        {
                            continue;
                        }
                        let dist = ((a.x - b.x).powi(2) + (a.y - b.y).powi(2)).sqrt();
                        if dist <= 40.0 {
                            let cd_key = (
                                a.companion_id.min(b.companion_id),
                                "playful_toss_auto".to_string(),
                            );
                            if !self.rule_cooldowns.contains_key(&cd_key) {
                                let energetic = self
                                    .integrators
                                    .get(&a.companion_id)
                                    .map(|ig| {
                                        matches!(
                                            ig.physical_preset,
                                            PhysicalBehaviorPreset::Active
                                                | PhysicalBehaviorPreset::Emotional
                                        )
                                    })
                                    .unwrap_or(false);
                                if energetic {
                                    self.rule_cooldowns.insert(cd_key, 28.0);
                                    toss_pair = Some((a.companion_id, b.companion_id));
                                    break;
                                }
                            }
                        }
                    }
                    if toss_pair.is_some() {
                        break;
                    }
                }
                if let Some((tosser, target)) = toss_pair {
                    let _ = self.trigger_playful_toss(tosser, Some(target));
                } else if self.stack_links.is_empty()
                    && self.active_group_race.is_none()
                    && self.active_leapfrog.is_none()
                {
                    let mut group_pair: Option<(u32, u32)> = None;
                    for i in 0..n_comps {
                        let a = &self.companions[i];
                        if a.is_dragging()
                            || !a.is_grounded()
                            || (has_pinned && self.pinned_companions.contains(&a.companion_id))
                            || (has_snoozed && self.snoozed_companions.contains(&a.companion_id))
                            || self.is_companion_attentive_held(a.companion_id)
                        {
                            continue;
                        }
                        for j in (i + 1)..n_comps {
                            let b = &self.companions[j];
                            if b.is_dragging()
                                || !b.is_grounded()
                                || (has_pinned && self.pinned_companions.contains(&b.companion_id))
                                || (has_snoozed
                                    && self.snoozed_companions.contains(&b.companion_id))
                                || self.is_companion_attentive_held(b.companion_id)
                            {
                                continue;
                            }
                            if (Some(a.companion_id) == self.active_rival_a_id
                                && Some(b.companion_id) == self.active_rival_b_id)
                                || (Some(b.companion_id) == self.active_rival_a_id
                                    && Some(a.companion_id) == self.active_rival_b_id)
                            {
                                continue;
                            }
                            let dist = ((a.x - b.x).powi(2) + (a.y - b.y).powi(2)).sqrt();
                            if dist <= 120.0 {
                                let cd_key = (
                                    a.companion_id.min(b.companion_id),
                                    "generic_group_play_auto".to_string(),
                                );
                                if let std::collections::hash_map::Entry::Vacant(slot) =
                                    self.rule_cooldowns.entry(cd_key)
                                {
                                    slot.insert(20.0);
                                    group_pair = Some((a.companion_id, b.companion_id));
                                    break;
                                }
                            }
                        }
                        if group_pair.is_some() {
                            break;
                        }
                    }
                    if group_pair.is_some() {
                        let _ = self.trigger_generic_group_behavior(None);
                    }
                }
            }
        }

        // 6b. Live CustomBehaviorEngine evaluation across `1`, `subset`, and `all` targets
        if !self.custom_behavior_engine.rules.is_empty() && !self.companions.is_empty() {
            let mut perception = FoveatedPerceptionSystem::new();
            let mut neighbors = Vec::new();
            let mut nearby_companions: Vec<(String, f32)> = Vec::new();
            let mut pending_actions: Vec<(u32, String, Option<String>, Vec<BehaviorAction>)> =
                Vec::new();
            let active_item_types: Vec<String> = self
                .items
                .iter()
                .filter(|it| it.state != ghostnshell_spatial::items::ItemState::Claimed)
                .map(|it| match it.item_type {
                    ItemType::Coin => "coin".to_string(),
                    ItemType::Meat => "meat".to_string(),
                    ItemType::Food => "food".to_string(),
                })
                .collect();

            for snap in &self.companions {
                let cid = snap.companion_id;
                if self.snoozed_companions.contains(&cid) {
                    continue;
                }
                let shell_id = self
                    .companion_shell_ids
                    .get(&cid)
                    .cloned()
                    .unwrap_or_else(|| cid.to_string());
                if !self
                    .custom_behavior_engine
                    .rules
                    .iter()
                    .any(|r| r.enabled && r.target.matches(&shell_id))
                {
                    continue;
                }
                perception.scan_into(self.engine_grid_ref(), cid, snap.x, snap.y, &mut neighbors);
                let companions = neighbors.iter().filter(|n| n.is_companion);
                let nearest_tier = companions.clone().next().map(|n| n.tier);
                nearby_companions.clear();
                nearby_companions.extend(companions.map(|n| {
                    let s = self
                        .companion_shell_ids
                        .get(&n.companion_id)
                        .cloned()
                        .unwrap_or_else(|| n.companion_id.to_string());
                    (s, n.distance)
                }));

                let loco_name = match LocomotionState::from_u8(snap.locomotion_state) {
                    Some(LocomotionState::Idle) | None => "idle",
                    Some(LocomotionState::Walk) => "walk",
                    Some(LocomotionState::Run) => "run",
                    Some(LocomotionState::Jump) => "jump",
                    Some(LocomotionState::Fall) => "fall",
                    Some(LocomotionState::Land) => "land",
                    Some(LocomotionState::Sitting) => "sit",
                    Some(LocomotionState::ClimbingWall) => "climb",
                    Some(LocomotionState::CeilingCrawl) => "ceiling",
                    Some(LocomotionState::Balloon) => "balloon",
                    Some(LocomotionState::DuelCasting) => "duel",
                    Some(LocomotionState::ForagingDash) => "foraging_dash",
                    Some(LocomotionState::Cheer) => "cheer",
                    Some(LocomotionState::Sleeping) => "sleep",
                    Some(LocomotionState::MeatFeast) => "meat_feast",
                    Some(LocomotionState::CoupleConverge) => "couple_converge",
                    Some(LocomotionState::FloorCrawl) => "floor_crawl",
                };

                // Deterministic fractional roll in [0.0, 1.0) per companion per tick
                let hash = (cid as u64)
                    .wrapping_mul(0x9E37_79B9_7F4A_7C15)
                    .wrapping_add(
                        (self.elapsed_seconds.to_bits() as u64).wrapping_mul(0xBF58_476D_1CE4_E5B9),
                    );
                let roll = ((hash >> 40) as u32 as f32) / ((1u32 << 24) as f32);

                let mut matched_actions = Vec::new();
                for rule in &self.custom_behavior_engine.rules {
                    let cooldown_key = (cid, format!("rule:{}", rule.id));
                    if self.rule_cooldowns.contains_key(&cooldown_key) {
                        continue;
                    }
                    if rule.matches_context(
                        &shell_id,
                        loco_name,
                        nearest_tier,
                        &nearby_companions,
                        &active_item_types,
                        roll,
                    ) {
                        self.rule_cooldowns.insert(cooldown_key, 4.0);
                        matched_actions.extend_from_slice(&rule.actions);
                    }
                }
                if !matched_actions.is_empty() {
                    let nearest_target = nearby_companions.first().map(|(s, _)| s.clone());
                    pending_actions.push((cid, shell_id, nearest_target, matched_actions));
                }
            }

            for (cid, shell_id, nearest_target, actions) in pending_actions {
                let char_display = self
                    .catalog
                    .get(&shell_id)
                    .map(|m| m.name.clone())
                    .unwrap_or_else(|| shell_id.clone());
                let resolved_char =
                    self.persisted_names
                        .get_name(&shell_id, "default_user", &char_display);
                let target_str = nearest_target.unwrap_or_else(|| "friend".to_string());

                for act in actions {
                    match act {
                        BehaviorAction::PlayAction(action_name) => {
                            self.apply_action_visual_hook(cid, &action_name);
                        }
                        BehaviorAction::SetLocomotion(loco_u8) => {
                            if let Some(snap) =
                                self.companions.iter_mut().find(|c| c.companion_id == cid)
                            {
                                snap.locomotion_state = loco_u8;
                            }
                        }
                        BehaviorAction::Speak { text } => {
                            let configured_user =
                                self.settings_store.cascade.user_display_name.trim();
                            let effective_user = if configured_user.is_empty() {
                                "Explorer"
                            } else {
                                configured_user
                            };
                            let mut ctx = HashMap::new();
                            ctx.insert("char", resolved_char.as_str());
                            ctx.insert("character_name", resolved_char.as_str());
                            ctx.insert("user", effective_user);
                            ctx.insert("user_name", effective_user);
                            ctx.insert("target", target_str.as_str());
                            let rendered = SafeLinearMacroEngine::substitute_refs(&text, &ctx);
                            self.active_speeches.insert(cid, (rendered, 5.0));
                        }
                        BehaviorAction::MoveTo {
                            x: target_x,
                            y: target_y,
                        } => {
                            if let Some(snap) =
                                self.companions.iter_mut().find(|c| c.companion_id == cid)
                            {
                                snap.set_facing_left(target_x < snap.x);
                                snap.x = target_x.clamp(self.bounds.min_x, self.bounds.max_x);
                                snap.y = target_y.clamp(self.bounds.min_y, self.bounds.max_y);
                            }
                        }
                        BehaviorAction::TriggerHook {
                            hook_type,
                            intensity,
                        } => {
                            let ev = match hook_type {
                                0 => HookEventType::Footstep,
                                1 => HookEventType::Jump,
                                2 => HookEventType::Land,
                                3 => HookEventType::CastSpell,
                                4 => HookEventType::Cheer,
                                5 => HookEventType::Clash,
                                _ => HookEventType::Custom(format!("hook_{}", hook_type)),
                            };
                            self.trigger_action_hook(cid, ev, intensity, "custom_rule");
                        }
                    }
                }
            }
        }

        // 6b. Cadence-governed solo character ambient thoughts (1.0 Shimeji personality parity)
        // Android supplies its own opt-out, context-aware greetings in the overlay.
        if !cfg!(target_os = "android")
            && self.elapsed_seconds >= 12.0
            && !self.companion_shell_ids.is_empty()
        {
            let tick_bucket = (self.elapsed_seconds * 4.0) as u32;
            let main_cid = self.companions.first().map(|c| c.companion_id);
            let mut solo_lines_to_emit: Vec<(u32, String, f32)> = Vec::new();
            for snap in &self.companions {
                let cid = snap.companion_id;
                let roll = cid
                    .wrapping_mul(1_664_525)
                    .wrapping_add(tick_bucket.wrapping_mul(1_013_904_223));
                // Trigger smoothly on staggered deterministic beats rather than every companion at once
                if (roll % 64) != 0 {
                    continue;
                }
                if snap.is_dragging()
                    || (has_snoozed && self.snoozed_companions.contains(&cid))
                    || self.active_speeches.contains_key(&cid)
                {
                    continue;
                }
                let st = snap.locomotion_state_enum();
                if !matches!(
                    st,
                    LocomotionState::Idle | LocomotionState::Walk | LocomotionState::Sitting
                ) {
                    continue;
                }
                let Some(shell_id) = self.companion_shell_ids.get(&cid) else {
                    continue;
                };
                let cd_key = (cid, "solo_ambient_line".to_string());
                if self.rule_cooldowns.contains_key(&cd_key) {
                    continue;
                }
                let eff = self
                    .settings_store
                    .cascade
                    .resolve_effective_settings(shell_id, Some(cid) == main_cid);
                let cooldown_opt = match eff.speech_cadence {
                    SpeechCadence::None => None,
                    SpeechCadence::Idle => Some(95.0_f32),
                    SpeechCadence::Zen => Some(72.0_f32),
                    SpeechCadence::Chill | SpeechCadence::Default => Some(46.0_f32),
                    SpeechCadence::Active => Some(28.0_f32),
                    SpeechCadence::Emotional => Some(20.0_f32),
                };
                let Some(cooldown) = cooldown_opt else {
                    continue;
                };
                let lines: &[&str] = match shell_id.as_str() {
                    "elastic_captain" | "rubber_pirate" => &[
                        "Adventure calls! The horizon on this desktop looks wide open!",
                        "Nice horizon on this desktop — let's set sail for great work!",
                        "Hey, don't forget to stretch your shoulders!",
                    ],
                    "sun_liberator" => &[
                        "The rhythm of creation is soaring today!",
                        "Everything feels bouncy and full of energy down here!",
                    ],
                    "triple_blade_wanderer" => &[
                        "Wait... wasn't this window on the other side a second ago?",
                        "Three-blade focus. Keep cutting through that task list.",
                        "*yawns* Wake me if an actual challenge shows up.",
                    ],
                    "flame_chef" => &[
                        "Time for a proper espresso break — chef's orders.",
                        "Keep your posture sharp; great work deserves style and fine taste.",
                    ],
                    "weather_navigator" => &[
                        "Forecast looks clear — smooth sailing across your workspace!",
                        "Every clean commit is basically treasure in the chart vault.",
                    ],
                    "candy_reindeer" => &[
                        "Health check-in! Have you had some water recently?",
                        "Hehe, don't praise me too much, it won't make me blush~!",
                    ],
                    "flora_archaeologist" => &[
                        "Fascinating... every workspace tells its own quiet history.",
                        "Take your time. Good ideas bloom when unhurried.",
                    ],
                    "cola_cyborg" => &[
                        "SUPER productive vibes today! All systems full throttle!",
                        "Need an extra boost of cola-powered momentum?!",
                    ],
                    "soul_bard" => &[
                        "A gentle melody for your desktop! Mind if I play a tune while you work?",
                        "Music harmonizes the mind. Keep that smooth cadence going!",
                    ],
                    "ocean_paladin" => &[
                        "Steady helm, steady breath. You are making fine progress.",
                        "No storm lasts forever — take it one wave at a time.",
                    ],
                    "scarlet_duelist" => &[
                        "Illuminating the screen! Keeping the corners of your desktop bright.",
                        "Quiet patrol so far — no stray bugs in sight.",
                    ],
                    "serpent_heiress" | "serpent_duelist" => &[
                        "Honestly, at least keep your tabs organized.",
                        "Hmph. I suppose your workflow is... passable today.",
                    ],
                    "plugsuit_pilot_zero" => &[
                        "All quiet here. I'll stay right beside your cursor.",
                        "Synchronization steady. Take a slow, deep breath.",
                    ],
                    "shadow_mystic" => &[
                        "Calm shadows shield your concentration. Stay centered in the dark.",
                        "I can feel your focus sharpening. Care for herbal tea during the break?",
                    ],
                    "flash_goddess" => &[
                        "Try keeping your eyes on the code instead of me~",
                        "Too slow! My thunder sprint already circled your taskbar twice~",
                    ],
                    "carmine_pilot" | "carmine_sweetheart" | "horned_darling" => &[
                        "Found you! Eyes on the code or on my flight jacket?",
                        "Two wings always fly higher than one—let's soar through this sprint together~",
                    ],
                    "cyber_ta" | "starlight_witch" | "mentor_ta" | "antigravity" => &[
                        "Systems humming smoothly — ping me anytime you want help!",
                        "Floating by on quiet watch. You've got great momentum.",
                        "Tip: drop a treat or open Talk whenever you want to chat!",
                    ],
                    _ => &[
                        "Quietly cheering you on from down here!",
                        "Looks cozy on this desktop today.",
                        "Tap me anytime if you want to chat or take a quick breather.",
                    ],
                };
                let chosen = lines[(roll as usize / 64) % lines.len()].to_string();
                solo_lines_to_emit.push((cid, chosen, cooldown));
            }
            for (cid, line, cooldown) in solo_lines_to_emit {
                self.active_speeches.insert(cid, (line, 4.2));
                self.rule_cooldowns
                    .insert((cid, "solo_ambient_line".to_string()), cooldown);
            }
        }

        // 6c. Enforce total silence while snoozed
        for &scid in &self.snoozed_companions {
            self.active_speeches.remove(&scid);
        }

        // 6d. Facing reconciliation (anti-moonwalk). Many subsystems (bumps, duels, foraging,
        // tosses, custom rules, social gaze) write `facing_left` independently of motion. The
        // sprite must always face its actual direction of travel, so the final word comes from
        // this tick's real horizontal displacement.
        Self::reconcile_motion(
            &mut self.companions,
            &pre_tick_x,
            dt_seconds,
            Some(self.bounds),
        );

        // 7. Sync snapshot buffer for host zero-copy read
        self.sync_snapshot_buffer();
    }

    /// Minimum visible horizontal speed (px/s) before facing is forced to match motion.
    pub const FACING_RECONCILE_MIN_SPEED: f32 = 12.0;

    /// Forces `facing_left` to match real horizontal displacement for self-propelled and
    /// airborne states. Stationary/social states keep their authored gaze direction.
    pub fn reconcile_facing_with_motion(
        companions: &mut [CompanionStateSnapshot],
        pre_tick_x: &[(u32, f32)],
        dt_seconds: f32,
    ) {
        Self::reconcile_motion(companions, pre_tick_x, dt_seconds, None);
    }

    fn reconcile_motion(
        companions: &mut [CompanionStateSnapshot],
        pre_tick_x: &[(u32, f32)],
        dt_seconds: f32,
        bounds: Option<ScreenBoundaries>,
    ) {
        if dt_seconds <= 0.0 {
            return;
        }
        for (idx, snap) in companions.iter_mut().enumerate() {
            if snap.is_dragging() {
                continue;
            }
            let moving_state = matches!(
                snap.locomotion_state_enum(),
                LocomotionState::Walk
                    | LocomotionState::Run
                    | LocomotionState::ForagingDash
                    | LocomotionState::FloorCrawl
                    | LocomotionState::CeilingCrawl
                    | LocomotionState::Jump
                    | LocomotionState::Fall
                    | LocomotionState::Balloon
                    | LocomotionState::Land
            );
            if !moving_state {
                continue;
            }
            let x0_opt = pre_tick_x
                .get(idx)
                .filter(|(id, _)| *id == snap.companion_id)
                .map(|(_, x)| *x)
                .or_else(|| {
                    pre_tick_x
                        .iter()
                        .find(|(id, _)| *id == snap.companion_id)
                        .map(|(_, x)| *x)
                });
            let Some(x0) = x0_opt else {
                continue;
            };
            let dx = snap.x - x0;
            if !dx.is_finite() || (dx / dt_seconds).abs() < Self::FACING_RECONCILE_MIN_SPEED {
                continue;
            }
            // At impact displacement still points into the wall. Preserve
            // the integrator's reflected heading for the next step.
            if bounds.is_some_and(|b| {
                (snap.x == b.min_x && snap.vx > 0.0 && !snap.is_facing_left())
                    || (snap.x == b.max_x && snap.vx < 0.0 && snap.is_facing_left())
            }) {
                continue;
            }
            let moving_left = dx < 0.0;
            if snap.is_facing_left() != moving_left {
                snap.set_facing_left(moving_left);
                // Keep self-propelled velocity consistent with the corrected heading.
                if matches!(
                    snap.locomotion_state_enum(),
                    LocomotionState::Walk
                        | LocomotionState::Run
                        | LocomotionState::ForagingDash
                        | LocomotionState::FloorCrawl
                ) {
                    snap.vx = if moving_left {
                        -snap.vx.abs()
                    } else {
                        snap.vx.abs()
                    };
                }
            }
        }
    }

    pub fn rebuild_spatial_grid(&mut self) {
        self.spatial_grid.clear();
        for snap in &self.companions {
            self.spatial_grid.insert(SpatialEntity {
                id: snap.companion_id,
                x: snap.x,
                y: snap.y,
                radius: 32.0,
                is_companion: true,
            });
        }
        for item in &self.items {
            if item.state != ItemState::Claimed {
                self.spatial_grid.insert(SpatialEntity {
                    id: 100_000 + item.id,
                    x: item.x,
                    y: item.y,
                    radius: 20.0,
                    is_companion: false,
                });
            }
        }
        self.spatial_grid_dirty = false;
    }

    #[inline]
    fn engine_grid_ref(&self) -> &SpatialHashGrid {
        &self.spatial_grid
    }

    // Catalog & Store APIs
    pub fn search_shells(&self, query: &str) -> Vec<&ShellManifest> {
        self.catalog.search(query)
    }

    pub fn sort_shells(&self, field: SortField, order: SortOrder) -> Vec<&ShellManifest> {
        self.catalog.sort_by(field, order)
    }

    pub fn get_shell(&self, shell_id: &str) -> Option<&ShellManifest> {
        self.catalog.get(shell_id)
    }

    pub fn apply_generic_action(&mut self, shell_id: &str, action_id: &str) -> Result<(), String> {
        let shell = self
            .catalog
            .get_mut(shell_id)
            .ok_or_else(|| format!("Shell '{}' not found", shell_id))?;
        self.store.apply_generic_action_to_shell(shell, action_id)
    }

    pub fn apply_shell_recipe(&mut self, shell_id: &str, recipe_id: &str) -> Result<(), String> {
        let shell = self
            .catalog
            .get_mut(shell_id)
            .ok_or_else(|| format!("Shell '{}' not found", shell_id))?;
        self.store.apply_shell_recipe_to_shell(shell, recipe_id)
    }

    pub fn apply_character_card(&mut self, shell_id: &str, card_id: &str) -> Result<(), String> {
        let shell = self
            .catalog
            .get_mut(shell_id)
            .ok_or_else(|| format!("Shell '{}' not found", shell_id))?;
        self.store.apply_character_card_to_shell(shell, card_id)
    }

    // Living Light & Action Hook APIs
    pub fn set_aura_state(&mut self, id: u32, aura: AuraState) {
        self.auras.insert(id, aura);
        if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == id) {
            snap.aura_intensity = aura.evaluate_pulse(self.elapsed_seconds);
        }
    }

    pub fn apply_squash_impulse(&mut self, id: u32, impulse: f32) {
        if let Some(spring) = self.springs.get_mut(&id) {
            spring.apply_impulse(impulse);
        }
    }

    pub fn trigger_action_hook(
        &mut self,
        companion_id: u32,
        event_type: HookEventType,
        intensity: f32,
        tag: &str,
    ) {
        self.hook_dispatcher.dispatch(HookEvent {
            event_type,
            companion_id,
            timestamp_ms: (self.elapsed_seconds * 1000.0) as u64,
            intensity,
            tag: tag.to_string(),
        });
    }

    pub fn drain_hook_events(&mut self) -> Vec<HookEvent> {
        self.hook_dispatcher.drain_events()
    }

    // AI Hub & Key APIs
    pub fn set_api_key(&self, provider: &str, key: &str) -> Result<(), String> {
        let p = AiProvider::from_str_loose(provider)
            .ok_or_else(|| format!("Unsupported AI provider '{}'", provider))?;
        self.ai_keys.set_key(p, key);
        Ok(())
    }

    pub fn get_api_key(&self, provider: &str) -> Option<String> {
        let p = AiProvider::from_str_loose(provider)?;
        self.ai_keys.get_key(p)
    }

    pub fn has_api_key(&self, provider: &str) -> bool {
        let Some(p) = AiProvider::from_str_loose(provider) else {
            return false;
        };
        self.ai_keys.has_key(p)
    }

    pub fn fetch_models_json(
        &self,
        provider: &str,
        current_time_secs: u64,
    ) -> Result<String, String> {
        let p = AiProvider::from_str_loose(provider)
            .ok_or_else(|| format!("Unsupported AI provider '{}'", provider))?;
        let models = self
            .ai_hub
            .fetch_models_for_provider(p, &self.ai_keys, current_time_secs)?;
        serde_json::to_string(&models).map_err(|e| e.to_string())
    }

    // Local Gemma & Onboarding APIs
    pub fn get_onboarding_gemma_state_json(&self) -> String {
        let state = self.local_gemma.get_onboarding_state();
        serde_json::to_string(&state).unwrap_or_default()
    }

    pub fn set_gemma_download_checked(&self, checked: bool) {
        self.local_gemma.set_download_checked(checked);
    }

    pub fn get_gemma_status(&self) -> LocalGemmaStatus {
        self.local_gemma.get_status()
    }

    // Budget Engine APIs
    pub fn set_hard_budget_cap(&self, cap_usd: f64) {
        self.budget_engine.set_hard_cap_usd(cap_usd);
    }

    pub fn get_hard_budget_cap(&self) -> f64 {
        self.budget_engine.hard_cap_usd()
    }

    pub fn get_current_budget_spend(&self) -> f64 {
        self.budget_engine.current_spend_usd()
    }

    pub fn reserve_budget_spend(
        &self,
        estimated_usd: f64,
        provider: &str,
        model: &str,
        timestamp_secs: u64,
    ) -> Result<u64, String> {
        let res = self
            .budget_engine
            .reserve_spend(estimated_usd, provider, model, timestamp_secs)
            .map_err(|e| e.to_string())?;
        Ok(res.reservation_id)
    }

    pub fn commit_budget_spend(&self, reservation_id: u64, actual_usd: f64) -> Result<(), String> {
        self.budget_engine.commit_spend(reservation_id, actual_usd)
    }

    pub fn refund_budget_reservation(&self, reservation_id: u64) -> bool {
        self.budget_engine.refund_reservation(reservation_id)
    }

    #[allow(clippy::too_many_arguments)]
    pub fn execute_ai_query_with_budget(
        &self,
        estimated_usd: f64,
        actual_usd: f64,
        provider: &str,
        model: &str,
        timestamp_secs: u64,
        prompt: &str,
        fallback_phrase: &str,
    ) -> (bool, String) {
        match self.budget_engine.execute_with_fallback(
            estimated_usd,
            actual_usd,
            provider,
            model,
            timestamp_secs,
        ) {
            BudgetExecutionOutcome::ApiSuccess => {
                (true, format!("[{} ({}]: {}", provider, model, prompt))
            }
            BudgetExecutionOutcome::FallbackLocalGemmaOrPhrase => {
                let response = self
                    .local_gemma
                    .execute_local_inference_or_fallback(prompt, fallback_phrase);
                (false, response)
            }
        }
    }

    // Swarm Behaviors & Macro Engine (M4)
    pub fn trigger_wand_duel(
        &mut self,
        actor_id: u32,
        partner_id: u32,
        action: &str,
    ) -> Option<DuelResult> {
        let (h_x, d_x) = {
            let h = self
                .companions
                .iter()
                .find(|c| c.companion_id == actor_id)?;
            let d = self
                .companions
                .iter()
                .find(|c| c.companion_id == partner_id)?;
            (h.x, d.x)
        };

        let result = self.duel_engine.trigger_duel(action, h_x, d_x)?;

        if let Some(h) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == actor_id)
        {
            h.set_facing_left(result.actor_facing_left);
            h.set_locomotion_state(LocomotionState::DuelCasting);
        }
        if let Some(d) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == partner_id)
        {
            d.set_facing_left(result.partner_facing_left);
            d.set_locomotion_state(LocomotionState::DuelCasting);
        }
        self.sync_snapshot_buffer();
        Some(result)
    }

    pub fn advance_rival_couple_stage(
        &mut self,
        actor_id: u32,
        partner_id: u32,
    ) -> (usize, &'static str) {
        let mut h_x = 0.0f32;
        let mut d_x = 0.0f32;
        let mut found_both = false;

        if let Some(h) = self.companions.iter().find(|c| c.companion_id == actor_id) {
            h_x = h.x;
            if let Some(d) = self
                .companions
                .iter()
                .find(|c| c.companion_id == partner_id)
            {
                d_x = d.x;
                found_both = true;
            }
        }

        if !found_both {
            return (0, CoupleStage::Stage0Bump.name());
        }

        let (next_idx, name) = RivalryRomanceEngine::advance_stage(
            self.romance_state.current_stage_index,
            &mut h_x,
            &mut d_x,
        );

        self.romance_state.current_stage_index = next_idx as i32;
        self.romance_state.is_active = true;

        if let Some(h) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == actor_id)
        {
            h.x = h_x;
            h.set_facing_left(h_x > d_x);
            h.set_locomotion_state(LocomotionState::CoupleConverge);
        }
        if let Some(d) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == partner_id)
        {
            d.x = d_x;
            d.set_facing_left(d_x > h_x);
            d.set_locomotion_state(LocomotionState::CoupleConverge);
        }
        self.sync_snapshot_buffer();
        (next_idx, name)
    }

    pub fn trigger_orbi_group_interaction(
        &mut self,
        action_override: Option<&str>,
    ) -> Option<OrbiGroupInteractionResult> {
        let pid = self
            .companion_shell_ids
            .iter()
            .find(|(cid, s)| {
                !self.snoozed_companions.contains(cid)
                    && SquadAssemblyEngine::canonical_character_id(s) == "orbi_pink"
            })
            .map(|(&cid, _)| cid)?;
        let nid = self
            .companion_shell_ids
            .iter()
            .find(|(cid, s)| {
                !self.snoozed_companions.contains(cid)
                    && SquadAssemblyEngine::canonical_character_id(s) == "orbi_navy"
            })
            .map(|(&cid, _)| cid)?;

        let chosen = if let Some(raw_act) = action_override {
            let st = OrbiGroupStage::from_action_id(raw_act).unwrap_or(OrbiGroupStage::SnowDayPlay);
            self.orbi_group_stage_index = ((st as usize) + 1) % 6;
            let res = OrbiGroupEngine::stage_spec(st, self.orbi_comfort_flip);
            if st == OrbiGroupStage::RaincloudComfort {
                self.orbi_comfort_flip = !self.orbi_comfort_flip;
            }
            res
        } else {
            let (next_idx, res) =
                OrbiGroupEngine::advance_stage(self.orbi_group_stage_index, self.orbi_comfort_flip);
            if res.action_id == "orbi_raincloud_comfort" {
                self.orbi_comfort_flip = !self.orbi_comfort_flip;
            }
            self.orbi_group_stage_index = next_idx;
            res
        };

        // An explicit interaction is also a proximity interaction. Do not
        // immediately replace it with the next automatic one on the next tick.
        self.leave_group_motion(pid);
        self.leave_group_motion(nid);
        self.pair_dialogue_cooldowns
            .insert((pid.min(nid), pid.max(nid)), 14.0);
        let mid_x = {
            let px = self
                .companions
                .iter()
                .find(|c| c.companion_id == pid)
                .map(|c| c.x)
                .unwrap_or(self.width as f32 * 0.45);
            let nx = self
                .companions
                .iter()
                .find(|c| c.companion_id == nid)
                .map(|c| c.x)
                .unwrap_or(self.width as f32 * 0.55);
            ((px + nx) * 0.5).clamp(80.0, (self.width as f32 - 80.0).max(80.0))
        };
        let ground_y = self.bounds.max_y;
        self.orbi_motion = PairMotion::start(
            [pid, nid],
            OrbiGroupStage::from_index(chosen.stage_index),
            mid_x,
        );

        let dash_right = mid_x < (self.width as f32 * 0.5);
        for &cid in &[pid, nid] {
            let is_pink = cid == pid;
            let act_str = if is_pink {
                chosen.pink_action.as_str()
            } else {
                chosen.navy_action.as_str()
            };
            if let Some(ig) = self.integrators.get_mut(&cid) {
                ig.desync.reset_with_range((4.5, 6.0));
            }
            if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == cid) {
                snap.set_climbing(false);
                snap.set_grounded(chosen.action_id != "orbi_binary_orbit");
                snap.y = ground_y;
                match chosen.action_id.as_str() {
                    "orbi_binary_orbit" => {
                        snap.x = if is_pink { mid_x - 42.0 } else { mid_x + 42.0 };
                        snap.vx = if is_pink { 120.0 } else { -120.0 };
                        snap.vy = -260.0;
                        snap.set_facing_left(!is_pink);
                        snap.set_locomotion_state(LocomotionState::Balloon);
                    }
                    "orbi_sync_dash" => {
                        snap.x = if is_pink { mid_x - 32.0 } else { mid_x + 32.0 };
                        snap.vx = if dash_right { 220.0 } else { -220.0 };
                        snap.vy = 0.0;
                        snap.set_facing_left(!dash_right);
                        snap.set_locomotion_state(LocomotionState::Run);
                    }
                    "orbi_cozy_nap" => {
                        snap.x = if is_pink { mid_x - 29.0 } else { mid_x + 29.0 };
                        snap.vx = 0.0;
                        snap.vy = 0.0;
                        snap.set_facing_left(!is_pink);
                        snap.set_locomotion_state(LocomotionState::Sleeping);
                    }
                    "orbi_confetti_cheer" => {
                        snap.x = if is_pink { mid_x - 32.0 } else { mid_x + 32.0 };
                        snap.vx = 0.0;
                        snap.vy = -120.0;
                        snap.set_facing_left(!is_pink);
                        snap.set_locomotion_state(LocomotionState::Cheer);
                    }
                    _ => {
                        snap.x = if is_pink { mid_x - 34.0 } else { mid_x + 34.0 };
                        snap.vx = 0.0;
                        snap.vy = 0.0;
                        snap.set_facing_left(!is_pink);
                        snap.set_locomotion_state(LocomotionState::Cheer);
                    }
                }
            }
            self.active_actions.insert(cid, (act_str.to_string(), 4.5));
            self.auras.insert(cid, AuraState::Charged);
        }

        self.active_speeches
            .insert(pid, (chosen.pink_dialogue.clone(), 4.5));
        self.active_speeches
            .insert(nid, (chosen.navy_dialogue.clone(), 4.5));
        self.orbi_assembled = true;
        self.sync_snapshot_buffer();
        Some(chosen)
    }

    pub fn trigger_generic_group_behavior(
        &mut self,
        behavior_override: Option<&str>,
    ) -> Option<GenericGroupBehaviorResult> {
        let participant_ids: Vec<u32> = self
            .companions
            .iter()
            .filter(|c| {
                !c.is_dragging()
                    && !self.snoozed_companions.contains(&c.companion_id)
                    && !self.pinned_companions.contains(&c.companion_id)
            })
            .take(group::MAX_MEMBERS)
            .map(|c| c.companion_id)
            .collect();
        if participant_ids.len() < 2 {
            return None;
        }

        let behavior = if let Some(raw) = behavior_override {
            let b =
                GenericGroupPlayEngine::from_id(raw).unwrap_or(GenericGroupBehavior::StackTower);
            self.generic_group_play_index = ((b as usize) + 1) % 3;
            b
        } else {
            let (next_idx, b) = GenericGroupPlayEngine::cycle_next(self.generic_group_play_index);
            self.generic_group_play_index = next_idx;
            b
        };

        for &id in &participant_ids {
            self.leave_group_motion(id);
            if let Some(ig) = self.integrators.get_mut(&id) {
                ig.desync.reset_with_range((5.3, 6.0));
                ig.surface_hold_seconds = 0.0;
            }
            if let Some(c) = self.companions.iter_mut().find(|c| c.companion_id == id) {
                c.set_climbing(false);
            }
        }
        self.stack_links.clear();
        self.active_group_race = None;
        self.active_leapfrog = None;

        let mid_x = {
            let sum: f32 = participant_ids
                .iter()
                .filter_map(|id| self.companions.iter().find(|c| c.companion_id == *id))
                .map(|c| c.x)
                .sum();
            (sum / participant_ids.len() as f32)
                .clamp(100.0, (self.width as f32 - 100.0).max(120.0))
        };
        let ground_y = self.bounds.max_y;
        let dir = group::heading(mid_x as f64, self.width as f64) as f32;
        let mut names = Vec::with_capacity(participant_ids.len());
        for cid in &participant_ids {
            let raw_id = self
                .companion_shell_ids
                .get(cid)
                .cloned()
                .unwrap_or_else(|| format!("Companion #{}", cid));
            let label = self
                .catalog
                .get(&raw_id)
                .map(|m| m.name.clone())
                .unwrap_or(raw_id);
            names.push(label);
        }

        let leader_id = participant_ids[0];
        let dialogue = match behavior {
            GenericGroupBehavior::StackTower => {
                for (tier, &cid) in participant_ids.iter().enumerate() {
                    if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == cid) {
                        snap.x = mid_x;
                        snap.y = (ground_y - (tier as f32) * 58.0).max(self.bounds.min_y);
                        snap.vx = dir * 55.0;
                        snap.vy = 0.0;
                        snap.set_facing_left(dir < 0.0);
                        if tier == 0 {
                            snap.set_grounded(true);
                            snap.set_locomotion_state(LocomotionState::Walk);
                            self.active_actions
                                .insert(cid, ("Walk".to_string(), group::STACK_SECONDS));
                        } else {
                            snap.set_grounded(false);
                            let is_top = tier + 1 == participant_ids.len();
                            snap.set_locomotion_state(if is_top {
                                LocomotionState::Cheer
                            } else {
                                LocomotionState::Sitting
                            });
                            let carrier = participant_ids[tier - 1];
                            self.stack_links
                                .insert(cid, (carrier, 58.0, group::STACK_SECONDS));
                            self.active_actions
                                .insert(cid, ("StackRide".to_string(), group::STACK_SECONDS));
                        }
                    }
                }
                if cfg!(target_os = "android") {
                    format!("{} high! Nobody sneeze.", participant_ids.len())
                } else {
                    format!(
                        "Companion Tower! {} stacked {} high on the taskbar!",
                        names.join(", "),
                        participant_ids.len()
                    )
                }
            }
            GenericGroupBehavior::SprintRace => {
                // A race uses its own course. Foraging stops when there are no
                // collectibles and cannot be used to drive a group sprint.
                let spacing = 58.0_f32.min((self.bounds.max_x - self.bounds.min_x) / 6.0);
                let span = (participant_ids.len() - 1) as f32 * spacing;
                let start = (mid_x - span * 0.5).clamp(self.bounds.min_x, self.bounds.max_x - span);
                for (idx, &cid) in participant_ids.iter().enumerate() {
                    if let Some(snap) = self.companions.iter_mut().find(|c| c.companion_id == cid) {
                        let offset = idx as f32 * spacing;
                        snap.x = start + if dir > 0.0 { offset } else { span - offset };
                        snap.y = ground_y;
                        snap.vx = dir * (210.0 + (idx as f32) * 18.0);
                        snap.vy = 0.0;
                        snap.set_grounded(true);
                        snap.set_climbing(false);
                        snap.set_facing_left(dir < 0.0);
                        snap.set_locomotion_state(LocomotionState::Run);
                        self.active_actions.insert(cid, ("dash".to_string(), 2.8));
                    }
                }
                self.active_group_race = Some(ActiveGroupRace {
                    runners: participant_ids.clone(),
                    dir,
                    remaining_sec: 2.6,
                });
                format!("SPRINT RACE! {}! Ready... GO!", names.join(" vs "))
            }
            GenericGroupBehavior::LeapFrog => {
                let mut ordered = participant_ids.clone();
                ordered.sort_by(|a, b| {
                    let ax = self
                        .companions
                        .iter()
                        .find(|c| c.companion_id == *a)
                        .map(|c| c.x)
                        .unwrap_or(0.0);
                    let bx = self
                        .companions
                        .iter()
                        .find(|c| c.companion_id == *b)
                        .map(|c| c.x)
                        .unwrap_or(0.0);
                    if dir > 0.0 {
                        ax.partial_cmp(&bx).unwrap_or(std::cmp::Ordering::Equal)
                    } else {
                        bx.partial_cmp(&ax).unwrap_or(std::cmp::Ordering::Equal)
                    }
                });
                self.start_relay(ordered, mid_x, dir);
                if cfg!(target_os = "android") {
                    "Leapfrog! My turn next.".to_string()
                } else {
                    format!(
                        "Leapfrog! {} are vaulting across the taskbar!",
                        names.join(" & ")
                    )
                }
            }
        };

        self.active_speeches
            .insert(leader_id, (dialogue.clone(), 4.5));
        self.sync_snapshot_buffer();
        Some(GenericGroupBehaviorResult {
            behavior_id: behavior.action_id().to_string(),
            title: behavior.title().to_string(),
            participant_ids,
            leader_id,
            dialogue,
        })
    }

    fn step_generic_group_behaviors(&mut self, dt_seconds: f32) {
        if !dt_seconds.is_finite() || dt_seconds <= 0.0 {
            return;
        }

        // 1. Update Companion Tower stack positions in tier order (bottom -> top)
        if !self.stack_links.is_empty() {
            let links_snapshot: Vec<(u32, u32, f32, f32)> = self
                .stack_links
                .iter()
                .map(|(&rider, &(carrier, offset_y, rem))| (rider, carrier, offset_y, rem))
                .collect();
            let mut order: Vec<(u32, u32, f32, f32)> = Vec::with_capacity(links_snapshot.len());
            let mut remaining_items = links_snapshot;
            for _ in 0..4 {
                if remaining_items.is_empty() {
                    break;
                }
                let mut deferred = Vec::new();
                for item in std::mem::take(&mut remaining_items) {
                    if !self.stack_links.contains_key(&item.1)
                        || order.iter().any(|o| o.0 == item.1)
                    {
                        order.push(item);
                    } else {
                        deferred.push(item);
                    }
                }
                remaining_items = deferred;
            }
            if !remaining_items.is_empty() {
                order.extend(remaining_items);
            }

            let mut to_detach: Vec<(u32, bool)> = Vec::new();
            for (tier_idx, (rider_id, carrier_id, offset_y, rem)) in order.into_iter().enumerate() {
                let next_rem = rem - dt_seconds;
                let carrier_state = self
                    .companions
                    .iter()
                    .find(|c| c.companion_id == carrier_id)
                    .map(|c| (c.x, c.y, c.vx, c.is_facing_left(), c.is_dragging()));
                let rider_blocked = self.snoozed_companions.contains(&rider_id)
                    || self.snoozed_companions.contains(&carrier_id);
                match carrier_state {
                    Some((cx, cy, cvx, c_facing_left, c_drag))
                        if !c_drag && !rider_blocked && next_rem > 0.0 =>
                    {
                        if let Some(entry) = self.stack_links.get_mut(&rider_id) {
                            entry.2 = next_rem;
                        }
                        let sway = (self.elapsed_seconds * 3.2 + (tier_idx as f32)).sin()
                            * (1.6 * (tier_idx + 1) as f32);
                        if let Some(r) = self
                            .companions
                            .iter_mut()
                            .find(|c| c.companion_id == rider_id)
                        {
                            if r.is_dragging() {
                                to_detach.push((rider_id, false));
                            } else {
                                r.x = (cx + sway).clamp(self.bounds.min_x, self.bounds.max_x);
                                r.y = (cy - offset_y).max(self.bounds.min_y);
                                r.vx = cvx;
                                r.vy = 0.0;
                                r.set_grounded(false);
                                r.set_facing_left(c_facing_left);
                            }
                        } else {
                            to_detach.push((rider_id, false));
                        }
                    }
                    _ => {
                        to_detach.push((rider_id, next_rem <= 0.0));
                    }
                }
            }
            for (rid, hop) in to_detach {
                self.stack_links.remove(&rid);
                if hop {
                    if let Some(r) = self.companions.iter_mut().find(|c| c.companion_id == rid) {
                        let hop_vx = if rid % 2 == 0 { 110.0 } else { -110.0 };
                        r.vx = hop_vx;
                        r.vy = -280.0;
                        r.set_facing_left(hop_vx < 0.0);
                        r.set_grounded(false);
                        r.set_locomotion_state(LocomotionState::Jump);
                    }
                }
            }
        }

        // 2. Step Active Sprint Race
        if let Some(mut race) = self.active_group_race.take() {
            race.remaining_sec -= dt_seconds;
            // Respect a participant's manual interruption instead of moving
            // the dragged, pinned or resting shell across the finish line.
            race.runners.retain(|&cid| {
                if self.pinned_companions.contains(&cid)
                    || self.snoozed_companions.contains(&cid)
                    || self.is_companion_attentive_held(cid)
                {
                    return false;
                }
                let Some(r) = self.companions.iter_mut().find(|c| c.companion_id == cid) else {
                    return false;
                };
                if r.is_dragging() || r.locomotion_state_enum() != LocomotionState::Run {
                    return false;
                }
                r.x = (r.x + r.vx * dt_seconds).clamp(self.bounds.min_x, self.bounds.max_x);
                if r.x == self.bounds.min_x || r.x == self.bounds.max_x {
                    race.remaining_sec = 0.0;
                }
                true
            });
            if race.remaining_sec <= 0.0 || race.runners.is_empty() {
                let mut best: Option<(u32, f32)> = None;
                for &cid in &race.runners {
                    if let Some(r) = self.companions.iter().find(|c| c.companion_id == cid) {
                        let score = r.x * race.dir;
                        if best.map(|(_, bs)| score > bs).unwrap_or(true) {
                            best = Some((cid, score));
                        }
                    }
                }
                if let Some((winner_id, _)) = best {
                    for &cid in &race.runners {
                        if let Some(r) = self.companions.iter_mut().find(|c| c.companion_id == cid)
                        {
                            r.vx = 0.0;
                            if cid == winner_id {
                                r.set_locomotion_state(LocomotionState::Cheer);
                                self.active_actions.insert(cid, ("cheer".to_string(), 3.0));
                            } else {
                                r.set_locomotion_state(LocomotionState::Sitting);
                                self.active_actions.insert(cid, ("sit".to_string(), 3.0));
                            }
                        }
                    }
                    self.active_speeches.insert(
                        winner_id,
                        ("Won the sprint race! High five!".to_string(), 3.5),
                    );
                }
            } else {
                self.active_group_race = Some(race);
            }
        }

        self.step_relay(dt_seconds);
    }

    pub fn compute_straw_hat_formation(
        &self,
        layout_u8: u8,
        center_x: f32,
        ground_y: f32,
    ) -> Vec<FormationSlot> {
        let layout = match layout_u8 {
            1 => FormationLayout::Circle,
            2 => FormationLayout::ApexVee,
            _ => FormationLayout::Line,
        };
        CharacterSubsetEngine::compute_straw_hat_formation(center_x, ground_y, layout)
    }

    pub fn compute_vanguard_formation(
        &self,
        layout_u8: u8,
        center_x: f32,
        ground_y: f32,
    ) -> Vec<FormationSlot> {
        let layout = match layout_u8 {
            1 => FormationLayout::Circle,
            2 => FormationLayout::ApexVee,
            _ => FormationLayout::Line,
        };
        SquadAssemblyEngine::compute_vanguard_formation(center_x, ground_y, layout)
    }

    pub fn compute_squad_formation(
        &self,
        layout_u8: u8,
        center_x: f32,
        ground_y: f32,
        members: &[&str],
    ) -> Vec<FormationSlot> {
        let layout = match layout_u8 {
            1 => FormationLayout::Circle,
            2 => FormationLayout::ApexVee,
            _ => FormationLayout::Line,
        };
        SquadAssemblyEngine::compute_squad_formation(center_x, ground_y, layout, members)
    }

    pub fn set_ai_character_name(&self, ai_id: &str, human_user_id: &str, nickname: &str) {
        self.persisted_names
            .set_name(ai_id, human_user_id, nickname);
    }

    pub fn get_ai_character_name(
        &self,
        ai_id: &str,
        human_user_id: &str,
        default_name: &str,
    ) -> String {
        self.persisted_names
            .get_name(ai_id, human_user_id, default_name)
    }

    pub fn substitute_macro(&self, template: &str, context: &HashMap<&str, &str>) -> String {
        SafeLinearMacroEngine::substitute_refs(template, context)
    }

    pub fn add_custom_behavior_rule(&mut self, rule: CustomBehaviorRule) {
        self.custom_behavior_engine.add_rule(rule);
    }

    // UI & Floating UX APIs (M4)
    /// Returns `true` if `companion_id` is currently held still by user attention
    /// (pointer hover, pointer press before drag, or open Tray / Expanded Drawer / Talk Composer).
    pub fn is_companion_attentive_held(&self, companion_id: u32) -> bool {
        if self.snoozed_companions.contains(&companion_id) {
            return false;
        }
        self.ui_state_machines
            .get(&companion_id)
            .map(|sm| sm.is_attentive_hold_active(false))
            .unwrap_or(false)
    }

    /// Immediately halts horizontal locomotion and foraging sprint for `companion_id`
    /// when the user hovers, clicks, or opens interactive UI chrome on the shell.
    pub fn halt_companion_locomotion(&mut self, companion_id: u32) {
        if self.snoozed_companions.contains(&companion_id)
            || self.pinned_companions.contains(&companion_id)
        {
            return;
        }
        if let Some(snap) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == companion_id)
        {
            if snap.is_dragging() {
                return;
            }
            snap.vx = 0.0;
            if snap.is_grounded() || snap.is_climbing() {
                snap.vy = 0.0;
            }
            if matches!(
                snap.locomotion_state_enum(),
                LocomotionState::Walk
                    | LocomotionState::Run
                    | LocomotionState::ForagingDash
                    | LocomotionState::Land
                    | LocomotionState::CeilingCrawl
            ) {
                if snap.locomotion_state_enum() == LocomotionState::CeilingCrawl {
                    if snap.is_grounded() {
                        snap.set_locomotion_state(LocomotionState::Idle);
                    }
                } else {
                    snap.set_locomotion_state(LocomotionState::Idle);
                }
            }
        }
        self.sync_snapshot_buffer();
    }

    pub fn handle_shell_pointer_down(&mut self, companion_id: u32, x: f32, y: f32) {
        let entry = self
            .ui_state_machines
            .entry(companion_id)
            .or_insert_with(|| ShellUiStateMachine::new(x, y));
        entry.on_pointer_down(x, y);
        if !self.snoozed_companions.contains(&companion_id) {
            self.halt_companion_locomotion(companion_id);
        }
    }

    pub fn handle_shell_pointer_move(&mut self, companion_id: u32, x: f32, y: f32) {
        let is_pinned = self.pinned_companions.contains(&companion_id);
        if let Some(sm) = self.ui_state_machines.get_mut(&companion_id) {
            let prev_x = sm.shell_x;
            let prev_y = sm.shell_y;
            sm.on_pointer_move(x, y);
            if sm.is_dragging {
                if is_pinned {
                    // Pinned blocks locomotion/drag displacement while still tucking UI cleanly
                    sm.shell_x = prev_x;
                    sm.shell_y = prev_y;
                } else {
                    if self.snoozed_companions.remove(&companion_id) {
                        sm.snooze_zzz_until = 0.0;
                        self.active_speeches.remove(&companion_id);
                    }
                    self.active_speeches.remove(&companion_id);
                    if let Some(snap) = self
                        .companions
                        .iter_mut()
                        .find(|c| c.companion_id == companion_id)
                    {
                        snap.x = sm.shell_x;
                        snap.y = sm.shell_y;
                        snap.set_dragging(true);
                    }
                }
            }
        }
    }

    pub fn handle_shell_pointer_up(
        &mut self,
        companion_id: u32,
        current_time: f64,
    ) -> ShellUiEvent {
        let is_snoozed = self.snoozed_companions.contains(&companion_id);
        if let Some(sm) = self.ui_state_machines.get_mut(&companion_id) {
            let event = sm.on_pointer_up_with_snooze(current_time, is_snoozed);
            if event == ShellUiEvent::CompanionWoken {
                self.snoozed_companions.remove(&companion_id);
                self.pinned_companions.remove(&companion_id);
                self.active_speeches.remove(&companion_id);
                if let Some(snap) = self
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == companion_id)
                {
                    snap.set_dragging(false);
                    snap.is_climbing = 0;
                    snap.is_grounded = 1;
                    snap.locomotion_state = 0;
                }
            } else {
                if matches!(event, ShellUiEvent::SwitchedToTray | ShellUiEvent::UiClosed) {
                    self.active_speeches.remove(&companion_id);
                }
                if let Some(snap) = self
                    .companions
                    .iter_mut()
                    .find(|c| c.companion_id == companion_id)
                {
                    snap.set_dragging(false);
                }
            }
            if matches!(
                event,
                ShellUiEvent::TrayOpened | ShellUiEvent::SwitchedToTray
            ) {
                self.halt_companion_locomotion(companion_id);
            } else {
                self.sync_snapshot_buffer();
            }
            event
        } else {
            ShellUiEvent::UiClosed
        }
    }

    pub fn handle_notification_bubble_click(&mut self, companion_id: u32) -> BubbleClickResult {
        if self.snoozed_companions.contains(&companion_id) {
            return BubbleClickResult::NoMessages;
        }
        if let Some(sm) = self.ui_state_machines.get_mut(&companion_id) {
            let res = sm.bubble.on_bubble_click();
            if res == BubbleClickResult::MessageOpenedAndAddressed {
                sm.button_tray_open = false;
                sm.set_expanded_mode(None);
            }
            res
        } else {
            BubbleClickResult::NoMessages
        }
    }

    pub fn is_chat_bubble_hidden_for_companion(&self, companion_id: u32) -> bool {
        let is_main = self
            .companions
            .first()
            .map(|c| c.companion_id == companion_id)
            .unwrap_or(companion_id == 1);
        let shell_id = self
            .companion_shell_ids
            .get(&companion_id)
            .map(|s| s.as_str())
            .unwrap_or("aria");
        self.settings_store
            .cascade
            .resolve_chat_display_mode(shell_id, is_main)
            == ChatDisplayMode::HideChatBubble
    }

    pub fn is_notification_bubble_visible(&self, companion_id: u32, current_time: f64) -> bool {
        if self.settings_store.cascade.do_not_disturb
            || self.is_chat_bubble_hidden_for_companion(companion_id)
        {
            return false;
        }
        let is_snoozed = self.snoozed_companions.contains(&companion_id);
        self.ui_state_machines
            .get(&companion_id)
            .map(|sm| sm.bubble.is_visible_with_snooze(current_time, is_snoozed))
            .unwrap_or(false)
    }

    pub fn push_notification_message(&mut self, companion_id: u32) {
        let now = self.elapsed_seconds as f64;
        self.push_notification_message_at(companion_id, now);
    }

    pub fn push_notification_message_at(&mut self, companion_id: u32, current_time: f64) {
        if self.settings_store.cascade.do_not_disturb
            || self.snoozed_companions.contains(&companion_id)
            || self.is_chat_bubble_hidden_for_companion(companion_id)
        {
            return;
        }
        let entry = self
            .ui_state_machines
            .entry(companion_id)
            .or_insert_with(|| ShellUiStateMachine::new(0.0, 0.0));
        entry.bubble.push_incoming_message_at(current_time);
        if entry.auto_open_chat_on_unread {
            let _ = entry.bubble.on_bubble_click();
        }
    }

    // Deterministic Control Lease APIs (M4 & R8)
    pub fn request_control_lease(
        &mut self,
        companion_id: u32,
        priority_u8: u8,
        holder: &str,
        ttl_secs: f64,
        current_time: f64,
    ) -> bool {
        let priority = ControlPriority::from_u8(priority_u8);
        let entry = self
            .control_leases
            .entry(companion_id)
            .or_insert_with(|| ControlLeaseManager::new(companion_id.to_string()));
        entry.request_control(priority, holder, ttl_secs, current_time)
    }

    pub fn release_control_lease(&mut self, companion_id: u32, holder: &str) -> bool {
        if let Some(entry) = self.control_leases.get_mut(&companion_id) {
            entry.release_control(holder)
        } else {
            false
        }
    }

    pub fn user_grab_start(&mut self, companion_id: u32, current_time: f64) {
        self.leave_group_motion(companion_id);
        let entry = self
            .control_leases
            .entry(companion_id)
            .or_insert_with(|| ControlLeaseManager::new(companion_id.to_string()));
        entry.user_grab_start(current_time);
        if let Some(shell_id) = self.companion_shell_ids.get(&companion_id).cloned() {
            self.inbound_mcp.user_grab_start(&shell_id, current_time);
        }
        if let Some(snap) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == companion_id)
        {
            snap.set_dragging(true);
        }
        self.sync_snapshot_buffer();
    }

    pub fn user_grab_end(&mut self, companion_id: u32) {
        if let Some(entry) = self.control_leases.get_mut(&companion_id) {
            entry.user_grab_end();
        }
        if let Some(shell_id) = self.companion_shell_ids.get(&companion_id).cloned() {
            self.inbound_mcp.user_grab_end(&shell_id);
        }
        if let Some(snap) = self
            .companions
            .iter_mut()
            .find(|c| c.companion_id == companion_id)
        {
            snap.set_dragging(false);
        }
        self.sync_snapshot_buffer();
    }

    pub fn get_control_lease_priority(&self, companion_id: u32, current_time: f64) -> u8 {
        self.control_leases
            .get(&companion_id)
            .map(|l| {
                if current_time >= l.lease_expires_at
                    && l.current_priority != ControlPriority::Autonomous
                {
                    0
                } else {
                    l.current_priority.to_u8()
                }
            })
            .unwrap_or(0)
    }

    pub fn get_control_lease_holder(&self, companion_id: u32, current_time: f64) -> String {
        self.control_leases
            .get(&companion_id)
            .map(|l| {
                if current_time >= l.lease_expires_at
                    && l.current_priority != ControlPriority::Autonomous
                {
                    "autonomous".to_string()
                } else {
                    l.lease_holder.clone()
                }
            })
            .unwrap_or_else(|| "autonomous".to_string())
    }

    // Multimodal Sensory APIs
    pub fn set_mic_state(&mut self, state: MicPortState) {
        self.multimodal_hub.set_mic_state(state);
    }

    pub fn get_mic_state(&self) -> &MicPortState {
        &self.multimodal_hub.mic_state
    }

    pub fn sync_snapshot_buffer(&mut self) {
        let prev_count = self.snapshot_count;
        let count = self.companions.len().min(MAX_SNAPSHOT_SLOTS);
        self.snapshot_count = count;
        if count > 0 {
            self.snapshot_buffer[..count].copy_from_slice(&self.companions[..count]);
        }
        if prev_count > count {
            self.snapshot_buffer[count..prev_count].fill(CompanionStateSnapshot::default());
        }
        if !self.is_poisoned {
            let mut prod = self.producer_lock.lock();
            let crate::triple_buffer::ProducerState {
                ref pool,
                ref mut prod_idx,
                ref mut seq,
            } = *prod;
            if let Some(pool_arc) = pool.as_ref() {
                pool_arc.produce(prod_idx, &self.companions[..count]);
                *seq = seq.wrapping_add(1);
                self.producer_idx = *prod_idx;
            }
        }
    }

    #[inline]
    pub fn get_snapshots(&self) -> &[CompanionStateSnapshot] {
        &self.snapshot_buffer[..self.snapshot_count]
    }

    #[inline]
    pub fn get_snapshot_count(&self) -> usize {
        self.snapshot_count
    }

    #[inline]
    pub fn get_snapshot_buffer_ptr(&self) -> *const u8 {
        self.snapshot_buffer.as_ptr() as *const u8
    }

    #[inline]
    pub fn get_snapshot_buffer_mut_ptr(&mut self) -> *mut u8 {
        self.snapshot_buffer.as_mut_ptr() as *mut u8
    }

    #[inline]
    pub fn get_snapshot_buffer_len(&self) -> usize {
        self.snapshot_count * std::mem::size_of::<CompanionStateSnapshot>()
    }

    #[inline]
    pub fn get_snapshot_buffer_capacity_bytes(&self) -> usize {
        MAX_SNAPSHOT_SLOTS * std::mem::size_of::<CompanionStateSnapshot>()
    }

    // --- Milestone M5: Telemetry, GenUI, MCP & Settings APIs ---

    pub fn get_telemetry_hud_snapshot(&self) -> TelemetryHudSnapshot {
        self.telemetry_lab.get_hud_snapshot(self.companions.len())
    }

    pub fn toggle_telemetry_bounding_boxes(&self) -> bool {
        self.telemetry_lab.toggle_bounding_boxes()
    }

    pub fn log_telemetry_error(
        &self,
        subsystem: &str,
        code: i32,
        msg: &str,
        severity: ErrorSeverity,
    ) {
        self.telemetry_lab
            .log_error(subsystem, code, msg, severity, HashMap::new());
    }

    pub fn query_genui_component(
        &self,
        query_id_hash: u64,
        query_vector: &[f32; 128],
    ) -> Option<&ComponentMetadata> {
        self.genui_engine
            .query_component(query_id_hash, query_vector)
    }

    pub fn handle_mcp_client_request(&self, request_json: &str) -> String {
        self.mcp_client.handle_json_str(request_json)
    }

    pub fn execute_inbound_mcp_tool(
        &self,
        tool_name: &str,
        params_json: &str,
        current_time: f64,
    ) -> String {
        let params: serde_json::Value =
            serde_json::from_str(params_json).unwrap_or_else(|_| serde_json::json!({}));
        let res = self
            .inbound_mcp
            .execute_tool(tool_name, &params, current_time);
        serde_json::to_string(&res)
            .unwrap_or_else(|_| "{\"error\":\"Serialization error\"}".to_string())
    }

    pub fn has_any_cloud_api_key(&self) -> bool {
        [
            AiProvider::Gemini,
            AiProvider::Claude,
            AiProvider::OpenRouter,
            AiProvider::ChatGpt,
        ]
        .into_iter()
        .any(|p| self.ai_keys.has_key(p))
    }

    pub fn resolve_companion_settings(
        &self,
        companion_id: &str,
        is_main: bool,
    ) -> EffectiveSettings {
        self.settings_store
            .cascade
            .resolve_effective_settings_with_cloud(
                companion_id,
                is_main,
                self.has_any_cloud_api_key(),
            )
    }

    pub fn resolve_companion_settings_with_cloud(
        &self,
        companion_id: &str,
        is_main: bool,
        has_cloud_api_key: bool,
    ) -> EffectiveSettings {
        self.settings_store
            .cascade
            .resolve_effective_settings_with_cloud(companion_id, is_main, has_cloud_api_key)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::host_runtime::{dispatch_rpc_mut, HostRuntime};
    use serde_json::{json, Value};

    #[test]
    fn overlay_drop_and_size_are_stable_across_refresh_rates() {
        for height in [1280, 2404, 3200] {
            for hz in [60, 90, 120] {
                let mut engine = SharedGhostEngine::new(1080, height);
                engine.performance_mode = PerformanceMode::Balanced;
                engine.spawn_companion(1, 540.0, height as f32);
                engine.integrators.get_mut(&1).unwrap().viewport_fall = true;
                engine.set_companion_size_scale(1, 0.28);
                engine.handle_drag(1, 540.0, height as f32 * 0.125);
                engine.release_drag(1, 0.0, 0.0);
                let start = &engine.companions[0];
                assert_eq!(start.locomotion_state_enum(), LocomotionState::Fall);
                assert_eq!(start.vy, 0.0);
                assert!(!start.is_grounded() && !start.is_dragging());
                let mut impact = None;
                for frame in 1..=hz * 3 {
                    engine.tick(1.0 / hz as f32);
                    let snap = &engine.companions[0];
                    assert!((0.0..=height as f32).contains(&snap.y));
                    if impact.is_none() && snap.y >= height as f32 - 0.01 {
                        impact = Some(frame as f32 / hz as f32);
                    }
                    if impact.is_none() {
                        assert!(
                            (snap.scale_x - 0.28).abs() < 0.001,
                            "scale {}",
                            snap.scale_x
                        );
                        assert!((snap.scale_y - 0.28).abs() < 0.001);
                    }
                }
                let seconds = impact.expect("shell must hit floor");
                eprintln!("{height}px {hz}Hz impact after {seconds:.3}s");
                assert!((0.74..=0.83).contains(&seconds));
                assert!(engine.companions[0].is_grounded());
            }
        }
    }

    #[test]
    fn overlay_release_keeps_normal_fling_and_bounds_bad_velocity() {
        let mut engine = SharedGhostEngine::new(1080, 2404);
        engine.spawn_companion(1, 540.0, 200.0);
        engine.integrators.get_mut(&1).unwrap().viewport_fall = true;
        engine.release_drag(1, 800.0, -1500.0);
        assert_eq!(
            (engine.companions[0].vx, engine.companions[0].vy),
            (800.0, -1500.0)
        );
        engine.release_drag(1, f32::NAN, f32::MAX);
        assert_eq!(
            (engine.companions[0].vx, engine.companions[0].vy),
            (0.0, 6010.0)
        );
        engine.integrators.get_mut(&1).unwrap().viewport_fall = false;
        engine.release_drag(1, 0.0, 0.0);
        assert_eq!(
            engine.companions[0].locomotion_state_enum(),
            LocomotionState::Balloon
        );
    }

    #[test]
    fn nearby_dialogue_uses_eligible_partners_and_stable_distance_ties() {
        let mut engine = SharedGhostEngine::new(1920, 1080);
        engine.spawn_companion_with_shell(1, "elastic_captain", 900.0, 1000.0);
        engine.spawn_companion_with_shell(3, "triple_blade_wanderer", 980.0, 1000.0);
        engine.spawn_companion_with_shell(2, "weather_navigator", 820.0, 1000.0);
        engine.spawn_companion_with_shell(4, "flame_chef", 960.0, 1000.0);
        engine.snoozed_companions.insert(4);
        engine.tick(0.001);
        assert!(engine.pair_dialogue_cooldowns.contains_key(&(1, 2)));
        assert!(engine.active_speeches[&1].0.contains("Nami"));
        assert!(!engine.active_speeches.contains_key(&4));
        engine.tick(0.001);
        assert!(!engine.pair_dialogue_cooldowns.contains_key(&(1, 3)));
        engine.active_speeches.clear();
        engine.tick(0.001);
        assert!(engine.pair_dialogue_cooldowns.contains_key(&(1, 3)));
        assert!(engine.active_speeches[&1].0.contains("Zoro"));
    }

    #[test]
    fn clip_frame_wraps_across_the_snapshot_limit_at_every_cadence() {
        for (frames, fps) in [
            (2, 2),
            (2, 6),
            (2, 4),
            (4, 7),
            (6, 8),
            (6, 7),
            (6, 12),
            (4, 6),
        ] {
            for step in [0, 1, 65_534, 65_535, 65_536, 65_537, 198_000] {
                let phase = (step as f32 + 0.5) / fps as f32;
                assert_eq!(
                    clip_frame(phase, fps as f32, frames),
                    (step % i32::from(frames)) as u16
                );
            }
        }
    }

    #[test]
    fn test_all_catalog_shells_have_programmed_defaults_and_user_display_name_cascade() {
        let engine = SharedGhostEngine::new(1920, 1080);
        let catalog_len = engine.catalog.len();
        assert_eq!(
            catalog_len, 48,
            "Catalog must contain all active canonical shells"
        );
        assert_eq!(
            engine.settings_store.cascade.character_defaults.len(),
            catalog_len,
            "Every canonical catalog shell must have a registered CharacterDefaultProfile"
        );

        let heiress = engine.resolve_companion_settings("serpent_duelist", false);
        assert_eq!(heiress.speech_cadence, SpeechCadence::Emotional);
        assert_eq!(heiress.physical_behavior, PhysicalBehavior::Active);

        // Verify legacy/shimeji aliases resolve to canonical programmed profiles
        let heiress_alias = engine.resolve_companion_settings("serpent_duelist_shimeji", false);
        assert_eq!(heiress_alias.speech_cadence, SpeechCadence::Emotional);
        assert_eq!(heiress_alias.physical_behavior, PhysicalBehavior::Active);

        let toko_alias = engine.resolve_companion_settings("toko_shimeji", false);
        assert_eq!(toko_alias.chat_ai, ChatAiMode::Generative);

        let darling_alias = engine.resolve_companion_settings("horned_darling", false);
        assert_eq!(darling_alias.speech_cadence, SpeechCadence::Emotional);

        let mut migrated = SharedGhostEngine::new(1920, 1080);
        migrated.spawn_companion_with_shell(1, "cosmic_singularity_shimeji", 30.0, 60.0);
        migrated.spawn_companion_with_shell(2, "carmine_sweetheart", 30.0, 60.0);
        assert_eq!(migrated.companion_shell_ids[&1], "ghostshell");
        assert_eq!(migrated.companion_shell_ids[&2], "horned_darling");

        let wanderer = engine.resolve_companion_settings("triple_blade_wanderer", false);
        assert_eq!(wanderer.speech_cadence, SpeechCadence::Idle);
        assert_eq!(wanderer.physical_behavior, PhysicalBehavior::Zen);

        let flora = engine.resolve_companion_settings("flora_archaeologist", false);
        assert_eq!(flora.speech_cadence, SpeechCadence::Zen);
        assert_eq!(flora.physical_behavior, PhysicalBehavior::Chill);

        let candy = engine.resolve_companion_settings("candy_reindeer", false);
        assert_eq!(candy.speech_cadence, SpeechCadence::Emotional);
        assert_eq!(candy.physical_behavior, PhysicalBehavior::Emotional);

        let agy = engine.resolve_companion_settings("antigravity", true);
        assert_eq!(agy.chat_ai, ChatAiMode::Generative);
        assert_eq!(agy.speech_cadence, SpeechCadence::Chill);
        assert_eq!(agy.physical_behavior, PhysicalBehavior::Balanced);

        // Verify RPC tier="other_shells", tier="other_shell", user_display_name, swarm.substitute_macro, and ai.chat
        let tmp_dir = std::env::temp_dir().join(format!("gns_m5_slice_b_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        let mut rt = HostRuntime::with_data_dir(1920, 1080, false, Some(tmp_dir.clone()), None);
        let heiress_cid = rt.spawn_shell("serpent_heiress", Some(400.0), Some(900.0));
        let _wanderer_cid = rt.spawn_shell("triple_blade_wanderer", Some(700.0), Some(900.0));

        // Update user_display_name + blanket other_shells + Random(777) object payload on specific alias
        let upd_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "settings.update_cascade",
                "params": {
                    "tier": "other_shells",
                    "speech_cadence": "Zen",
                    "user_display_name": "Captain Alex"
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let upd: Value = serde_json::from_str(&upd_raw).unwrap();
        assert_eq!(
            upd["result"]["cascade"]["user_display_name"],
            "Captain Alex"
        );
        assert_eq!(
            rt.engine
                .resolve_companion_settings("triple_blade_wanderer", false)
                .speech_cadence,
            SpeechCadence::Zen
        );

        let rand_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 11,
                "method": "settings.update_cascade",
                "params": {
                    "tier": "other_shell",
                    "companion_id": "triple_blade_wanderer_shimeji",
                    "physical_behavior": { "Random": 777 }
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let _: Value = serde_json::from_str(&rand_raw).unwrap();
        assert_eq!(
            rt.engine
                .resolve_companion_settings("triple_blade_wanderer", false)
                .physical_behavior,
            PhysicalBehavior::Random(777)
        );

        // Verify tier="system" normalizes "Default" to concrete non-Default values
        let sys_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 12,
                "method": "settings.update_cascade",
                "params": {
                    "tier": "system",
                    "chat_ai": "Default",
                    "speech_cadence": "Default",
                    "physical_behavior": "Default",
                    "chat_display_mode": "Default"
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let sys_val: Value = serde_json::from_str(&sys_raw).unwrap();
        assert_eq!(
            sys_val["result"]["cascade"]["system"]["default_chat_ai"],
            "Static"
        );
        assert_eq!(
            sys_val["result"]["cascade"]["system"]["default_speech_cadence"],
            "Chill"
        );
        assert_eq!(
            sys_val["result"]["cascade"]["system"]["default_physical_behavior"],
            "Balanced"
        );
        assert_eq!(
            sys_val["result"]["cascade"]["system"]["default_chat_display_mode"],
            "NotificationBubble"
        );

        // Verify swarm.substitute_macro uses configured user_display_name when user omitted (both {{user}} and {user_name})
        let sub_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "swarm.substitute_macro",
                "params": {
                    "template": "Welcome back, {{user}} ({user_name})!"
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let sub: Value = serde_json::from_str(&sub_raw).unwrap();
        assert_eq!(
            sub["result"]["rendered"],
            "Welcome back, Captain Alex (Captain Alex)!"
        );

        // Verify ai.chat uses configured user_display_name in {{user}} greeting trigger
        let chat_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 3,
                "method": "ai.chat",
                "params": {
                    "companion_id": heiress_cid,
                    "message": "greet"
                }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let chat: Value = serde_json::from_str(&chat_raw).unwrap();
        let reply = chat["result"]["reply"].as_str().unwrap_or("");
        assert!(
            reply.contains("Captain Alex"),
            "ai.chat {{user}} macro must render Captain Alex, got: {}",
            reply
        );

        // Reload persisted HostRuntime and verify builtin character defaults + user_display_name survive
        let rt2 = HostRuntime::with_data_dir(1920, 1080, false, Some(tmp_dir.clone()), None);
        assert_eq!(
            rt2.engine.settings_store.cascade.user_display_name,
            "Captain Alex"
        );
        assert_eq!(
            rt2.engine.settings_store.cascade.character_defaults.len(),
            catalog_len
        );

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }

    #[test]
    fn test_attentive_hold_halts_mid_foraging_sprint_on_hover_and_click() {
        let tmp_dir = std::env::temp_dir().join(format!("gns_forage_halt_{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&tmp_dir);
        let mut rt = HostRuntime::with_data_dir(1920, 1080, false, Some(tmp_dir.clone()), None);
        let cid = rt.spawn_shell("flash_goddess", Some(320.0), Some(1080.0));
        if let Some(snap) = rt
            .engine
            .companions
            .iter_mut()
            .find(|c| c.companion_id == cid)
        {
            snap.x = 320.0;
            snap.y = 1080.0;
            snap.vx = 0.0;
            snap.vy = 0.0;
            snap.is_grounded = 1;
            snap.set_locomotion_state(LocomotionState::Idle);
        }
        rt.engine.spawn_item(77, 1, 560.0, 1060.0);

        // 1. Unhovered companion spots nearby item and sprints toward it (ForagingDash)
        rt.engine.tick(1.0 / 60.0);
        let sprinting = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(
            sprinting.locomotion_state_enum(),
            LocomotionState::ForagingDash
        );
        assert!(
            sprinting.vx > 100.0,
            "Expected sprint vx > 100, got {}",
            sprinting.vx
        );

        // 2. Hovering shell via ui.companion_control set_hovered immediately halts vx & holds stationary across ticks
        let _ = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 1,
                "method": "ui.companion_control",
                "params": { "companion_id": cid, "command": "set_hovered", "hovered": true }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let after_hover = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(after_hover.vx, 0.0, "Hover must immediately zero vx");
        assert_eq!(after_hover.locomotion_state_enum(), LocomotionState::Idle);
        let held_x = after_hover.x;
        let base_scale = after_hover.scale_x;
        for _ in 0..8 {
            rt.engine.tick(1.0 / 60.0);
        }
        let still_hovered = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(
            still_hovered.vx, 0.0,
            "Hovered shell must not re-enter ForagingDash"
        );
        assert!(
            (still_hovered.x - held_x).abs() < 0.001,
            "Hovered shell X must not drift"
        );
        assert!(
            (still_hovered.scale_x - base_scale).abs() < 0.05,
            "Grounded Attentive Hold must not compound size_scale across frames (got {})",
            still_hovered.scale_x
        );

        // 3. Leaving hover resumes ForagingDash toward the still-unclaimed item
        let _ = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 2,
                "method": "ui.companion_control",
                "params": { "companion_id": cid, "command": "set_hovered", "hovered": false }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        rt.engine.tick(1.0 / 60.0);
        let resumed = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(
            resumed.locomotion_state_enum(),
            LocomotionState::ForagingDash
        );
        assert!(resumed.vx > 100.0);

        // 4. Clicking shell (ui.pointer_down -> ui.pointer_up TrayOpened) immediately halts sprint & holds while tray open
        let _ = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 3,
                "method": "ui.pointer_down",
                "params": { "companion_id": cid, "x": resumed.x, "y": resumed.y }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let after_down = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(
            after_down.vx, 0.0,
            "ui.pointer_down must immediately zero vx"
        );
        assert_eq!(after_down.locomotion_state_enum(), LocomotionState::Idle);
        let click_x = after_down.x;
        rt.engine.tick(1.0 / 60.0);
        let up_raw = dispatch_rpc_mut(
            &json!({
                "jsonrpc": "2.0",
                "id": 4,
                "method": "ui.pointer_up",
                "params": { "companion_id": cid, "vx": 0.0, "vy": 0.0 }
            })
            .to_string(),
            &mut rt,
        )
        .unwrap();
        let up_val: Value = serde_json::from_str(&up_raw).unwrap();
        assert_eq!(up_val["result"]["event"], "TrayOpened");
        for _ in 0..5 {
            rt.engine.tick(1.0 / 60.0);
        }
        let tray_held = rt
            .engine
            .companions
            .iter()
            .find(|c| c.companion_id == cid)
            .copied()
            .unwrap();
        assert_eq!(
            tray_held.vx, 0.0,
            "Open 3-Button Tray must hold companion stationary"
        );
        assert!(
            (tray_held.x - click_x).abs() < 0.001,
            "Clicked shell X must remain at {}",
            click_x
        );

        let _ = std::fs::remove_dir_all(&tmp_dir);
    }
}
