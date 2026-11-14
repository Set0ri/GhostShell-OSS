package com.ghostnshell.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.consumeWindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.ChatBubble
import androidx.compose.material.icons.rounded.Checkroom
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.RocketLaunch
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Sync
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.LifecycleEventObserver
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.ghostnshell.GhostShellBrandBadge
import com.ghostnshell.NativeEngine
import com.ghostnshell.overlay.GhostOverlayService
import kotlinx.coroutines.delay

/**
 * Top-level mobile navigation destinations grouped into 5 primary ergonomic destinations.
 */
enum class GhostMobileTab(
    val label: String,
    val icon: ImageVector,
) {
    STAGE("Stage", Icons.Rounded.Layers),
    WARDROBE("Wardrobe", Icons.Rounded.Checkroom),
    CHAT("Chat", Icons.Rounded.ChatBubble),
    LAB("Lab", Icons.Rounded.AutoAwesome),
    HUB("Hub", Icons.Rounded.Tune),
}

/**
 * Nested sections inside the Hub destination (`Cascade`, `Budget`, `Swarm`, `Diagnostics`, `Onboard`).
 */
enum class HubSubSection(
    val label: String,
    val subtitle: String,
) {
    CASCADE("Cascade", "4-Tier Settings"),
    BUDGET("Budget", "AI Economics"),
    SWARM("Swarm", "Multi-Agent"),
    DIAGNOSTICS("Diagnostics", "Engine Telemetry"),
    ONBOARD("Onboard", "Quick Setup"),
}

/**
 * Closed state machine tracking desktop WindowManager overlay deployment and failure recovery.
 */
sealed interface OverlayPhase {
    data object Idle : OverlayPhase
    data object Deploying : OverlayPhase
    data object Active : OverlayPhase
    data object Recalling : OverlayPhase
    data class BlockedPermission(val message: String) : OverlayPhase
    data class Failed(val message: String) : OverlayPhase
}

/**
 * Unified borderless liquid-glass mobile shell chrome shared by [com.ghostnshell.MainActivity],
 * [ControlHubScreen], and visual screenshot tests.
 */
