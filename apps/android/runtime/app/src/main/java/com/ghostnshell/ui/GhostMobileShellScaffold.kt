package com.ghostnshell.ui

import com.ghostnshell.mobile.trackDock
import com.ghostnshell.mobile.rememberDockState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import com.ghostnshell.sensory.ScreenShare
import com.ghostnshell.motion.AnimatedShellIcon
import androidx.compose.ui.semantics.clearAndSetSemantics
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
import androidx.compose.foundation.LocalIndication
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
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BarChart
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.Memory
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
import com.ghostnshell.mobile.*
import com.ghostnshell.NativeEngine
import com.ghostnshell.overlay.GhostOverlayService
import kotlinx.coroutines.delay

/**
 * Retain saved ordinals. STAGE and WARDROBE share one dock destination.
 */
enum class GhostMobileTab(val label: String) {
    STAGE("Shells"),
    WARDROBE("Shelldex"),
    CHAT("Chat"),
    LAB("Lab"),
    HUB("Settings"),
}

enum class HubSubSection(
    val label: String,
    val subtitle: String,
) {
    CASCADE("Prefs", "4-Tier Settings"),
    BUDGET("Models", "Models & budget"),
    SWARM("Swarm", "Multi-Agent"),
    DIAGNOSTICS("Stats", "Engine Telemetry"),
    ONBOARD("Setup", "Quick Setup"),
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
    onVisionCaptureTrigger: (suspend () -> String?)? = null,
    micListening: Boolean = false,
    studioUploadedSprite: Pair<String, String>? = null,
    onRequestSpriteUpload: () -> Unit = {},
    onClearSpriteUpload: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val theme = LocalGhostTheme.current
    val serviceActive by GhostOverlayService.activeFlow.collectAsState()

    var stageCompanionId by remember(engineHandle) { mutableStateOf<Int?>(null) }
    var homeTap by remember { mutableStateOf(0) }
    var showVision by remember { mutableStateOf(false) }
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
                        runCatching {
                            startGhostOverlayService(context)
                            OverlayPhase.Deploying
                        }.getOrElse { OverlayPhase.Failed("Couldn’t show your shells. Try again.") }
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

    val tabStates = androidx.compose.runtime.saveable.rememberSaveableStateHolder()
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
                        "Choose GhostShell in Android settings and turn on Display over other apps. Return here to deploy."
                    )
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
        val showingNotice = showVision || overlayPhase is OverlayPhase.BlockedPermission || overlayPhase is OverlayPhase.Failed
        val dock = rememberDockState(activeTab, imeVisible || showingNotice || showThemePicker)
        RadialAuraBackdrop(modifier = Modifier.fillMaxSize().then(
            if (showingNotice) Modifier.clearAndSetSemantics {} else Modifier
        )) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .consumeWindowInsets(WindowInsets.systemBars)
                    .imePadding().trackDock(dock),
            ) {
                if (activeTab != GhostMobileTab.STAGE && activeTab != GhostMobileTab.WARDROBE && activeTab != GhostMobileTab.CHAT && !imeVisible) {
                    Row(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 6.dp),
                        verticalAlignment = Alignment.CenterVertically) {
                        Text(when (activeTab) {
                            GhostMobileTab.LAB -> "Lab"
                            else -> "Settings"
                        }, Modifier.weight(1f).padding(start = 5.dp), color = theme.textPrimary, fontSize = 25.sp,
                            letterSpacing = (-.6).sp, fontWeight = FontWeight.Bold)
                        CircleAction(Icons.Rounded.Palette, "Theme Picker", theme.accentTertiary) { showThemePicker = true }
                    }
                }

                // Non-scrolling content host so child LazyColumn/LazyVerticalGrid own scrolling cleanly.
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .fillMaxWidth(),
                ) {
                    tabStates.SaveableStateProvider(activeTab.name) {
                        when (activeTab) {
                            GhostMobileTab.STAGE, GhostMobileTab.WARDROBE -> StageObserverScreen(
                                selectedCompanionId = stageCompanionId,
                                homeTap = homeTap,
                                onCompanionSelected = { stageCompanionId = it },
                                active = serviceActive,
                                busy = overlayPhase is OverlayPhase.Recalling || overlayPhase is OverlayPhase.Deploying,
                                onToggle = triggerOverlayAction,
                                engineHandle = engineHandle,
                                activeThemeName = activeThemeName,
                                onThemeChanged = onThemeChanged,
                                onMicTrigger = onMicTrigger,
                                onAttachTrigger = onAttachTrigger,
                                onScreenshotTrigger = onScreenshotTrigger,
                                onVisionCaptureTrigger = onVisionCaptureTrigger,
                                onClipTrigger = onClipTrigger,
                                onLiveShareTrigger = onLiveShareTrigger,
                            )
                            GhostMobileTab.CHAT -> ChatHistoryScreen(
                                onShowTheme = { showThemePicker = true },
                                stageCompanionId = stageCompanionId,
                                engineHandle = engineHandle,
                                attachedPhoto = chatAttachedPhoto,
                                onRequestPhotoAttach = onRequestPhotoAttach,
                                onClearAttachedPhoto = onClearAttachedPhoto,
                                onMicDictate = onMicDictate,
                                onLiveShareTrigger = onLiveShareTrigger,
                                micListening = micListening,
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
                                onClearSpriteUpload = onClearSpriteUpload,
                            )
                            GhostMobileTab.HUB -> HubSectionContent(
                                engineHandle = engineHandle,
                                activeThemeName = activeThemeName,
                                onThemeChanged = onThemeChanged,
                                subSection = hubSubSection,
                                onSelectSubSection = onSelectHubSubSection,
                                onOpenVision = {
                                    val owner = ScreenShare.owner
                                    if (owner != null) owner.stopLiveScreenShare() else showVision = true
                                },
                                onNavigateToStage = { onSelectTab(GhostMobileTab.STAGE) },
                            )
                        }
                    }
                }

                AnimatedVisibility(
                    visible = !imeVisible,
                    enter = fadeIn() + expandVertically(),
                    exit = fadeOut() + shrinkVertically(),
                ) {
                    val tabs = remember { GhostMobileTab.entries.filterNot { it == GhostMobileTab.WARDROBE } }
                    val selected = if (activeTab == GhostMobileTab.WARDROBE) GhostMobileTab.STAGE else activeTab
                    PhoneDock(dock, tabs.indexOf(selected), theme.bgDeep, theme.chrome) {
                        if (selected == GhostMobileTab.STAGE && tabs[it] == selected) homeTap++
                        onSelectTab(tabs[it])
                    }
                }
            }
        }

        if (showVision) {
            ScreenPerceptionSheet(
                engineHandle, onDismiss = { showVision = false },
                onSnapshot = { showVision = false; onScreenshotTrigger() },
                onShare = { showVision = false; onLiveShareTrigger() },
                onModel = {
                    showVision = false
                    onSelectHubSubSection(HubSubSection.BUDGET)
                    onSelectTab(GhostMobileTab.HUB)
                },
            )
        }
        com.ghostnshell.mobile.GrowthNotice(Modifier.align(Alignment.TopCenter).padding(top = 65.dp))
        val notice = when (val state = overlayPhase) {
            is OverlayPhase.BlockedPermission -> state.message
            is OverlayPhase.Failed -> state.message
            else -> null
        }
        if (notice != null) {
            val blocked = overlayPhase is OverlayPhase.BlockedPermission
            val dismiss: () -> Unit = { overlayPhase = if (serviceActive) OverlayPhase.Active else OverlayPhase.Idle }
            BackHandler { dismiss() }
            Box(Modifier.fillMaxSize().background(androidx.compose.ui.graphics.Color.Black.copy(.48f))
                .clickable(onClickLabel = "Dismiss notice", onClick = dismiss)
                .navigationBarsPadding().padding(14.dp), contentAlignment = Alignment.BottomCenter) {
                LiquidGlassCard(Modifier.fillMaxWidth().clickable(
                    interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                    indication = null, onClick = {}), containerColorOverride = theme.effectiveCardColor(false).copy(alpha = 1f),
                    contentPadding = 22.dp) {
                    Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        if (blocked) DeploymentPreview(engineHandle)
                        Text(if (blocked) "Allow floating shells" else "Couldn’t show shells", color = theme.textPrimary,
                            fontSize = 21.sp, fontWeight = FontWeight.Bold)
                        Text(notice, color = theme.textSecondary, fontSize = 15.sp, lineHeight = 22.sp)
                        if (blocked) Text("Screen sharing is optional. Start it in Chat or a shell’s Vision tray.",
                            color = theme.chrome.selectedText, fontSize = 14.sp, lineHeight = 19.sp)
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            GlassPillButton("Dismiss", dismiss, Modifier.weight(1f))
                            GlassPillButton(if (blocked) "Settings" else "Retry", {
                                if (!blocked || Settings.canDrawOverlays(context)) triggerOverlayAction()
                                else runCatching {
                                    context.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                        Uri.parse("package:${context.packageName}")))
                                }.onFailure {
                                    overlayPhase = OverlayPhase.Failed("Open Android settings and allow GhostShell to display over other apps.")
                                }
                            }, Modifier.weight(1.25f), primary = true)
                        }
                    }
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
fun HubSectionContent(
    engineHandle: Long,
    activeThemeName: String,
    onThemeChanged: (String) -> Unit,
    subSection: HubSubSection,
    onSelectSubSection: (HubSubSection) -> Unit,
    onNavigateToStage: () -> Unit,
    onOpenVision: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Column(modifier = modifier.fillMaxSize()) {
        GlassSegmentedRow(
            options = HubSubSection.entries.map { it.name to it.label },
            selectedKey = subSection.name,
            onSelect = { onSelectSubSection(HubSubSection.valueOf(it)) },
            iconFor = { key ->
                when (HubSubSection.valueOf(key)) {
                    HubSubSection.CASCADE -> Icons.Rounded.Tune
                    HubSubSection.BUDGET -> Icons.Rounded.Memory
                    HubSubSection.SWARM -> Icons.Rounded.Groups
                    HubSubSection.DIAGNOSTICS -> Icons.Rounded.BarChart
                    HubSubSection.ONBOARD -> Icons.Rounded.RocketLaunch
                }
            },
            modifier = Modifier.padding(horizontal = 12.dp),
        )

        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxWidth(),
        ) {
            when (subSection) {
                HubSubSection.CASCADE -> SettingsCascadeScreen(
                    onOpenVision = onOpenVision,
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
