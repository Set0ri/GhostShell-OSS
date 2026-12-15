package com.ghostnshell.ui

import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier

/**
 * GhostNShell 2.0 — Milestone M4 4-Tier Settings Cascade Screen (`SettingsScreen.kt`)
 *
 * Exposes the canonical 4-tier settings provenance resolver:
 * 1. System: Global defaults (60-120Hz physics rate, biological walking jitter ±8%, living light).
 * 2. Shell: Per-companion overrides (scale 0.75x/1.0x/1.45x, speech reading TTL).
 * 3. Session: DND snooze mode, spatial collision solver.
 * 4. Transient: Live window coordinates and ephemeral drag states.
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun SettingsScreen(
    engineHandle: Long = 0L,
    activeThemeName: String = GhostThemeSpec.GoogleLight.name,
    onThemeChanged: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    SettingsCascadeScreen(
        engineHandle = engineHandle,
        activeThemeName = activeThemeName,
        onThemeChanged = onThemeChanged,
    )
}