@Composable
fun GhostMobileShellScaffold(
    engineHandle: Long,
    activeThemeName: String,
    onThemeChanged: (String) -> Unit,
    activeTab: GhostMobileTab,
    onSelectTab: (GhostMobileTab) -> Unit,
    hubSubSection: HubSubSection,
    onSelectHubSubSection: (HubSubSection) -> Unit,
    onMicTrigger: ((String) -> Unit) -> Unit = {},
    onAttachTrigger: () -> Unit = {},
    onScreenshotTrigger: () -> Unit = {},
    onClipTrigger: () -> Unit = {},
    onLiveShareTrigger: () -> Unit = {},
    chatAttachedPhoto: Pair<String, String>? = null,
    onRequestPhotoAttach: () -> Unit = {},
    onClearAttachedPhoto: () -> Unit = {},
    onMicDictate: ((String) -> Unit) -> Unit = {},
    onVisionCaptureTrigger: (() -> Unit)? = null,
    studioUploadedSprite: Pair<String, String>? = null,
    onRequestSpriteUpload: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val theme = LocalGhostTheme.current
    val serviceActive by GhostOverlayService.activeFlow.collectAsState()

    var showThemePicker by remember { mutableStateOf(false) }
    var overlayPhase by remember {
        mutableStateOf<OverlayPhase>(if (serviceActive) OverlayPhase.Active else OverlayPhase.Idle)
    }

    LaunchedEffect(serviceActive) {
        overlayPhase = if (serviceActive) {
            OverlayPhase.Active
        } else {
            when (overlayPhase) {
                is OverlayPhase.Active, is OverlayPhase.Recalling -> OverlayPhase.Idle
                else -> overlayPhase
            }
        }
    }

    LaunchedEffect(overlayPhase) {
        if (overlayPhase is OverlayPhase.Deploying || overlayPhase is OverlayPhase.Recalling) {
            delay(5_000L)
            val currentActive = GhostOverlayService.isActive
            overlayPhase = when (overlayPhase) {
                is OverlayPhase.Deploying -> if (currentActive) {
                    OverlayPhase.Active
                } else {
                    OverlayPhase.Failed("Overlay startup timed out. Verify overlay permission or battery settings.")
                }
                is OverlayPhase.Recalling -> if (!currentActive) {
                    OverlayPhase.Idle
                } else {
                    OverlayPhase.Failed("Overlay recall timed out; service still active.")
                }
                else -> overlayPhase
            }
        }
    }

    DisposableEffect(lifecycleOwner, context) {
        val observer = LifecycleEventObserver { _, event ->
            if (event == Lifecycle.Event.ON_RESUME) {
                val running = GhostOverlayService.isActive
                overlayPhase = when {
                    running -> OverlayPhase.Active
                    overlayPhase is OverlayPhase.BlockedPermission &&
                        (Build.VERSION.SDK_INT < Build.VERSION_CODES.M || Settings.canDrawOverlays(context)) -> {
                        OverlayPhase.Idle
                    }
                    overlayPhase is OverlayPhase.Active -> OverlayPhase.Idle
                    else -> overlayPhase
                }
            }
        }
        lifecycleOwner.lifecycle.addObserver(observer)
        onDispose { lifecycleOwner.lifecycle.removeObserver(observer) }
    }

    BackHandler(enabled = showThemePicker || activeTab != GhostMobileTab.STAGE) {
        if (showThemePicker) {
            showThemePicker = false
        } else {
            onSelectTab(GhostMobileTab.STAGE)
        }
    }

    val density = LocalDensity.current
    val imeVisible = WindowInsets.ime.getBottom(density) > with(density) { 48.dp.roundToPx() }

    val triggerOverlayAction: () -> Unit = {
        when (overlayPhase) {
            is OverlayPhase.Deploying, is OverlayPhase.Recalling -> Unit
            is OverlayPhase.Active -> {
                overlayPhase = OverlayPhase.Recalling
                runCatching {
                    context.stopService(Intent(context, GhostOverlayService::class.java))
                }.onFailure { err ->
                    overlayPhase = OverlayPhase.Failed(err.message ?: "Unable to stop overlay service.")
                }
            }
            is OverlayPhase.Idle, is OverlayPhase.BlockedPermission, is OverlayPhase.Failed -> {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(context)) {
                    overlayPhase = OverlayPhase.BlockedPermission(
                        "Grant 'Display over other apps' permission to deploy desktop companions."
                    )
                    runCatching {
                        val permIntent = Intent(
                            Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                            Uri.parse("package:${context.packageName}"),
                        ).apply {
                            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                        }
                        context.startActivity(permIntent)
                    }
                } else {
                    overlayPhase = OverlayPhase.Deploying
                    runCatching {
                        startGhostOverlayService(context)
                    }.onFailure { err ->
                        overlayPhase = OverlayPhase.Failed(err.message ?: "Unable to start overlay service.")
                    }
                }
            }
        }
    }

    Box(modifier = modifier.fillMaxSize()) {
        RadialAuraBackdrop(modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .consumeWindowInsets(WindowInsets.systemBars)
                    .imePadding(),
            ) {
                TopHeaderBar(
                    themeName = theme.name,
                    overlayPhase = overlayPhase,
                    serviceActive = serviceActive,
                    onOpenThemePicker = { showThemePicker = true },
                    onOverlayAction = triggerOverlayAction,
                )

                val alertMessage = when (val phase = overlayPhase) {
                    is OverlayPhase.BlockedPermission -> phase.message
                    is OverlayPhase.Failed -> phase.message
                    else -> null
                }
                AnimatedVisibility(visible = alertMessage != null) {
                    if (alertMessage != null) {
                        LiquidGlassCard(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(horizontal = 16.dp, vertical = 4.dp),
                            elevated = true,
                            cornerRadius = 16.dp,
                            contentPadding = 12.dp,
                        ) {
                            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Warning,
                                        contentDescription = "Overlay Notice",
                                        tint = theme.accentSecondary,
                                        modifier = Modifier.size(18.dp),
                                    )
                                    Text(
                                        text = alertMessage,
                                        color = theme.textPrimary,
                                        fontSize = 12.sp,
                                        modifier = Modifier.weight(1f),
                                    )
                                }
                                Row(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    GlassPillButton(
                                        text = if (overlayPhase is OverlayPhase.BlockedPermission) "Grant Access" else "Retry",
                                        onClick = triggerOverlayAction,
                                        selected = true,
                                        compact = true,
                                    )
                                    GlassPillButton(
                                        text = "Dismiss",
                                        onClick = { overlayPhase = if (serviceActive) OverlayPhase.Active else OverlayPhase.Idle },
                                        compact = true,
                                    )
                                }
                            }
                        }
                    }
                }

                // Non-scrolling content host so child LazyColumn/LazyVerticalGrid own scrolling cleanly.
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                ) {
                    when (activeTab) {
                        GhostMobileTab.STAGE -> StageObserverScreen(
                            engineHandle = engineHandle,
                            activeThemeName = activeThemeName,
                            onThemeChanged = onThemeChanged,
                            onMicTrigger = onMicTrigger,
                            onAttachTrigger = onAttachTrigger,
                            onScreenshotTrigger = onScreenshotTrigger,
                            onClipTrigger = onClipTrigger,
                            onLiveShareTrigger = onLiveShareTrigger,
                        )
                        GhostMobileTab.WARDROBE -> WardrobeStoreScreen(
                            engineHandle = engineHandle,
                        )
                        GhostMobileTab.CHAT -> ChatHistoryScreen(
                            engineHandle = engineHandle,
                            attachedPhoto = chatAttachedPhoto,
                            onRequestPhotoAttach = onRequestPhotoAttach,
                            onClearAttachedPhoto = onClearAttachedPhoto,
                            onMicDictate = onMicDictate,
                            onVisionCaptureTrigger = onVisionCaptureTrigger,
                            onOpenBudget = {
                                onSelectHubSubSection(HubSubSection.BUDGET)
                                onSelectTab(GhostMobileTab.HUB)
                            },
                        )
                        GhostMobileTab.LAB -> LabStudioScreen(
                            engineHandle = engineHandle,
                            uploadedSpriteBase64 = studioUploadedSprite,
                            onRequestSpriteUpload = onRequestSpriteUpload,
                        )
                        GhostMobileTab.HUB -> HubSectionContent(
                            engineHandle = engineHandle,
                            activeThemeName = activeThemeName,
                            onThemeChanged = onThemeChanged,
                            subSection = hubSubSection,
                            onSelectSubSection = onSelectHubSubSection,
                            onNavigateToStage = { onSelectTab(GhostMobileTab.STAGE) },
                        )
                    }
                }

                AnimatedVisibility(
                    visible = !imeVisible,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    FloatingBottomDock(
                        activeTab = activeTab,
                        onSelectTab = onSelectTab,
                    )
                }
            }
        }

        AnimatedVisibility(
            visible = showThemePicker,
            enter = fadeIn(),
            exit = fadeOut(),
        ) {
            ThemePickerScreen(
                currentThemeName = theme.name,
                onDismiss = { showThemePicker = false },
                onThemeSelected = { selected ->
                    showThemePicker = false
                    if (engineHandle != 0L) {
                        NativeEngine.executeRpcMap(
                            engineHandle,
                            "settings.update",
                            mapOf("theme" to selected),
                        )
                    }
                    GhostThemeBus.notifyThemeChanged(selected)
                    onThemeChanged(selected)
                },
            )
        }
    }
}

