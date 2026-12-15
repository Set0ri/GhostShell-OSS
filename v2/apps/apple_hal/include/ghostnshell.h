#ifndef GHOSTNSHELL_H
#define GHOSTNSHELL_H

#include <stddef.h>
#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/**
 * Opaque handle to the shared Rust `SharedGhostEngine` (`crates/ghostnshell-ffi/src/engine.rs`).
 */
typedef struct SharedGhostEngine SharedGhostEngine;

/* Swift cannot import over-aligned structs. Rust owns the aligned buffer.
 * Swift only reads its elements by pointer, with the same 64-byte stride. */
#if defined(__swift__)
#define GHOSTNSHELL_ALIGN64
#elif defined(_MSC_VER)
#define GHOSTNSHELL_ALIGN64 __declspec(align(64))
#elif defined(__GNUC__) || defined(__clang__)
#define GHOSTNSHELL_ALIGN64 __attribute__((aligned(64)))
#else
#define GHOSTNSHELL_ALIGN64
#endif

/**
 * Exact 64-byte cache-line-aligned C ABI mirror of `CompanionStateSnapshot` (`snapshot.rs`).
 */
typedef struct GHOSTNSHELL_ALIGN64 CompanionStateSnapshot {
    uint32_t companion_id;          /* 0..4 */
    float x;                        /* 4..8 */
    float y;                        /* 8..12 */
    float vx;                       /* 12..16 */
    float vy;                       /* 16..20 */
    float scale_x;                  /* 20..24 */
    float scale_y;                  /* 24..28 */
    float rotation;                 /* 28..32 */
    uint32_t state_flags;           /* 32..36 */
    uint8_t locomotion_state;       /* 36..37 */
    uint8_t facing_left;            /* 37..38 */
    uint8_t is_dragging;            /* 38..39 */
    uint8_t is_grounded;            /* 39..40 */
    uint8_t is_climbing;            /* 40..41 */
    uint8_t current_action_id;      /* 41..42 */
    uint16_t current_frame;         /* 42..44 */
    uint16_t total_frames;          /* 44..46 */
    int16_t screen_width;           /* 46..48 */
    int16_t screen_height;          /* 48..50 */
    uint8_t _pad_u8[2];             /* 50..52 */
    float aura_intensity;           /* 52..56 */
    float contact_shadow_y;         /* 56..60 */
    float contact_shadow_opacity;   /* 60..64 */
} CompanionStateSnapshot;

#if defined(__STDC_VERSION__) && __STDC_VERSION__ >= 201112L
_Static_assert(sizeof(CompanionStateSnapshot) == 64, "CompanionStateSnapshot must be exactly 64 bytes");
#if !defined(__swift__)
_Static_assert(_Alignof(CompanionStateSnapshot) == 64, "CompanionStateSnapshot must be 64-byte cache-line aligned");
#endif
#endif

/* Core Lifecycle & Simulation */
SharedGhostEngine *ghostnshell_engine_create(uint32_t width, uint32_t height);
void ghostnshell_engine_destroy(SharedGhostEngine *engine);
void ghostnshell_engine_tick(SharedGhostEngine *engine, float dt_seconds);
void ghostnshell_engine_set_performance_mode(SharedGhostEngine *engine, uint8_t mode_u8);
void ghost_set_performance_mode(SharedGhostEngine *engine, uint8_t mode_u8, uint32_t custom_fps);
void ghostnshell_engine_spawn_companion(SharedGhostEngine *engine, uint32_t id, float x, float y);
void ghostnshell_engine_spawn_item(SharedGhostEngine *engine, uint32_t id, uint8_t item_type_u8, float x, float y);
void ghostnshell_engine_handle_drag(SharedGhostEngine *engine, uint32_t id, float x, float y);
void ghostnshell_engine_release_drag(SharedGhostEngine *engine, uint32_t id, float vx, float vy);
uint32_t ghostnshell_engine_get_snapshots(SharedGhostEngine *engine, CompanionStateSnapshot *out_buf, uint32_t max_count);
const CompanionStateSnapshot *ghost_engine_get_snapshot_buffer(const SharedGhostEngine *engine, size_t *out_count);
const CompanionStateSnapshot *ghostnshell_engine_get_snapshot_buffer(const SharedGhostEngine *engine, size_t *out_count);
const uint8_t *ghostnshell_engine_get_buffer_ptr(SharedGhostEngine *engine);
uint32_t ghostnshell_engine_get_buffer_bytes(SharedGhostEngine *engine);
uint32_t ghostnshell_catalog_get_shell_count(SharedGhostEngine *engine);

