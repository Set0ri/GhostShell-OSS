package com.ghostnshell.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Lightbulb
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Savings
import androidx.compose.material.icons.rounded.Science
import androidx.compose.material.icons.rounded.Speed
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.ghostnshell.NativeEngine
import com.ghostnshell.overlay.GhostOverlayService

/**
 * GhostNShell 2.0 — Milestone M4 Master Control Hub Screen (`ControlHubScreen.kt`)
 *
 * Unifies the mobile application surface into 1:1 parity with Desktop Electron Control Hub:
 * 1. Top brand bar with living light toggle, theme picker modal trigger, and overlay status.
 * 2. Responsive horizontal liquid-glass navigation rail switching between all 8 Control Hub screens:
 *    - 0: Stage Observer (`StageObserverScreen`) inside `RecessedStageWellBox`
 *    - 1: Shell Selector (`ShellSelectorScreen`) with 68-shell catalog
 *    - 2: Companion Chat (`ChatHistoryScreen`) with multimodal channels
 *    - 3: Swarm Dynamics (`SwarmScreen`) with 4 foveated tiers
 *    - 4: 4-Tier Settings (`SettingsScreen`) with physics rate & walking jitter
 *    - 5: AI Economics (`BudgetScreen`) with nano-USD cap & token ledger
 *    - 6: Studio Lab (`LabScreen`) with DualTrackShowcase (Rule 2 base animation)
 *    - 7: Diagnostics (`DiagnosticsScreen`) with 120Hz tick gauge & SPSC telemetry
 * 3. Floating "Deploy to Desktop" / "Recall All" action pill starting/stopping WindowManager overlay.
 *
 * Strictly enforces ZERO borders (`border: none !important;` parity).
 */