@Composable
private fun TopHeaderBar(
    themeName: String,
    overlayPhase: OverlayPhase,
    serviceActive: Boolean,
    onOpenThemePicker: () -> Unit,
    onOverlayAction: () -> Unit,
) {
    val theme = LocalGhostTheme.current
    val subtitle = when (overlayPhase) {
        is OverlayPhase.Active -> "$themeName | Overlay Live"
        is OverlayPhase.Deploying -> "$themeName | Deploying..."
        is OverlayPhase.Recalling -> "$themeName | Recalling..."
        is OverlayPhase.BlockedPermission -> "$themeName | Permission Needed"
        is OverlayPhase.Failed -> "$themeName | Retry Needed"
        is OverlayPhase.Idle -> if (serviceActive) "$themeName | Overlay Live" else "$themeName | Studio Ready"
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 16.dp, vertical = 10.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            GhostShellBrandBadge(modifier = Modifier.size(34.dp))
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "GhostShell",
                    color = theme.textPrimary,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Bold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(
                    text = subtitle,
                    color = if (serviceActive) theme.accentSecondary else theme.textSecondary,
                    fontSize = 11.5.sp,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = 44.dp, minHeight = 44.dp)
                    .clip(CircleShape)
                    .clickable(role = Role.Button, onClick = onOpenThemePicker),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .size(36.dp)
                        .shadow(8.dp, CircleShape, clip = false)
                        .clip(CircleShape)
                        .background(
                            Brush.linearGradient(
                                colors = listOf(theme.accentPrimary, theme.accentSecondary),
                            ),
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Palette,
                        contentDescription = "Theme Picker",
                        tint = if (theme.isLight) Color.White else Color(0xFF070B14),
                        modifier = Modifier.size(18.dp),
                    )
                }
            }

            OverlayDeployPill(
                overlayPhase = overlayPhase,
                onClick = onOverlayAction,
            )
        }
    }
}

