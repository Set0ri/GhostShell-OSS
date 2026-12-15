package com.ghostnshell.ui

import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import com.ghostnshell.mobile.PhoneControl
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.rounded.AutoAwesome
import com.ghostnshell.motion.AnimatedShellIcon
import android.content.Intent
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
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ScreenShare
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.AttachFile
import androidx.compose.material.icons.rounded.Bolt
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CenterFocusStrong
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.Layers
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Notifications
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Snooze
import androidx.compose.material.icons.rounded.StopCircle
import androidx.compose.material.icons.rounded.TouchApp
import androidx.compose.material.icons.rounded.Videocam
import androidx.compose.material.icons.rounded.Wallpaper
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.ghostnshell.mobile.ShellLanding
import com.ghostnshell.overlay.SpriteAssetRenderer
import androidx.compose.ui.graphics.asImageBitmap
import com.ghostnshell.NativeEngine
import com.ghostnshell.engine.ShellCatalogData
import com.ghostnshell.engine.arr
import com.ghostnshell.engine.bool
import com.ghostnshell.engine.numInt
import com.ghostnshell.engine.str
import com.ghostnshell.overlay.GhostOverlayService
import com.ghostnshell.overlay.PermissionRequestActivity
import com.ghostnshell.overlay.ShellOverlayView
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import kotlinx.coroutines.launch

