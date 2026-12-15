package com.ghostnshell.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier

/**
 * GhostNShell 2.0 Master Control Hub Screen (`ControlHubScreen.kt`).
 *
 * Delegates directly to [GhostMobileShellScaffold] so embedded/preview hosts and [com.ghostnshell.MainActivity]
 * render identical 5-destination Liquid-Glass mobile chrome with zero border strokes.
 */
@Composable
fun ControlHubScreen(
    engineHandle: Long = 0L,
    activeThemeName: String = GhostThemeSpec.GoogleLight.name,
    onThemeChanged: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    var activeTab by remember { mutableStateOf(GhostMobileTab.STAGE) }
    var hubSubSection by remember { mutableStateOf(HubSubSection.CASCADE) }

    GhostMobileShellScaffold(
        engineHandle = engineHandle,
        activeThemeName = activeThemeName,
        onThemeChanged = onThemeChanged,
        activeTab = activeTab,
        onSelectTab = { activeTab = it },
        hubSubSection = hubSubSection,
        onSelectHubSubSection = { hubSubSection = it },
        modifier = modifier,
    )
}
