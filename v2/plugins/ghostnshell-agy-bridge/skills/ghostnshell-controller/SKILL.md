---
name: ghostnshell-controller
description: Controls embodied GhostNShell 2.0 companions across all 47 shells on desktop and mobile screens. Spawns/despawns companions, inspects foveated state, animates 35 Shimeji actions and recipes, moves/speaks, updates character names, predownloads <0.2ms GenUI bundles, and saves/rehydrates durable checkpoints.
---

# GhostNShell 2.0 Companion Controller Skill

Use this skill to inspect, spawn, puppeteer, customize, and communicate through embodied desktop and mobile GhostNShell 2.0 companion shells, pre-warm sub-0.2ms GenUI widget bundles, and manage SHA-256 verified `PROGRESS_CHECKPOINT.json` rehydration state.

## Available MCP Tools (15 Tools)

### 1. `shell_list`
Lists all 47 canonical companion shells (optionally filtered by substring), live spawned companions, and active lease holders.
```json
{
  "filter": "draco"
}
```

### 2. `shell_spawn`
Spawns a companion shell onto the live stage at `(x, y)`.
```json
{
  "shell_id": "draco_24fps",
  "x": 420.0,
  "y": 540.0
}
```

### 3. `shell_despawn`
Despawns an active companion shell by `companion_id` or `shell_id`.
```json
{
  "shell_id": "draco_24fps"
}
```

### 4. `shell_get_state`
Inspects real-time companion kinematics, locomotion/action state, character name, and control lease priority.
```json
{
  "shell_id": "antigravity"
}
```

### 5. `shell_get_name`
Reads the persistent custom Character Name and default identity of a companion shell.
```json
{
  "shell_id": "draco_24fps"
}
```

### 6. `shell_set_name`
Updates and persists a custom Character Name for a companion shell.
```json
{
  "shell_id": "draco_24fps",
  "name": "Heiress Draco"
}
```

### 7. `shell_takeover`
Acquires an `AntigravitySession` control lease (`priority=2`) with a specified time-to-live (TTL).
```json
{
  "shell_id": "antigravity",
  "session_id": "agent_session_42",
  "ttl_seconds": 30.0
}
```

### 8. `shell_release`
Releases an active session lease owned by `session_id` back to autonomous locomotion (`priority=0`).
```json
{
  "shell_id": "antigravity",
  "session_id": "agent_session_42"
}
```

### 9. `shell_speak`
Displays a liquid-glass chat talk bubble above the shell.
```json
{
  "shell_id": "antigravity",
  "session_id": "agent_session_42",
  "message": "System diagnostics complete. All telemetry nominal."
}
```

### 10. `shell_act`
Triggers any locomotion pose, 35-Action Shimeji Bench action, or composable recipe (e.g., `eat_popcorn`, `wand_duel`, `zero_g_singularity`).
```json
{
  "shell_id": "antigravity",
  "session_id": "agent_session_42",
  "action_name": "eat_popcorn"
}
```

### 11. `shell_move`
Smoothly moves the companion toward screen coordinate `(target_x, target_y)`.
```json
{
  "shell_id": "antigravity",
  "session_id": "agent_session_42",
  "target_x": 480.0,
  "target_y": 720.0,
  "duration_ms": 500
}
```

### 12. `genui_predownload`
Pre-warms and verifies `< 0.2ms` GenUI widget bundles in the local GenUI cache.
```json
{
  "bundle_ids": ["weather_card", "budget_ring", "task_strip"]
}
```

### 13. `checkpoint_save`
Atomically writes and SHA-256 signs `PROGRESS_CHECKPOINT.json` with a completed milestone or updated `active_tasks`.
```json
{
  "milestone": "M9-Wave2",
  "active_tasks": []
}
```

### 14. `checkpoint_status`
Reads the latest durable `PROGRESS_CHECKPOINT.json` sequence number, git commit SHA, completed milestone count, and SHA-256 checksum.
```json
{}
```

### 15. `checkpoint_resume`
Generates a structured context-rehydration brief from `PROGRESS_CHECKPOINT.json` after interrupts or context window compaction.
```json
{}
```

## Control Lease Preemption Hierarchy
- `Autonomous (0) < ScheduledBehavior (1) < AntigravitySession(TTL) (2) < UserGrab (3)`.
- Only the owning `AntigravitySession` holder can mutate or release a leased shell while its TTL is active.
- If a user physically grabs/drags the companion on screen (`priority=3`), any agent tool call immediately returns `{"success": false, "error": "Preempted by user grab"}`.
