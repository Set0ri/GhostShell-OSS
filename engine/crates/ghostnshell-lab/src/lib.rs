pub mod character_studio;
pub mod genui_lookup;
pub mod inbound_mcp_server;
pub mod mcp_client_bridge;
pub mod settings_cascade;
pub mod telemetry;

// Re-exports for convenience
pub use character_studio::{
    inspect_image_bytes, AnchorPoint, AnimationPipeline, CharacterStudioStateMachine,
    GenericActionRecipe, ImageFormat, ReferenceImage, ShellCreationManifest, StudioStage,
};
pub use genui_lookup::{
    wyhash64, wyhash_str, ComponentMetadata, GenUiLookupEngine, ProductQuantizerTable, WyHashMap,
};
pub use inbound_mcp_server::{InboundMcpServer, ShellStateResponse};
pub use mcp_client_bridge::{
    BrowserState, EmailThread, ExternalMcpUpstream, JsonRpcError, JsonRpcRequest, JsonRpcResponse,
    McpClientBridge, TaskRecord,
};
pub use settings_cascade::{
    CharacterDefaultProfile, ChatAiMode, ChatDisplayMode, DebouncedSettingsStore,
    EffectiveSettings, MessageTrigger, PhysicalBehavior, SettingsCascade, ShellSettingsProfile,
    SpeechCadence, SystemSettings,
};
pub use telemetry::{
    sample_os_process_raw, BoundingBoxToggles, ErrorSeverity, ResourceTelemetry, StructuredError,
    StructuredErrorRingBuffer, TelemetryHudSnapshot, TelemetryLab, TimingMetrics,
};