@Composable
private fun OverlayDeployPill(
    overlayPhase: OverlayPhase,
    onClick: () -> Unit,
) {
    val label = when (overlayPhase) {
        is OverlayPhase.Active -> "Recall"
        is OverlayPhase.Deploying -> "Deploying"
        is OverlayPhase.Recalling -> "Recalling"
        is OverlayPhase.BlockedPermission -> "Permission"
        is OverlayPhase.Failed -> "Retry"
        is OverlayPhase.Idle -> "Deploy"
    }
    val icon = when (overlayPhase) {
        is OverlayPhase.Active -> Icons.Rounded.Stop
        is OverlayPhase.Deploying, is OverlayPhase.Recalling -> Icons.Rounded.Sync
        is OverlayPhase.BlockedPermission, is OverlayPhase.Failed -> Icons.Rounded.Warning
        is OverlayPhase.Idle -> Icons.Rounded.RocketLaunch
    }
    val busy = overlayPhase is OverlayPhase.Deploying || overlayPhase is OverlayPhase.Recalling
    GlassPillButton(
        text = label,
        icon = icon,
        selected = overlayPhase is OverlayPhase.Active,
        enabled = !busy,
        compact = true,
        onClick = onClick,
    )
}

@Composable
private fun FloatingBottomDock(
    activeTab: GhostMobileTab,
    onSelectTab: (GhostMobileTab) -> Unit,
) {
    val theme = LocalGhostTheme.current
    val dockShape = RoundedCornerShape(26.dp)
    Surface(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 12.dp, vertical = 6.dp)
            .shadow(16.dp, dockShape, clip = false),
        shape = dockShape,
        color = theme.effectiveCardColor(elevated = true),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 6.dp, vertical = 6.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            GhostMobileTab.entries.forEach { tab ->
                val selected = tab == activeTab
                val pillBg by animateColorAsState(
                    targetValue = if (selected) theme.accentPrimary.copy(alpha = 0.20f) else Color.Transparent,
                    label = "dockTab_${tab.name}",
                )
                val fgColor = if (selected) theme.accentPrimary else theme.textSecondary
                Column(
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp)
                        .clip(RoundedCornerShape(18.dp))
                        .background(pillBg)
                        .clickable(role = Role.Tab, onClick = { onSelectTab(tab) })
                        .padding(horizontal = 4.dp, vertical = 6.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.Center,
                ) {
                    Icon(
                        imageVector = tab.icon,
                        contentDescription = tab.label,
                        tint = fgColor,
                        modifier = Modifier.size(20.dp),
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = tab.label,
                        color = if (selected) theme.textPrimary else theme.textSecondary,
                        fontSize = 11.sp,
                        fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

/**
 * Non-recursive host for the 5 secondary mobile surfaces inside the `Hub` tab.
 */
@Composable
fun HubSectionContent(
    engineHandle: Long,
    activeThemeName: String,
    onThemeChanged: (String) -> Unit,
    subSection: HubSubSection,
    onSelectSubSection: (HubSubSection) -> Unit,
    onNavigateToStage: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.fillMaxSize()) {
        LiquidGlassCard(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
            elevated = false,
            cornerRadius = 18.dp,
            contentPadding = 10.dp,
        ) {
            GlassFlowPillGroup(
                options = HubSubSection.entries.map { it.name to it.label },
                selectedKey = subSection.name,
                onSelect = { chosen ->
                    HubSubSection.entries.firstOrNull { it.name == chosen }?.let(onSelectSubSection)
                },
                compact = true,
            )
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            when (subSection) {
                HubSubSection.CASCADE -> SettingsCascadeScreen(
                    engineHandle = engineHandle,
                    activeThemeName = activeThemeName,
                    onThemeChanged = onThemeChanged,
                )
                HubSubSection.BUDGET -> AiHubBudgetScreen(engineHandle = engineHandle)
                HubSubSection.SWARM -> SwarmBehaviorScreen(engineHandle = engineHandle)
                HubSubSection.DIAGNOSTICS -> DiagnosticsScreen(engineHandle = engineHandle)
                HubSubSection.ONBOARD -> OnboardingScreen(
                    engineHandle = engineHandle,
                    onCompleted = onNavigateToStage,
                )
            }
        }
    }
}

private fun startGhostOverlayService(context: Context) {
    val svcIntent = Intent(context, GhostOverlayService::class.java)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(svcIntent)
    } else {
        context.startService(svcIntent)
    }
}