@Composable
fun ControlHubScreen(
    engineHandle: Long = 0L,
    activeThemeName: String = "Obsidian",
    onThemeChanged: (String) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current

    var activeTab by remember { mutableIntStateOf(0) }
    var livingLightEnabled by remember { mutableStateOf(true) }
    var showThemePicker by remember { mutableStateOf(false) }
    var overlayActive by remember { mutableStateOf(false) }
    var targetShellId by remember { mutableStateOf("aria") }

    Surface(
        modifier = modifier
            .fillMaxSize()
            .background(theme.bgDeep),
        color = Color.Transparent,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
        ) {
            // 1. Top Brand Header Bar
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                // Brand Title & Mascot Glyph
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .size(38.dp)
                            .shadow(6.dp, CircleShape, clip = false)
                            .clip(CircleShape)
                            .background(theme.accentPrimary),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Layers,
                            contentDescription = "GhostShell",
                            tint = if (theme.isLight) Color.White else Color(0xFF070B14),
                            modifier = Modifier.size(20.dp),
                        )
                    }

                    Column {
                        Text(
                            text = "GhostNShell 2.0",
                            color = theme.textPrimary,
                            fontSize = 17.sp,
                            fontWeight = FontWeight.Bold,
                        )
                        Text(
                            text = if (overlayActive) "Desktop Satellite Active" else "Ready · 120Hz SPSC",
                            color = if (overlayActive) theme.accentSecondary else theme.textSecondary,
                            fontSize = 11.sp,
                        )
                    }
                }

                // Controls: Living Light, Theme Picker, Deploy Action
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    // Living Light Toggle Button
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(
                                if (livingLightEnabled) theme.accentPrimary.copy(alpha = 0.25f)
                                else theme.cardElevated
                            )
                            .clickable(
                                role = Role.Switch,
                                onClick = {
                                    livingLightEnabled = !livingLightEnabled
                                    NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "settings.update",
                                        mapOf("living_light_default" to livingLightEnabled),
                                    )
                                },
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Lightbulb,
                            contentDescription = "Living Light",
                            tint = if (livingLightEnabled) theme.accentPrimary else theme.textSecondary,
                            modifier = Modifier.size(17.dp),
                        )
                    }

                    // Theme Picker Button
                    Box(
                        modifier = Modifier
                            .size(34.dp)
                            .clip(CircleShape)
                            .background(theme.cardElevated)
                            .clickable(role = Role.Button, onClick = { showThemePicker = true }),
                        contentAlignment = Alignment.Center,
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.Palette,
                            contentDescription = "Theme Picker",
                            tint = theme.accentPrimary,
                            modifier = Modifier.size(17.dp),
                        )
                    }

                    // Deploy / Recall Satellite Overlay Action Pill
                    GlassPillButton(
                        text = if (overlayActive) "Recall" else "Deploy",
                        icon = if (overlayActive) Icons.Rounded.Stop else Icons.Rounded.PlayArrow,
                        selected = overlayActive,
                        onClick = {
                            if (!overlayActive) {
                                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
                                    val intent = Intent(
                                        Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                        Uri.parse("package:${context.packageName}"),
                                    )
                                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                                    context.startActivity(intent)
                                } else {
                                    val svcIntent = Intent(context, GhostOverlayService::class.java)
                                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                                        context.startForegroundService(svcIntent)
                                    } else {
                                        context.startService(svcIntent)
                                    }
                                    overlayActive = true
                                }
                            } else {
                                context.stopService(Intent(context, GhostOverlayService::class.java))
                                overlayActive = false
                            }
                        },
                    )
                }
            }

            // 2. Responsive Horizontal Glass Pill Bar (8 Canonical Views)
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 4.dp)
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NavTabPill(index = 0, label = "Stage", icon = Icons.Rounded.Layers, activeTab = activeTab) { activeTab = 0 }
                NavTabPill(index = 1, label = "Wardrobe", icon = Icons.Rounded.Checkroom, activeTab = activeTab) { activeTab = 1 }
                NavTabPill(index = 2, label = "Chat", icon = Icons.Rounded.ChatBubble, activeTab = activeTab) { activeTab = 2 }
                NavTabPill(index = 3, label = "Swarm", icon = Icons.Rounded.Groups, activeTab = activeTab) { activeTab = 3 }
                NavTabPill(index = 4, label = "Cascade", icon = Icons.Rounded.Tune, activeTab = activeTab) { activeTab = 4 }
                NavTabPill(index = 5, label = "AI Hub", icon = Icons.Rounded.Savings, activeTab = activeTab) { activeTab = 5 }
                NavTabPill(index = 6, label = "Studio Lab", icon = Icons.Rounded.Science, activeTab = activeTab) { activeTab = 6 }
                NavTabPill(index = 7, label = "Diagnostics", icon = Icons.Rounded.Speed, activeTab = activeTab) { activeTab = 7 }
            }

            // 3. Screen Body Content
            Box(
                modifier = Modifier
                    .weight(1f)
                    .fillMaxWidth(),
            ) {
                when (activeTab) {
                    0 -> {
                        // Stage Observer wrapped in RecessedStageWellBox
                        Box(modifier = Modifier.fillMaxSize().padding(12.dp)) {
                            RecessedStageWellBox(
                                modifier = Modifier.fillMaxSize(),
                                cornerRadius = 20.dp,
                            ) {
                                StageObserverScreen(
                                    engineHandle = engineHandle,
                                    activeThemeName = activeThemeName,
                                    onThemeChanged = onThemeChanged,
                                    onMicTrigger = {},
                                    onAttachTrigger = {},
                                    onScreenshotTrigger = {},
                                    onClipTrigger = {},
                                    onLiveShareTrigger = {},
                                )
                            }
                        }
                    }
                    1 -> ShellSelectorScreen(
                        engineHandle = engineHandle,
                        initialTargetShellId = targetShellId,
                        onShellSpawned = { targetShellId = it },
                    )
                    2 -> ChatHistoryScreen(engineHandle = engineHandle)
                    3 -> SwarmScreen(engineHandle = engineHandle)
                    4 -> SettingsScreen(
                        engineHandle = engineHandle,
                        activeThemeName = activeThemeName,
                        onThemeChanged = onThemeChanged,
                    )
                    5 -> BudgetScreen(engineHandle = engineHandle)
                    6 -> LabScreen(engineHandle = engineHandle)
                    7 -> DiagnosticsScreen(engineHandle = engineHandle)
                }
            }
        }

        // Theme Picker Modal Sheet
        AnimatedVisibility(
            visible = showThemePicker,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            ThemePickerScreen(
                currentThemeName = activeThemeName,
                onDismiss = { showThemePicker = false },
                onThemeSelected = { newTheme ->
                    onThemeChanged(newTheme)
                    showThemePicker = false
                },
            )
        }
    }
}

@Composable
private fun NavTabPill(
    index: Int,
    label: String,
    icon: ImageVector,
    activeTab: Int,
    onClick: () -> Unit,
) {
    val isSelected = index == activeTab
    GlassPillButton(
        text = label,
        icon = icon,
        selected = isSelected,
        onClick = onClick,
    )
}