/* Living Light & Spring Physics */
void ghostnshell_engine_set_aura(SharedGhostEngine *engine, uint32_t companion_id, uint8_t aura_u8);
void ghostnshell_engine_apply_squash(SharedGhostEngine *engine, uint32_t companion_id, float impulse);
void ghostnshell_engine_trigger_hook(SharedGhostEngine *engine, uint32_t companion_id, uint8_t event_type_u8, float intensity);

/* AI Keys, Local Gemma & Atomic Hard USD Budget */
int32_t ghostnshell_ai_set_key(SharedGhostEngine *engine, const char *provider_ptr, const char *key_ptr);
int32_t ghostnshell_ai_has_key(SharedGhostEngine *engine, const char *provider_ptr);
void ghostnshell_ai_set_gemma_checked(SharedGhostEngine *engine, int32_t checked);
void ghostnshell_budget_set_hard_cap(SharedGhostEngine *engine, double cap_usd);
double ghostnshell_budget_get_spend(SharedGhostEngine *engine);
uint64_t ghostnshell_budget_reserve(SharedGhostEngine *engine, double estimated_usd, const char *provider_ptr, const char *model_ptr, uint64_t timestamp_secs);
int32_t ghostnshell_budget_commit(SharedGhostEngine *engine, uint64_t reservation_id, double actual_usd);
int32_t ghostnshell_budget_refund(SharedGhostEngine *engine, uint64_t reservation_id);

/* Swarm Duels, Couple Arc & Scoped AI Names */
int32_t ghostnshell_swarm_trigger_duel(SharedGhostEngine *engine, uint32_t harry_id, uint32_t draco_id, const char *action_ptr);
int32_t ghostnshell_swarm_advance_couple_stage(SharedGhostEngine *engine, uint32_t harry_id, uint32_t draco_id);
int32_t ghostnshell_swarm_set_ai_name(SharedGhostEngine *engine, const char *ai_id_ptr, const char *user_id_ptr, const char *nickname_ptr);

/* Floating UI Pointer State Machine & Exponential Snooze Bubble */
void ghostnshell_ui_pointer_down(SharedGhostEngine *engine, uint32_t companion_id, float x, float y);
void ghostnshell_ui_pointer_move(SharedGhostEngine *engine, uint32_t companion_id, float x, float y);
int32_t ghostnshell_ui_pointer_up(SharedGhostEngine *engine, uint32_t companion_id, double current_time);
int32_t ghostnshell_ui_bubble_click(SharedGhostEngine *engine, uint32_t companion_id);
int32_t ghostnshell_ui_is_bubble_visible(SharedGhostEngine *engine, uint32_t companion_id, double current_time);

/* Deterministic Control Leases */
int32_t ghostnshell_control_request_lease(SharedGhostEngine *engine, uint32_t companion_id, uint8_t priority, const char *holder_ptr, double ttl_secs, double current_time);
int32_t ghostnshell_control_release_lease(SharedGhostEngine *engine, uint32_t companion_id, const char *holder_ptr);
void ghostnshell_control_user_grab_start(SharedGhostEngine *engine, uint32_t companion_id, double current_time);
void ghostnshell_control_user_grab_end(SharedGhostEngine *engine, uint32_t companion_id);
uint8_t ghostnshell_control_get_priority(SharedGhostEngine *engine, uint32_t companion_id, double current_time);

/* Telemetry Lab & MCP Bridges */
uint8_t ghostnshell_lab_toggle_bounding_boxes(SharedGhostEngine *engine);
size_t ghostnshell_lab_get_telemetry_json(SharedGhostEngine *engine, uint8_t *out_buf, size_t max_len);
void ghostnshell_lab_log_error(SharedGhostEngine *engine, const char *subsystem_ptr, int32_t code, const char *msg_ptr, uint8_t severity_u8);
size_t ghostnshell_lab_mcp_client_request(SharedGhostEngine *engine, const char *req_json_ptr, uint8_t *out_buf, size_t max_len);
size_t ghostnshell_lab_inbound_mcp_execute(SharedGhostEngine *engine, const char *tool_name_ptr, const char *params_json_ptr, double current_time, uint8_t *out_buf, size_t max_len);

#ifdef __cplusplus
}
#endif

#endif /* GHOSTNSHELL_H */