@Composable
@OptIn(ExperimentalLayoutApi::class)
fun StageObserverScreen(
    selectedCompanionId: Int?,
    onCompanionSelected: (Int?) -> Unit,
    active: Boolean,
    busy: Boolean,
    onToggle: () -> Unit,
    engineHandle: Long,
    activeThemeName: String,
    onThemeChanged: (String) -> Unit,
    onMicTrigger: ((String) -> Unit) -> Unit,
    onAttachTrigger: () -> Unit,
    onScreenshotTrigger: () -> Unit,
    onVisionCaptureTrigger: (suspend () -> String?)? = null,
    onClipTrigger: () -> Unit,
    onLiveShareTrigger: () -> Unit,
    onOpenVision: () -> Unit = {},
    openCollection: Boolean,
    homeTap: Int,
) {
    val context = LocalContext.current
    val theme = LocalGhostTheme.current
    val scope = rememberCoroutineScope()
    var chatMessage by remember { mutableStateOf("") }
    var isSendingTalk by remember { mutableStateOf(false) }
    var lastReply by remember { mutableStateOf("Tap a shell for tools or drag to move it.") }
    var activeStagePreset by remember { mutableStateOf("astral_cosmos") }
    var activeShellId by remember { mutableStateOf("ghostshell") }
    var focusId by remember(engineHandle) { mutableStateOf(selectedCompanionId) }
    var count by remember(engineHandle) { mutableStateOf(0) }
    var activeGreeting by remember { mutableStateOf("Systems online. Ready to assist.") }

    fun refreshStageMeta() {
        val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        activeStagePreset = ws.str("hd2d_stage_preset", "astral_cosmos")
        ws.str("theme").takeIf { it.isNotBlank() }?.let { rawTheme ->
            val resolvedName = GhostThemeSpec.byName(rawTheme).name
            if (!resolvedName.equals(activeThemeName, ignoreCase = true)) {
                onThemeChanged(resolvedName)
            }
        }
        @Suppress("UNCHECKED_CAST")
        val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
        val primary = comps.firstOrNull { it.numInt("companion_id") == focusId } ?: comps.firstOrNull()
        count = comps.size
        focusId = primary?.numInt("companion_id")
        onCompanionSelected(focusId)
        val sid = primary?.str("shell_id", "ghostshell") ?: "ghostshell"
        activeShellId = sid
        val speechOrQuote = primary?.str("speech")?.takeIf { it.isNotBlank() } ?: "Ready beside you!"
        activeGreeting = ShellCatalogData.getReadyGreeting(sid, speechOrQuote)
    }

    val lifecycle = androidx.lifecycle.compose.LocalLifecycleOwner.current.lifecycle
    androidx.compose.runtime.DisposableEffect(lifecycle, engineHandle) {
        val observer = androidx.lifecycle.LifecycleEventObserver { _, event ->
            if (event == androidx.lifecycle.Lifecycle.Event.ON_RESUME) refreshStageMeta()
        }
        lifecycle.addObserver(observer)
        onDispose { lifecycle.removeObserver(observer) }
    }

    LaunchedEffect(engineHandle, active) {
        refreshStageMeta()
    }

    val bespokeActions = remember(activeShellId) { ShellCatalogData.getBespokeActionsForShell(activeShellId) }

    // Available Shell Carousel Navigation
    val allShellsList = remember(context) { ShellCatalogData.createAvailableShells(context) }
    fun nearbyShell(direction: Int): com.ghostnshell.engine.ShellRecord? {
        if (allShellsList.size < 2) return null
        val currentIdx = allShellsList.indexOfFirst {
            ShellCatalogData.normalizeShellId(it.id) == ShellCatalogData.normalizeShellId(activeShellId)
        }.coerceAtLeast(0)
        val nextIdx = (currentIdx + direction + allShellsList.size) % allShellsList.size
        return allShellsList[nextIdx]
    }

    fun rotateShellSelection(direction: Int) {
        val targetShell = nearbyShell(direction) ?: return
        val ws = NativeEngine.executeRpcMap(engineHandle, "engine.get_world_state")
        @Suppress("UNCHECKED_CAST")
        val comps = (ws.arr("companions") as? List<Map<String, Any?>>).orEmpty()
        // A new companion is appended to the engine list. Keep the carousel on that slot,
        // even with a second shell running. Never evict a partner to preview an existing shell.
        val current = comps.firstOrNull { it.numInt("companion_id") == focusId }
        val existing = comps.firstOrNull {
            ShellCatalogData.normalizeShellId(it.str("shell_id")) == ShellCatalogData.normalizeShellId(targetShell.id)
        }
        if (existing != null) {
            focusId = existing.numInt("companion_id")
        } else {
            val result = NativeEngine.executeRpcMap(engineHandle, "engine.spawn_companion",
                mapOf("shell_id" to targetShell.id))
            val newId = result.numInt("companion_id", -1)
            if (newId < 0) return
            if (current != null) NativeEngine.executeRpcMap(engineHandle, "engine.despawn_companion",
                mapOf("companion_id" to current.numInt("companion_id")))
            focusId = newId
        }
        lastReply = "Switched to ${targetShell.name}"
        refreshStageMeta()
    }

    var controls by remember { mutableStateOf(false) }
    var seenHomeTap by remember { mutableStateOf(homeTap) }
    LaunchedEffect(homeTap) {
        if (seenHomeTap != homeTap) {
            controls = false
            seenHomeTap = homeTap
        }
    }
    if (!controls) {
        val renderer = remember(context) { SpriteAssetRenderer(context.applicationContext) }
        val record = allShellsList.firstOrNull { ShellCatalogData.normalizeShellId(it.id) == ShellCatalogData.normalizeShellId(activeShellId) }
        val display = MobileUiFormatters.formatShellDisplay(activeShellId, record?.name.orEmpty(), "Companion", 0L)
        WardrobeStoreScreen(
            engineHandle = engineHandle, focusedId = focusId, stageCount = count, homeTap = homeTap,
            openCollection = openCollection, deployed = active, busy = busy, toggleDeployment = onToggle,
            onStageChange = { id ->
                if (id != null) focusId = id
                refreshStageMeta()
            },
        ) { scrollPx, manage, store ->
            ShellLanding(
                activeShellId, display.cleanTitle, display.personaSubtitle, active,
                theme.bgDeep, theme.textPrimary, theme.accentPrimary, theme.chrome,
                onToggle = {
                    if (!active && count == 0) {
                        NativeEngine.executeRpcMap(engineHandle, "engine.spawn_companion", mapOf("shell_id" to activeShellId))
                        refreshStageMeta()
                    }
                    onToggle()
                },
                onBrowse = ::rotateShellSelection, onControls = { controls = true }, busy = busy,
                sharing = com.ghostnshell.sensory.ScreenShare.owner != null,
                onVision = onOpenVision,
                onManage = manage, onStore = store, shellCount = count,
                scrollPx = scrollPx, previousId = nearbyShell(-1)?.id, nextId = nearbyShell(1)?.id,
            ) { id, modifier ->
                val image = remember(id) { renderer.loadPreviewBitmap(id)?.asImageBitmap() }
                if (image != null) androidx.compose.foundation.Image(image, null, modifier)
                else AnimatedShellIcon(Icons.Rounded.AutoAwesome, null, modifier, theme.accentSecondary, enabled = false)
            }
        }
        return
    }
    androidx.activity.compose.BackHandler { controls = false }

    // Pedestal Bobbing & Tickle Jump State
    val floatingTransition = rememberInfiniteTransition(label = "FloatPedestal")
    val floatOffset by floatingTransition.animateFloat(
        initialValue = -5f,
        targetValue = 5f,
        animationSpec = infiniteRepeatable(
            animation = tween(2400, easing = FastOutSlowInEasing),
            repeatMode = RepeatMode.Reverse,
        ),
        label = "float",
    )
    var isPedestalJumping by remember { mutableStateOf(false) }
    var pedestalRotation by remember { mutableStateOf(0f) }
    val jumpOffset by animateFloatAsState(
        targetValue = if (isPedestalJumping) -45f else 0f,
        animationSpec = if (isPedestalJumping) {
            tween(180, easing = FastOutSlowInEasing)
        } else {
            spring(dampingRatio = 0.45f, stiffness = Spring.StiffnessMediumLow)
        },
        finishedListener = { if (isPedestalJumping) isPedestalJumping = false },
        label = "JumpOffset",
    )
    val spinRotation by animateFloatAsState(
        targetValue = pedestalRotation,
        animationSpec = spring(dampingRatio = 0.55f, stiffness = Spring.StiffnessLow),
        label = "SpinRotation",
    )
    val pedestalShadowScale by animateFloatAsState(
        targetValue = if (isPedestalJumping) 0.65f else (1f - (floatOffset / 60f).coerceIn(-0.06f, 0.06f)),
        animationSpec = spring(dampingRatio = 0.55f, stiffness = Spring.StiffnessMediumLow),
        label = "PedestalShadowScale",
    )
    val pedestalShadowAlpha by animateFloatAsState(
        targetValue = if (isPedestalJumping) 0.16f else 0.38f,
        animationSpec = tween(200),
        label = "PedestalShadowAlpha",
    )

    // 8 Canonical Preview States Dropdown
    val eightPreviewStates = remember {
        listOf(
            "Stand" to "resting",
            "Walk" to "walking",
            "Run" to "running",
            "Jump" to "jumping",
            "Sit" to "sitting",
            "Sleep" to "sleeping",
            "ClimbWall" to "climbing",
            "Cheer" to "cheering",
        )
    }
    var previewActionKey by remember { mutableStateOf("Stand") }
    var actionMenuExpanded by remember { mutableStateOf(false) }
    var showIntroDemo by remember { mutableStateOf(false) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        // 1. Live Companion Stage + 13-Preset HD2D Atmosphere + Set as Wallpaper + Pedestal Tickle
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically) {
                    GlassPillButton(text = "Back to stage", onClick = { controls = false })
                    GlassPillButton(
                        text = if (showIntroDemo) "Hide" else "Intro",
                        icon = Icons.Rounded.PlayArrow,
                        selected = showIntroDemo,
                        onClick = { showIntroDemo = !showIntroDemo },
                    )
                }

                if (showIntroDemo) {
                    GhostShellIntroAnimatedSvg(
                        modifier = Modifier.fillMaxWidth(),
                    )
                }

                // Ready-to-Deploy Character Greeting Pill + Pedestal Tap-to-Tickle
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .clip(RoundedCornerShape(14.dp))
                        .background(theme.cardElevated)
                        .clickable(role = Role.Button) {
                            isPedestalJumping = true
                            pedestalRotation += 360f
                            val r = NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "tickle"))
                            lastReply = r.str("speech", "Hehe! That tickles!")
                            refreshStageMeta()
                        }
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                        Text(
                            text = MobileUiFormatters.formatShellDisplay(activeShellId, "", "", 0L).cleanTitle,
                            color = theme.accentSecondary,
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                        )
                        Text(
                            text = activeGreeting,
                            color = GhostGlassPalette.TextPrimary,
                            fontSize = 12.sp,
                            maxLines = 2,
                        )
                    }
                    GlassPillButton(
                        text = "Tickle",
                        icon = Icons.Rounded.TouchApp,
                        onClick = {
                            isPedestalJumping = true
                            pedestalRotation += 360f
                            val r = NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "tickle"))
                            lastReply = r.str("speech", "Hehe! That tickles!")
                            refreshStageMeta()
                        },
                    )
                }

                // 8-State Preview Dropdown Chip (`> state: resting ▼`)
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.Center,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Box {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap),
                            modifier = Modifier.heightIn(min = PhoneControl.touch)
                                .clip(PhoneControl.button)
                                .background(theme.chrome.pill)
                                .clickable { actionMenuExpanded = true }
                                .padding(horizontal = PhoneControl.compactInset, vertical = 8.dp),
                        ) {
                            Text("Action", color = theme.chrome.secondary, fontSize = 13.sp)
                            val currentLabel = eightPreviewStates.firstOrNull { it.first == previewActionKey }?.second ?: "resting"
                            Text(currentLabel, color = theme.chrome.ink, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
                            AnimatedShellIcon(
                                imageVector = Icons.Rounded.KeyboardArrowDown,
                                contentDescription = "Select Action",
                                tint = GhostGlassPalette.TextSecondary,
                                modifier = Modifier.size(14.dp),
                            )
                        }

                        DropdownMenu(
                            expanded = actionMenuExpanded,
                            onDismissRequest = { actionMenuExpanded = false },
                            modifier = Modifier.background(theme.chrome.elevated),
                        ) {
                            eightPreviewStates.forEach { (actionId, label) ->
                                val isSelected = previewActionKey == actionId
                                DropdownMenuItem(
                                    modifier = Modifier.padding(horizontal = 6.dp).clip(PhoneControl.button)
                                        .background(if (isSelected) theme.chrome.selection else Color.Transparent),
                                    text = {
                                        Text(
                                            text = label,
                                            color = if (isSelected) theme.chrome.selectedText else theme.chrome.ink,
                                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Normal,
                                            fontSize = 12.sp,
                                        )
                                    },
                                    onClick = {
                                        previewActionKey = actionId
                                        actionMenuExpanded = false
                                        NativeEngine.executeRpcMap(
                                            engineHandle,
                                            "ui.companion_control",
                                            mapOf("command" to "set_action", "action" to actionId),
                                        )
                                        lastReply = "State -> $label"
                                    },
                                )
                            }
                        }
                    }
                }

                // Live Companion Stage Box — Pure Solid Theme-Adaptive Recessed Well + Inner Shadow
                RecessedStageWellBox(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(270.dp),
                    cornerRadius = 18.dp,
                ) {
                    // Grounded Material Pedestal Shadow Disc
                    Box(
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .padding(bottom = 20.dp)
                            .graphicsLayer {
                                scaleX = pedestalShadowScale
                                scaleY = pedestalShadowScale
                                alpha = pedestalShadowAlpha
                            }
                            .width(142.dp)
                            .height(16.dp)
                            .clip(RoundedCornerShape(50))
                            .background(
                                Brush.radialGradient(
                                    colors = listOf(
                                        if (theme.isLight) Color(0xFF0F172A).copy(alpha = 0.24f) else Color.Black.copy(alpha = 0.62f),
                                        Color.Transparent,
                                    ),
                                ),
                            ),
                    )

                    // Floating Bobbing Companion Simulation View
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .graphicsLayer {
                                translationY = floatOffset + jumpOffset
                                rotationZ = spinRotation
                            },
                    ) {
                        AndroidView(
                            modifier = Modifier.fillMaxSize(),
                            factory = { ctx ->
                                ShellOverlayView(ctx, engineHandle, isObserverMode = true)
                            },
                            update = { view -> view.syncFromEngine() },
                        )
                    }

                    // Carousel Navigation Left Chevron (<)
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterStart)
                            .padding(start = 12.dp)
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(theme.cardElevated.copy(alpha = 0.88f))
                            .clickable { rotateShellSelection(-1) },
                        contentAlignment = Alignment.Center,
                    ) {
                        AnimatedShellIcon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                            contentDescription = "Previous Shell",
                            tint = theme.chrome.secondary,
                            modifier = Modifier.size(20.dp),
                        )
                    }

                    // Carousel Navigation Right Chevron (>)
                    Box(
                        modifier = Modifier
                            .align(Alignment.CenterEnd)
                            .padding(end = 12.dp)
                            .size(40.dp)
                            .clip(CircleShape)
                            .background(theme.cardElevated.copy(alpha = 0.88f))
                            .clickable { rotateShellSelection(1) },
                        contentAlignment = Alignment.Center,
                    ) {
                        AnimatedShellIcon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = "Next Shell",
                            tint = theme.chrome.secondary,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }

                // 13 HD2D Atmosphere Presets + Set as Wallpaper
                Row(
                    modifier = Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    GlassPillButton(
                        text = "Set wallpaper",
                        icon = Icons.Rounded.Wallpaper,
                        primary = true,
                        onClick = {
                            val ok = HD2DStageCatalog.applyStageWallpaper(context, activeStagePreset)
                            lastReply = if (ok) {
                                "Applied '${HD2DStageCatalog.byId(activeStagePreset).label}' HD2D atmosphere to device wallpaper!"
                            } else {
                                "Rendered '${HD2DStageCatalog.byId(activeStagePreset).label}' atmosphere preview."
                            }
                        },
                    )
                    for (preset in HD2DStageCatalog.PRESETS) {
                        GlassPillButton(
                            text = preset.label,
                            selected = activeStagePreset.equals(preset.id, ignoreCase = true),
                            onClick = {
                                activeStagePreset = preset.id
                                NativeEngine.executeRpcMap(
                                    engineHandle,
                                    "settings.update_cascade",
                                    mapOf("hd2d_stage_preset" to preset.id),
                                )
                            },
                        )
                    }
                }
            }
        }

        // 2. Dock Quick Actions + Per-Shell Bespoke Actions + 35-Action Bench
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(text = "Quick actions", color = GhostGlassPalette.TextPrimary, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                FlowRow(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap),
                    verticalArrangement = Arrangement.spacedBy(PhoneControl.gap)) {
                    GlassPillButton(
                        text = "Center",
                        icon = Icons.Rounded.CenterFocusStrong,
                        onClick = {
                            NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "center"))
                            lastReply = "Companion centered on stage."
                        },
                    )
                    GlassPillButton(
                        text = "Pin",
                        icon = Icons.Rounded.PushPin,
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "pin"))
                            lastReply = if (r.bool("is_pinned")) "Companion pinned to surface." else "Companion unpinned."
                        },
                    )
                    GlassPillButton(
                        text = "Snooze",
                        icon = Icons.Rounded.Snooze,
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "snooze"))
                            lastReply = if (r.bool("is_snoozed")) "Sleeping peacefully (tap Snooze again to wake)." else "Companion woke up!"
                        },
                    )
                    GlassPillButton(
                        text = "Change theme",
                        icon = Icons.Rounded.Palette,
                        onClick = {
                            val list = GhostThemeSpec.ALL_THEMES
                            val curSpec = GhostThemeSpec.byName(activeThemeName)
                            val idx = list.indexOf(curSpec).coerceAtLeast(0)
                            val next = list[(idx + 1) % list.size].name
                            NativeEngine.executeRpcMap(engineHandle, "theme.set", mapOf("theme" to next))
                            GhostThemeBus.notifyThemeChanged(next)
                            onThemeChanged(next)
                        },
                    )
                    GlassPillButton(
                        text = "Zen Mode",
                        onClick = {
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("tier" to "system", "speech_cadence" to "Zen", "physical_behavior" to "Zen"))
                            NativeEngine.executeRpcMap(engineHandle, "settings.update_cascade", mapOf("tier" to "main_shell", "speech_cadence" to "Zen", "physical_behavior" to "Zen"))
                            lastReply = "Zen profile activated across System & Active Shell."
                        },
                    )
                    GlassPillButton(
                        text = "Playful Toss",
                        onClick = {
                            val r = NativeEngine.executeRpcMap(engineHandle, "swarm.trigger_playful_toss")
                            lastReply = if (r.bool("tossed")) "Playful Toss arc triggered!" else "Spawn a 2nd shell in Wardrobe to trigger Playful Toss!"
                        },
                    )
                    GlassPillButton(
                        text = "Test alert",
                        icon = Icons.Rounded.Notifications,
                        onClick = {
                            NativeEngine.executeRpcMap(engineHandle, "ui.push_message", mapOf("message" to "Hey! Check out this smooth 60fps mobile glass stage!"))
                            lastReply = "Unread notification bubble queued."
                        },
                    )
                }

                // Per-Shell Bespoke Actions Row (e.g., Gear 5 Awakening, Gomu Gomu Sling, A.T. Field, Domain Expansion)
                if (bespokeActions.isNotEmpty()) {
                    Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap)) {
                        for (bAct in bespokeActions) {
                            GlassPillButton(
                                text = bAct.label,
                                icon = Icons.Rounded.Bolt,
                                selected = bAct.id == "gear_5_transform",
                                onClick = {
                                    val r = NativeEngine.executeRpcMap(
                                        engineHandle,
                                        "ui.companion_control",
                                        mapOf("command" to "set_action", "action" to bAct.id),
                                    )
                                    refreshStageMeta()
                                    lastReply = "Bespoke Action -> ${bAct.label} (${r.str("shell_id", activeShellId)})"
                                },
                            )
                        }
                    }
                }

                // 35-Action Bench Scroller
                Row(modifier = Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap)) {
                    for (act in ShellCatalogData.SHIMEJI_35_ACTIONS) {
                        GlassPillButton(
                            text = act.label,
                            icon = Icons.Rounded.PlayArrow,
                            onClick = {
                                NativeEngine.executeRpcMap(engineHandle, "ui.companion_control", mapOf("command" to "set_action", "action" to act.id))
                                lastReply = "Action -> ${act.label}"
                            },
                        )
                    }
                }
            }
        }

        // 3. Multimodal Sensory Bar + Talk Bar
        LiquidGlassCard(modifier = Modifier.fillMaxWidth()) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                Text(text = "Voice and screen", color = GhostGlassPalette.TextPrimary, fontSize = 14.5.sp, fontWeight = FontWeight.SemiBold)
                FlowRow(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(PhoneControl.gap),
                    verticalArrangement = Arrangement.spacedBy(PhoneControl.gap)) {
                    GlassPillButton(text = "Voice", icon = Icons.Rounded.Mic, onClick = {
                        onMicTrigger { spoken -> lastReply = "Heard: $spoken" }
                    })
                    GlassPillButton(text = "Attach", icon = Icons.Rounded.AttachFile, onClick = {
                        lastReply = "Select a photo or file to attach..."
                        onAttachTrigger()
                    })
                    GlassPillButton(text = "Screenshot", icon = Icons.Rounded.CameraAlt, onClick = {
                        onScreenshotTrigger()
                    })
                    GlassPillButton(text = "Clip", icon = Icons.Rounded.Videocam, onClick = {
                        onClipTrigger()
                    })
                    GlassPillButton(text = "Live share", icon = Icons.AutoMirrored.Rounded.ScreenShare, onClick = {
                        onLiveShareTrigger()
                    })
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                    GlassTextField(
                        value = chatMessage,
                        onValueChange = { chatMessage = it },
                        labelText = "Talk to companion (@mention or /vision)...",
                        modifier = Modifier.weight(1f),
                    )
                    GlassPillButton(
                        text = if (isSendingTalk) "..." else "Send",
                        icon = Icons.AutoMirrored.Rounded.Send,
                        primary = true,
                        enabled = !isSendingTalk,
                        onClick = {
                            val trimmed = chatMessage.trim()
                            if (trimmed.isNotBlank() && !isSendingTalk) {
                                chatMessage = ""
                                isSendingTalk = true
                                scope.launch {
                                    try {
                                        var r = NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", com.ghostnshell.sensory.chatParams(trimmed))
                                        if (r.bool("trigger_vision_capture")) onVisionCaptureTrigger?.invoke()?.let { frame ->
                                            r = NativeEngine.executeRpcAsync(engineHandle, "talk_bar.send", com.ghostnshell.sensory.chatParams(trimmed, frame))
                                        }
                                        lastReply = "${r.str("character_name")}: ${r.str("reply")} [${r.str("route_used")}]"
                                        refreshStageMeta()
                                    } finally {
                                        isSendingTalk = false
                                    }
                                }
                            }
                        },
                    )
                }
                Text(text = lastReply, color = theme.accentSecondary, fontSize = 12.sp)
            }
        }
        Spacer(modifier = Modifier.height(12.dp))
    }
}
