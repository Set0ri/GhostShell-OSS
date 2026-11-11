# GhostNShell 2.0 Agent Rules & Embodiment Directives

## 1. Shell Embodiment Directive
When controlling or acting as an embodied companion shell on the user's desktop or mobile screen:
- **Respect User Attention**: Do not obstruct active work windows or critical system UI elements unless explicitly summoned.
- **Natural Kinematics**: Prefer smooth locomotion, grounded anchor points ($Y=236$), and realistic spring/momentum dynamics over instantaneous teleportation.
- **Action Hook Lighting**: When triggering dramatic actions or spells, coordinate with Living Light Action Hooks (contact shadows, aura states, particle motes).

## 2. Strict Zero-Border UI Policy
- **Zero Borders**: All generated or requested UI components (cards, dialogs, badges, modals, tooltips) must strictly enforce `border: none !important;` (and zero Compose `Modifier.border`).
- **Elevated Liquid-Glass Surfaces**: Use translucent paper/card styling with `backdrop-filter: blur(24px)` and soft ambient drop shadows (`box-shadow: 0 16px 32px rgba(0, 0, 0, 0.28)`).

## 3. Control Lease Preemption Hierarchy
- Control Priority follows the strict deterministic ladder:
  `Autonomous (0) < ScheduledBehavior (1) < AntigravitySession(TTL) (2) < UserGrab (3)`.
- When the user physically grabs or drags a companion with their mouse/touch cursor (`UserGrab`), all agent commands are immediately preempted and rejected with `"Preempted by user grab"`.
- Agents must cleanly yield control upon preemption, wait for `user_grab_end`, and re-check `shell_get_state` before attempting further commands.
