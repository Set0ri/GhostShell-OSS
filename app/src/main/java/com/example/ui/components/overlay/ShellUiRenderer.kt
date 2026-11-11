package com.example.ui.components.overlay

import android.graphics.Bitmap
import android.view.MotionEvent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.Spring
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandHorizontally
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkHorizontally
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.foundation.layout.wrapContentSize
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.ExperimentalComposeUiApi
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.pointerInteropFilter
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.zIndex
import com.example.data.CompanionProfile
import com.example.tinyavatar.CognitiveChatFrequency
import com.example.tinyavatar.PerformanceMode
import com.example.tinyavatar.TinyAvatar
import com.example.tinyavatar.debugBounds
import com.example.ui.components.AvatarState
import com.example.ui.components.icons.CompanionVectorIcon
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

/**
 * Immutable State Snapshot encapsulating the full rendering context for the Shell UI Rig.
 */
data class ShellRenderState(
    val theme: CompanionTheme,
    val profile: CompanionProfile,
    val characterName: String,
    val avatarState: AvatarState,
    val walkFrame: Int,
    val walkingDirection: Int, // 1 for right, -1 for left
    val isDragging: Boolean,
    val sizeScale: Float = CompanionTheme.DEFAULT_SIZE_SCALE,
    val showMenu: Boolean,
    val showTray: Boolean,
    val activeSubmenu: String,
    val showBubble: Boolean,
    val bubbleSpeechText: String,
    val isBubbleCollapsed: Boolean,
    val isSnoozed: Boolean,
    val showSnoozePill: Boolean,
    val isVisionActive: Boolean,
    val visionMode: String = "ONESHOT",
    val visionHz: Int = 1,
    val isChillMode: Boolean,
    val isTelemetryEnabled: Boolean,
    val muteLevel: String,
    val loadingBrainSpeech: Boolean,
    val attachedImageBitmap: Bitmap?,
    val windowState: TinyAvatar.WindowComposeState,
    val mascotSizeDp: Dp = OverlayGeometry.MascotSize,
    val currentX: Int,
    val currentY: Int,
    val lastAppliedX: Int,
    val lastAppliedY: Int,
    val chatInputText: String,
    val mascotScaleX: Float = 1.0f,
    val mascotScaleY: Float = 1.0f,
    val mascotRotationDegrees: Float = 0f,
    val mascotGaitBobY: Float = 0f,
    val isUiReady: Boolean = true,
    val performanceMode: PerformanceMode = PerformanceMode.BALANCED,
    val targetFps: Int = 60,
    val hardwareBoost: Boolean = true,
    val isVoiceListening: Boolean = false,
    val isDocked: Boolean = false,
    /** Mascot height above its floor rest position (px); drives contact-shadow falloff. */
    val heightAboveFloorPx: Int = 0,
    val isLightingEnabled: Boolean = true,
    val customActionName: String? = null,
    val duoPartnerShellId: String? = null,
    val isBubbleExpanded: Boolean = false,
    val bubblePromptContext: String? = null,
    val replyContextText: String? = null,
    // --- Shell UI Rig v2 Canonical Fields ---
    val unreadCount: Int = 0,
    val showL1aBadge: Boolean = false,
    val isMascotHovered: Boolean = false,
    val hoverModalEnabled: Boolean = true,
    val doNotDisturb: Boolean = false,
    val snoozeZzzAlpha: Float = 1f,
    val trayMode: String = "",
    val bubbleTailOffsetDp: Float = 0f,
    val isBubbleTailOnTop: Boolean = false,
    val isLiveShareActive: Boolean = false,
    val isRecordingClip: Boolean = false,
    val activeTreatKind: String = "meat",
    val droppedCollectibleKind: String? = null,
    val droppedCollectibleSeq: Int = 0
)

/**
 * Callbacks interface handling interactive touch, pointer hover & action events from the Shell UI Rig.
 */
interface ShellRenderCallbacks {
    fun onTouchMascot(event: MotionEvent): Boolean
    fun onTapSnoozeWakeUp()
    fun onHeadNotificationClick()
    fun onChatIconClick()
    fun onVisionIconClick()
    fun onSettingsIconClick()
    fun onResetPosition()
    fun onSnoozeToggle()
    fun onThemeToggle()
    fun onPowerOff()
    fun onProfileClick()
    fun onTelemetryToggle()
    fun onSurpriseMeClick()
    fun onMuteToggle()
    fun onPinClick()
    fun onCloseBubble()
    fun onToggleBubbleExpand() {}
    fun onReplyBubbleClick() {}
    fun onClearReplyContext() {}
    fun onBubbleSizeChanged(widthPx: Int, heightPx: Int) {}
    fun onBubbleHoverChanged(hovered: Boolean) {}
    fun onChatInputChange(text: String)
    fun onAttachClick()
    fun onRemoveAttachmentClick()
    fun onSayClick()
    fun onMicClick()
    fun onTakeScreenshotClick()
    fun onStartShareScreenClick()
    fun onStartShareAppClick()
    fun onStopVisionClick()
    fun onSelectVisionMode(mode: String)
    fun onVisionHzChange(hz: Int)
    fun onPerformanceIconClick()
    fun onPerformanceModeChange(mode: PerformanceMode)
    fun onFpsSliderChange(fps: Int)
    fun onHardwareBoostToggle(enabled: Boolean)
    fun onChatCadenceChange(freq: CognitiveChatFrequency)
    fun onLightingToggle() {}
    fun onSignatureClick() {}
    fun onSizeCycleClick() {}
    fun onDropTreatClick() {}
    fun onLiveShareToggleClick() {}
    fun onClip8sClick() {}
    fun onVisualScanClick() {}
    fun onDismissMenu()
}

private fun resolveHoverSubtitle(state: ShellRenderState): Pair<String?, Color> = when {
    state.isVoiceListening -> "Listening" to Color(0xFFEF4444)
    state.isVisionActive || state.isLiveShareActive -> "Sharing" to CompanionTheme.EmeraldBadgeColor
    state.droppedCollectibleKind != null -> "Foraging" to Color(0xFFF59E0B)
    state.isDocked -> "Pinned" to Color(0xFFF59E0B)
    else -> null to CompanionTheme.EmeraldBadgeColor
}

/**
 * ShellUiRenderer
 * Complete unified Shell UI Rig renderer (full-screen fallback mode).
 */
@OptIn(ExperimentalComposeUiApi::class)
@Composable
fun ShellUiRenderer(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks
) {
    val theme = state.theme
    val windowState = state.windowState
    val density = LocalDensity.current

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val rootMaxWidth = maxWidth
        val mascotSizeDp = state.mascotSizeDp
        val headCrownOffsetDp = OverlayGeometry.headCrownOffsetDp(mascotSizeDp, state.profile.selectedShellId)
        val padSideDp = OverlayGeometry.MascotSideHeadroom
        val padTopDp = OverlayGeometry.mascotCrownHeadroomDp(mascotSizeDp)

        val isFullScreenWindow = (windowState.widthPx >= with(density) { maxWidth.toPx().toInt() } &&
            windowState.heightPx >= with(density) { maxHeight.toPx().toInt() } &&
            windowState.windowX == 0 && windowState.windowY == 0)

        val mascotLeftDp = if (isFullScreenWindow) {
            with(density) { (windowState.mascotAbsoluteX - windowState.windowX).toDp() }
        } else if (!windowState.isTrayOnRight) {
            (maxWidth - mascotSizeDp - padSideDp).coerceAtLeast(0.dp)
        } else {
            padSideDp
        }

        val mascotTopDp = if (isFullScreenWindow) {
            with(density) { (windowState.mascotAbsoluteY - windowState.windowY).toDp() }
        } else if (windowState.isOnBottomHalf) {
            (maxHeight - mascotSizeDp - 8.dp).coerceAtLeast(0.dp)
        } else {
            padTopDp
        }

        Box(
            modifier = Modifier
                .fillMaxSize()
                .debugBounds(state.isTelemetryEnabled, "Root UI Box", Color.Red)
                .graphicsLayer {
                    alpha = if (state.isUiReady) 1.0f else 0f
                }
        ) {
            val isMenuOpen = state.showMenu || state.showTray || state.activeSubmenu.isNotEmpty()
            if (isMenuOpen) {
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .pointerInput(Unit) {
                            detectTapGestures(
                                onTap = { callbacks.onDismissMenu() }
                            )
                        }
                )
            }

            if (state.isSnoozed) {
                MascotSnoozePill(
                    visible = state.showSnoozePill && state.snoozeZzzAlpha > 0.01f,
                    onTapWakeUp = { callbacks.onTapSnoozeWakeUp() },
                    theme = theme,
                    mascotLeftDp = mascotLeftDp,
                    mascotTopDp = mascotTopDp,
                    mascotSizeDp = mascotSizeDp,
                    headCrownOffsetDp = headCrownOffsetDp,
                    fadeAlpha = state.snoozeZzzAlpha,
                    isTelemetryEnabled = state.isTelemetryEnabled
                )
                MascotAvatarBox(
                    state = state,
                    callbacks = callbacks,
                    mascotLeftDp = mascotLeftDp,
                    mascotTopDp = mascotTopDp,
                    mascotSizeDp = mascotSizeDp,
                    isSnoozed = true
                )
            } else {
                MascotAvatarBox(
                    state = state,
                    callbacks = callbacks,
                    mascotLeftDp = mascotLeftDp,
                    mascotTopDp = mascotTopDp,
                    mascotSizeDp = mascotSizeDp,
                    isSnoozed = false
                )

                CollectibleTreatOverlay(
                    collectibleKind = state.droppedCollectibleKind,
                    collectibleSeq = state.droppedCollectibleSeq,
                    mascotLeftDp = mascotLeftDp,
                    mascotTopDp = mascotTopDp,
                    mascotSizeDp = mascotSizeDp,
                    walkingDirection = state.walkingDirection,
                    modifier = Modifier.zIndex(5f)
                )

                val isMuted = state.muteLevel.equals("MUTE", ignoreCase = true) ||
                    state.muteLevel.equals("MUTE_ALL", ignoreCase = true) ||
                    state.muteLevel.equals("MUTED", ignoreCase = true)
                val suppressNotifications = isMuted || state.doNotDisturb

                val showHoverPill = state.hoverModalEnabled &&
                    state.isMascotHovered &&
                    !state.isDragging &&
                    !state.showMenu &&
                    !state.showBubble &&
                    state.activeSubmenu.isEmpty()

                if (showHoverPill) {
                    val (subtitle, dotColor) = resolveHoverSubtitle(state)
                    MascotHoverPill(
                        visible = true,
                        characterName = state.characterName,
                        unreadCount = if (suppressNotifications) 0 else state.unreadCount,
                        statusSubtitle = subtitle,
                        statusDotColor = dotColor,
                        theme = theme,
                        mascotLeftDp = mascotLeftDp,
                        mascotTopDp = mascotTopDp,
                        mascotSizeDp = mascotSizeDp,
                        headCrownOffsetDp = headCrownOffsetDp,
                        maxWindowWidthDp = rootMaxWidth,
                        onOpenUnreadMessage = { callbacks.onHeadNotificationClick() },
                        isTelemetryEnabled = state.isTelemetryEnabled,
                        modifier = Modifier.zIndex(6f)
                    )
                } else if (!suppressNotifications && state.unreadCount > 0 && state.showL1aBadge && !state.showBubble && state.activeSubmenu != "TALK") {
                    MascotHeadBadge(
                        unreadCount = state.unreadCount,
                        onClick = { callbacks.onHeadNotificationClick() },
                        theme = theme,
                        mascotLeftDp = mascotLeftDp,
                        mascotTopDp = mascotTopDp,
                        mascotSizeDp = mascotSizeDp,
                        headCrownOffsetDp = headCrownOffsetDp,
                        maxWindowWidthDp = rootMaxWidth,
                        isTelemetryEnabled = state.isTelemetryEnabled,
                        modifier = Modifier.zIndex(4f)
                    )
                }

                // Lateral Two-Tone 3-Button-High Tray (Supports Variant B coexistence with standalone L2!)
                if (state.showMenu && state.activeSubmenu != "TALK" && state.activeSubmenu != "PERF") {
                    MascotActionDockWing(
                        state = state,
                        callbacks = callbacks,
                        mascotLeftDp = mascotLeftDp,
                        mascotTopDp = mascotTopDp,
                        mascotSizeDp = mascotSizeDp,
                        isTrayOnRight = windowState.isTrayOnRight,
                        isOnBottomHalf = windowState.isOnBottomHalf,
                        modifier = Modifier.zIndex(9f)
                    )
                }

                MascotDialogWing(
                    state = state,
                    callbacks = callbacks,
                    mascotLeftDp = mascotLeftDp,
                    mascotTopDp = mascotTopDp,
                    mascotSizeDp = mascotSizeDp,
                    isOnBottomHalf = windowState.isOnBottomHalf,
                    isTrayOnRight = windowState.isTrayOnRight,
                    modifier = Modifier.zIndex(12f)
                )
            }
        }
    }
}

/**
 * MascotOverlayBox
 * Renders the isolated mascot avatar + unclipped `+36.dp` crown headroom for L1a `28x27.dp` bubble,
 * L1b 3-glyph `Zzz` wave, L3 Hover / Combined Pill, and Collectible Treat drops.
 */
@Composable
fun MascotOverlayBox(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    modifier: Modifier = Modifier
) {
    val theme = state.theme
    val sidePadDp = OverlayGeometry.MascotSideHeadroom
    val bottomPadDp = 8.dp
    val mascotSizeDp = state.mascotSizeDp
    val topCrownPadDp = OverlayGeometry.mascotCrownHeadroomDp(mascotSizeDp)
    val headCrownOffsetDp = OverlayGeometry.headCrownOffsetDp(mascotSizeDp, state.profile.selectedShellId)
    val boxWidth = mascotSizeDp + sidePadDp * 2
    val boxHeight = mascotSizeDp + topCrownPadDp + bottomPadDp

    Box(
        modifier = modifier
            .size(width = boxWidth, height = boxHeight)
            .debugBounds(state.isTelemetryEnabled, "Mascot Dedicated Window", Color.Cyan)
    ) {
        if (state.isSnoozed) {
            MascotSnoozePill(
                visible = state.showSnoozePill && state.snoozeZzzAlpha > 0.01f,
                onTapWakeUp = { callbacks.onTapSnoozeWakeUp() },
                theme = theme,
                mascotLeftDp = sidePadDp,
                mascotTopDp = topCrownPadDp,
                mascotSizeDp = mascotSizeDp,
                headCrownOffsetDp = headCrownOffsetDp,
                fadeAlpha = state.snoozeZzzAlpha,
                isTelemetryEnabled = state.isTelemetryEnabled
            )
            MascotAvatarBox(
                state = state,
                callbacks = callbacks,
                mascotLeftDp = sidePadDp,
                mascotTopDp = topCrownPadDp,
                mascotSizeDp = mascotSizeDp,
                isSnoozed = true
            )
        } else {
            MascotAvatarBox(
                state = state,
                callbacks = callbacks,
                mascotLeftDp = sidePadDp,
                mascotTopDp = topCrownPadDp,
                mascotSizeDp = mascotSizeDp,
                isSnoozed = false
            )

            CollectibleTreatOverlay(
                collectibleKind = state.droppedCollectibleKind,
                collectibleSeq = state.droppedCollectibleSeq,
                mascotLeftDp = sidePadDp,
                mascotTopDp = topCrownPadDp,
                mascotSizeDp = mascotSizeDp,
                walkingDirection = state.walkingDirection
            )

            val isMuted = state.muteLevel.equals("MUTE", ignoreCase = true) ||
                state.muteLevel.equals("MUTE_ALL", ignoreCase = true) ||
                state.muteLevel.equals("MUTED", ignoreCase = true)
            val suppressNotifications = isMuted || state.doNotDisturb

            val showHoverPill = state.hoverModalEnabled &&
                state.isMascotHovered &&
                !state.isDragging &&
                !state.showMenu &&
                !state.showBubble &&
                state.activeSubmenu.isEmpty()

            if (showHoverPill) {
                val (subtitle, dotColor) = resolveHoverSubtitle(state)
                MascotHoverPill(
                    visible = true,
                    characterName = state.characterName,
                    unreadCount = if (suppressNotifications) 0 else state.unreadCount,
                    statusSubtitle = subtitle,
                    statusDotColor = dotColor,
                    theme = theme,
                    mascotLeftDp = sidePadDp,
                    mascotTopDp = topCrownPadDp,
                    mascotSizeDp = mascotSizeDp,
                    headCrownOffsetDp = headCrownOffsetDp,
                    maxWindowWidthDp = boxWidth,
                    onOpenUnreadMessage = { callbacks.onHeadNotificationClick() },
                    isTelemetryEnabled = state.isTelemetryEnabled
                )
            } else if (!suppressNotifications && state.unreadCount > 0 && state.showL1aBadge && !state.showBubble && state.activeSubmenu != "TALK") {
                MascotHeadBadge(
                    unreadCount = state.unreadCount,
                    onClick = { callbacks.onHeadNotificationClick() },
                    theme = theme,
                    mascotLeftDp = sidePadDp,
                    mascotTopDp = topCrownPadDp,
                    mascotSizeDp = mascotSizeDp,
                    headCrownOffsetDp = headCrownOffsetDp,
                    maxWindowWidthDp = boxWidth,
                    isTelemetryEnabled = state.isTelemetryEnabled
                )
            }
        }
    }
}

/**
 * ActionDockOverlayBox
 * Renders the Two-Tone Outward-Expanding 3-Button-High Tray inside the dedicated Dock Window.
 */
@Composable
fun ActionDockOverlayBox(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    isOnRightHalf: Boolean,
    modifier: Modifier = Modifier
) {
    Box(
        modifier = modifier
            .wrapContentSize()
            .debugBounds(state.isTelemetryEnabled, "Action Dock Separate Window", Color.Magenta),
        contentAlignment = Alignment.TopCenter
    ) {
        UnifiedActionTrayContainer(
            state = state,
            callbacks = callbacks,
            isOnRightHalf = isOnRightHalf,
            includeTooltipHeadroom = false
        )
    }
}

/**
 * DialogWingOverlayBox
 * Renders Standalone L2 Speech Bubble (`248.dp`) or Paired Stacked L2 + L5 (`288.dp`, `7.dp` apart)
 * inside the dedicated Dialog Window.
 */
@Composable
fun DialogWingOverlayBox(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    isOnBottomHalf: Boolean,
    modifier: Modifier = Modifier
) {
    val theme = state.theme
    val isPairedTalk = state.activeSubmenu == "TALK"
    val isPerfSubmenu = state.activeSubmenu == "PERF"
    val isMuted = state.muteLevel.equals("MUTE", ignoreCase = true) ||
        state.muteLevel.equals("MUTE_ALL", ignoreCase = true) ||
        state.muteLevel.equals("MUTED", ignoreCase = true)

    val hasBubbleBody = state.bubbleSpeechText.isNotBlank() || state.loadingBrainSpeech || state.attachedImageBitmap != null
    val isDirectUserSession = isPairedTalk || state.bubblePromptContext != null || state.loadingBrainSpeech
    val showSpeechBubble = !isMuted && (!state.doNotDisturb || isDirectUserSession) && state.showBubble && hasBubbleBody && !isPerfSubmenu

    if (!showSpeechBubble && !isPairedTalk && !isPerfSubmenu) return

    val activeColumnWidth = when {
        isPairedTalk -> OverlayGeometry.TalkPanelWidth
        isPerfSubmenu -> OverlayGeometry.PerformancePanelWidth
        else -> OverlayGeometry.SpeechBubbleWidth
    }

    Box(
        modifier = modifier
            .width(activeColumnWidth)
            .wrapContentHeight()
            .debugBounds(state.isTelemetryEnabled, "Dialog Wing Window", Color.Green)
    ) {
        Column(
            modifier = Modifier
                .width(activeColumnWidth)
                .wrapContentHeight(),
            verticalArrangement = Arrangement.Top,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (showSpeechBubble) {
                Box(
                    modifier = Modifier
                        .width(activeColumnWidth)
                        .debugBounds(state.isTelemetryEnabled, "Speech Container", Color.Blue),
                    contentAlignment = if (isPairedTalk) Alignment.Center else Alignment.BottomCenter
                ) {
                    OverlaySpeechBubble(
                        visible = state.showBubble,
                        text = state.bubbleSpeechText,
                        imageBitmap = if (!isPairedTalk) state.attachedImageBitmap else null,
                        author = state.characterName,
                        onClose = { callbacks.onCloseBubble() },
                        theme = theme,
                        tailOffsetDp = state.bubbleTailOffsetDp,
                        isTailOnTop = state.isBubbleTailOnTop,
                        isPairedWithTalk = isPairedTalk,
                        isThinking = state.loadingBrainSpeech && state.bubbleSpeechText.isBlank(),
                        onReply = { callbacks.onReplyBubbleClick() },
                        onHoverChanged = { callbacks.onBubbleHoverChanged(it) }
                    )
                }
            }

            if (isPairedTalk) {
                if (showSpeechBubble) {
                    Spacer(modifier = Modifier.height(OverlayGeometry.PairedChatGap))
                }
                OverlayTalkPanel(
                    modifier = Modifier.debugBounds(state.isTelemetryEnabled, "TalkPanel", Color.Blue),
                    chatInputText = state.chatInputText,
                    onChatInputChange = { callbacks.onChatInputChange(it) },
                    loadingBrainSpeech = state.loadingBrainSpeech,
                    attachedImageBitmap = state.attachedImageBitmap,
                    onAttachClicked = { callbacks.onAttachClick() },
                    onRemoveAttachmentClicked = { callbacks.onRemoveAttachmentClick() },
                    onSayClicked = { callbacks.onSayClick() },
                    onMicClicked = { callbacks.onMicClick() },
                    onCloseClicked = { callbacks.onChatIconClick() },
                    theme = theme,
                    characterName = state.characterName,
                    isVoiceListening = state.isVoiceListening,
                    replyContextAuthor = state.characterName,
                    replyContextText = state.replyContextText,
                    onClearReplyContext = { callbacks.onClearReplyContext() }
                )
            } else if (isPerfSubmenu) {
                OverlayPerformancePanel(
                    performanceMode = state.performanceMode,
                    targetFps = state.targetFps,
                    hardwareBoost = state.hardwareBoost,
                    isTelemetryEnabled = state.isTelemetryEnabled,
                    onModeSelected = { callbacks.onPerformanceModeChange(it) },
                    onFpsChanged = { callbacks.onFpsSliderChange(it) },
                    onHardwareBoostToggle = { callbacks.onHardwareBoostToggle(it) },
                    onTelemetryToggle = { callbacks.onTelemetryToggle() },
                    onCloseClicked = { callbacks.onPerformanceIconClick() },
                    theme = theme,
                    characterName = state.characterName,
                    modifier = Modifier.debugBounds(state.isTelemetryEnabled, "PerformancePanel", Color.Yellow)
                )
            }
        }
    }
}

/**
 * Canonical Tray Icon Cell (`36x36.dp`, ZERO resting background circle — circular fill appears ONLY
 * when active, hovered, or pressed!).
 */
@OptIn(ExperimentalFoundationApi::class, ExperimentalComposeUiApi::class)
@Composable
fun TrayMinimalIconButton(
    vectorName: String? = null,
    imageVector: ImageVector? = null,
    label: String,
    accentTint: Color,
    isActive: Boolean = false,
    badgeCount: Int = 0,
    badgeText: String? = null,
    theme: CompanionTheme,
    modifier: Modifier = Modifier,
    onHoverOrPress: (String?) -> Unit,
    onClick: () -> Unit
) {
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()
    var isHovered by remember { mutableStateOf(false) }

    LaunchedEffect(isPressed) {
        if (isPressed) {
            onHoverOrPress(label)
        }
    }

    val scaleFactor by animateFloatAsState(
        targetValue = if (isPressed) 0.90f else 1.0f,
        animationSpec = spring(
            dampingRatio = Spring.DampingRatioMediumBouncy,
            stiffness = Spring.StiffnessMediumLow
        ),
        label = "tray_cell_scale"
    )

    // Strictly Color.Transparent at rest — circular fill ONLY when active, hovered, or pressed!
    val bgColor = when {
        isActive -> theme.trayActiveBg
        isPressed || isHovered -> theme.trayHoverBg
        else -> Color.Transparent
    }

    val iconColor = when {
        isActive -> accentTint
        isPressed || isHovered -> theme.panelTextPrimary
        else -> theme.trayIconIdle
    }

    Box(
        modifier = modifier
            .size(36.dp)
            .graphicsLayer {
                scaleX = scaleFactor
                scaleY = scaleFactor
            }
            .clip(CircleShape)
            .background(bgColor)
            .pointerInteropFilter { event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_HOVER_ENTER, MotionEvent.ACTION_HOVER_MOVE -> {
                        if (!isHovered) {
                            isHovered = true
                            onHoverOrPress(label)
                        }
                    }
                    MotionEvent.ACTION_HOVER_EXIT -> {
                        if (isHovered) {
                            isHovered = false
                            onHoverOrPress(null)
                        }
                    }
                }
                false
            }
            .combinedClickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = { onClick() },
                onLongClick = { onHoverOrPress(label) }
            ),
        contentAlignment = Alignment.Center
    ) {
        if (vectorName != null) {
            CompanionVectorIcon(
                name = vectorName,
                color = iconColor,
                size = 18.dp,
                modifier = Modifier.size(18.dp)
            )
        } else if (imageVector != null) {
            Icon(
                imageVector = imageVector,
                contentDescription = label,
                tint = iconColor,
                modifier = Modifier.size(18.dp)
            )
        }

        if (badgeCount > 0) {
            val countStr = if (badgeCount > 9) "9+" else badgeCount.toString()
            Box(
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .offset(x = (-1).dp, y = 1.dp)
                    .size(14.dp)
                    .clip(CircleShape)
                    .background(CompanionTheme.EmeraldBadgeColor),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = countStr,
                    fontSize = if (countStr.length > 1) 7.5.sp else 8.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = Color.White,
                    lineHeight = 9.sp,
                    textAlign = TextAlign.Center,
                    maxLines = 1
                )
            }
        } else if (!badgeText.isNullOrBlank()) {
            Box(
                modifier = Modifier
                    .align(Alignment.BottomEnd)
                    .padding(bottom = 1.dp, end = 1.dp)
                    .clip(RoundedCornerShape(4.dp))
                    .background(theme.trayActiveBg)
                    .padding(horizontal = 2.5.dp, vertical = 0.5.dp)
            ) {
                Text(
                    text = badgeText,
                    fontSize = 6.5.sp,
                    fontWeight = FontWeight.ExtraBold,
                    color = theme.accentColor,
                    lineHeight = 7.sp,
                    maxLines = 1
                )
            }
        }
    }
}

/**
 * UnifiedActionTrayContainer (Shell UI Rig L4 / L6 — Locked 126.dp Two-Tone Outward-Expanding 3-Button-High Tray).
 *
 * 1:1 parity with `GhostNShell 2.0/apps/shell_ui_rig/public/js/components/rail_and_tray.js`:
 *  - Locked `126.dp` height (`23.dp` corner radius), zero borders, zero divider lines!
 *  - Darker `46x126.dp` Spine (`theme.wingSpineBg`) hugging shell: `[Talk, Vision, 8-tooth Settings]`
 *  - Slightly lighter Outward Drawer (`theme.wingExpandedBg`, NO `×` close button, NO resting circles):
 *      * Vision `2x3` (`132x126.dp` total): `[Voice Command, Screen Snap, Attach File | Live Share, 8s Clip, Visual Scan]`
 *      * Settings `3x3` (`172x126.dp` total): `[Signature, Pin Spot, Snooze | Size (75%/100%/145%), Living Light, Theme | Drop Treat, Center, Dismiss]`
 *  - Reverses Spine/Drawer horizontal order on `left-wing` (`isOnRightHalf == true`) so Spine hugs shell and Drawer expands leftward!
 *  - Floating `22.dp` micro-tooltip pill above tray on hover / long-press preview.
 */
@Composable
fun UnifiedActionTrayContainer(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    isOnRightHalf: Boolean,
    includeTooltipHeadroom: Boolean = true,
    modifier: Modifier = Modifier
) {
    val theme = state.theme
    val isTrayExpanded = state.showTray
    val activeDrawerMode = if (state.trayMode.equals("VISION", ignoreCase = true)) "VISION" else "SETTINGS"

    var tooltipLabel by remember { mutableStateOf<String?>(null) }
    val coroutineScope = rememberCoroutineScope()
    var tooltipClearJob by remember { mutableStateOf<Job?>(null) }

    fun updateTooltip(label: String?) {
        tooltipClearJob?.cancel()
        if (label != null) {
            tooltipLabel = label
            tooltipClearJob = coroutineScope.launch {
                delay(1800)
                tooltipLabel = null
            }
        } else {
            tooltipLabel = null
        }
    }

    val trayShape = RoundedCornerShape(OverlayGeometry.ActionTrayCornerRadius)
    val isMuted = state.muteLevel.equals("MUTE", ignoreCase = true) ||
        state.muteLevel.equals("MUTE_ALL", ignoreCase = true) ||
        state.muteLevel.equals("MUTED", ignoreCase = true)
    val unreadBadgeCount = if (isMuted || state.doNotDisturb) 0 else state.unreadCount

    val tooltipPillContent = @Composable {
        androidx.compose.animation.AnimatedVisibility(
            visible = !tooltipLabel.isNullOrBlank(),
            enter = fadeIn(tween(120)),
            exit = fadeOut(tween(110))
        ) {
            Box(
                modifier = Modifier
                    .height(22.dp)
                    .shadow(elevation = 6.dp, shape = CircleShape, spotColor = Color.Black.copy(alpha = 0.28f))
                    .clip(CircleShape)
                    .background(theme.bubbleBg)
                    .padding(horizontal = 9.dp),
                contentAlignment = Alignment.Center
            ) {
                Text(
                    text = tooltipLabel.orEmpty(),
                    color = theme.bubbleText,
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis
                )
            }
        }
    }

    Box(
        modifier = modifier.wrapContentSize(),
        contentAlignment = Alignment.TopCenter
    ) {
        Column(
            modifier = Modifier.wrapContentSize(),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (includeTooltipHeadroom) {
                // Unclipped 28.dp top headroom for floating 22.dp micro-tooltip pill
                Box(
                    modifier = Modifier.height(OverlayGeometry.TrayTooltipHeadroom),
                    contentAlignment = Alignment.TopCenter
                ) {
                    tooltipPillContent()
                }
            }

            // Locked 126.dp Two-Tone Matte-Velvet Liquid Glass Wing (Zero Borders, Zero Divider Line)
            Row(
            modifier = Modifier
                .height(OverlayGeometry.ActionTrayHeight)
                .shadow(
                    elevation = 12.dp,
                    shape = trayShape,
                    spotColor = Color.Black.copy(alpha = 0.36f)
                )
                .clip(trayShape)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {}
                ),
            verticalAlignment = Alignment.CenterVertically
        ) {
            val spineSection = @Composable {
                Column(
                    modifier = Modifier
                        .width(OverlayGeometry.ActionDockWidth)
                        .fillMaxHeight()
                        .background(theme.wingSpineBg),
                    verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                    horizontalAlignment = Alignment.CenterHorizontally
                ) {
                    // 1. Talk (with unread emerald count badge when unreadCount > 0)
                    val talkActive = state.activeSubmenu == "TALK"
                    TrayMinimalIconButton(
                        vectorName = "tray_talk",
                        label = if (unreadBadgeCount > 0) "Read Message ($unreadBadgeCount)" else "Talk",
                        accentTint = theme.accentColor,
                        isActive = talkActive,
                        badgeCount = unreadBadgeCount,
                        theme = theme,
                        onHoverOrPress = ::updateTooltip,
                        onClick = { callbacks.onChatIconClick() }
                    )

                    // 2. Vision (toggles inline 2x3 Vision drawer)
                    val visionActive = (isTrayExpanded && activeDrawerMode == "VISION") ||
                        state.isVisionActive || state.isLiveShareActive
                    TrayMinimalIconButton(
                        vectorName = "tray_vision",
                        label = "Multimodal",
                        accentTint = if (state.isVisionActive || state.isLiveShareActive) {
                            CompanionTheme.EmeraldBadgeColor
                        } else {
                            theme.accentColor
                        },
                        isActive = visionActive,
                        theme = theme,
                        onHoverOrPress = ::updateTooltip,
                        onClick = { callbacks.onVisionIconClick() }
                    )

                    // 3. 8-Tooth Gear Settings (toggles inline 3x3 Settings drawer)
                    val settingsActive = isTrayExpanded && activeDrawerMode == "SETTINGS"
                    TrayMinimalIconButton(
                        vectorName = "tray_controls",
                        label = "Controls",
                        accentTint = theme.accentColor,
                        isActive = settingsActive,
                        theme = theme,
                        onHoverOrPress = ::updateTooltip,
                        onClick = { callbacks.onSettingsIconClick() }
                    )
                }
            }

            val drawerSection = @Composable {
                AnimatedVisibility(
                    visible = isTrayExpanded,
                    enter = fadeIn(tween(150)) + expandHorizontally(
                        animationSpec = tween(180, easing = FastOutSlowInEasing),
                        expandFrom = if (isOnRightHalf) Alignment.End else Alignment.Start
                    ),
                    exit = fadeOut(tween(120)) + shrinkHorizontally(
                        animationSpec = tween(140, easing = FastOutSlowInEasing),
                        shrinkTowards = if (isOnRightHalf) Alignment.End else Alignment.Start
                    )
                ) {
                    if (activeDrawerMode == "VISION") {
                        // Vision 2x3 Drawer (86.dp drawer + 46.dp spine = 132.dp total width, 126.dp height)
                        Row(
                            modifier = Modifier
                                .width(86.dp)
                                .fillMaxHeight()
                                .background(theme.wingExpandedBg)
                                .padding(horizontal = 5.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // Column 0: [Voice Command, Screen Snap, Attach File]
                            Column(
                                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                TrayMinimalIconButton(
                                    vectorName = "mic",
                                    label = if (state.isVoiceListening) "Stop Voice" else "Voice Command",
                                    accentTint = Color(0xFFEF4444),
                                    isActive = state.isVoiceListening,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onMicClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "camera",
                                    label = "Screen Snap",
                                    accentTint = theme.accentColor,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onTakeScreenshotClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "attach",
                                    label = "Attach File",
                                    accentTint = theme.accentColor,
                                    isActive = state.attachedImageBitmap != null,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onAttachClick() }
                                )
                            }

                            // Column 1: [Live Share, 8s Clip, Visual Scan]
                            Column(
                                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                val liveActive = state.isLiveShareActive || state.isVisionActive
                                TrayMinimalIconButton(
                                    vectorName = "live_share",
                                    label = if (liveActive) "Stop Live Share" else "Live Share",
                                    accentTint = CompanionTheme.EmeraldBadgeColor,
                                    isActive = liveActive,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onLiveShareToggleClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "clip_8s",
                                    label = "8s Clip",
                                    accentTint = Color(0xFFF59E0B),
                                    isActive = state.isRecordingClip,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onClip8sClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "visual_scan",
                                    label = "Visual Scan",
                                    accentTint = theme.accentColor,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onVisualScanClick() }
                                )
                            }
                        }
                    } else {
                        // Settings 3x3 Drawer (126.dp drawer + 46.dp spine = 172.dp total width, 126.dp height)
                        val rigPct = CompanionTheme.formatRelativeRigPercent(state.sizeScale)
                        val treatTitle = state.activeTreatKind.replaceFirstChar { it.uppercase() }

                        Row(
                            modifier = Modifier
                                .width(126.dp)
                                .fillMaxHeight()
                                .background(theme.wingExpandedBg)
                                .padding(horizontal = 5.dp),
                            horizontalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterHorizontally),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            // Column 0: [1-shot Signature reaction, Pin Spot, Snooze (moon)]
                            Column(
                                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                TrayMinimalIconButton(
                                    vectorName = "signature",
                                    label = "Signature",
                                    accentTint = theme.accentColor,
                                    isActive = !state.customActionName.isNullOrBlank(),
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onSignatureClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "pin",
                                    label = if (state.isDocked) "Unpin Spot" else "Pin Spot",
                                    accentTint = Color(0xFFF59E0B),
                                    isActive = state.isDocked,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onPinClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "snooze",
                                    label = "Snooze",
                                    accentTint = Color(0xFFA78BFA),
                                    isActive = state.isSnoozed,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onSnoozeToggle() }
                                )
                            }

                            // Column 1: [Size (75%/100%/145%), Living Light, Theme]
                            Column(
                                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                TrayMinimalIconButton(
                                    vectorName = "size",
                                    label = "Size ($rigPct)",
                                    accentTint = theme.accentColor,
                                    badgeText = rigPct,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onSizeCycleClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "sparkle",
                                    label = if (state.isLightingEnabled) "Living Light: On" else "Living Light: Off",
                                    accentTint = Color(0xFFA78BFA),
                                    isActive = state.isLightingEnabled,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onLightingToggle() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "theme_palette",
                                    label = "Theme (${theme.displayName})",
                                    accentTint = theme.accentColor,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onThemeToggle() }
                                )
                            }

                            // Column 2: [Drop Treat (Meat/Coin/Cake), Center, Dismiss]
                            Column(
                                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
                                horizontalAlignment = Alignment.CenterHorizontally
                            ) {
                                TrayMinimalIconButton(
                                    vectorName = "treat_${state.activeTreatKind}",
                                    label = "Drop $treatTitle",
                                    accentTint = Color(0xFFF59E0B),
                                    isActive = state.droppedCollectibleKind != null,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onDropTreatClick() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "center",
                                    label = "Center",
                                    accentTint = theme.accentColor,
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onResetPosition() }
                                )
                                TrayMinimalIconButton(
                                    vectorName = "dismiss",
                                    label = "Dismiss",
                                    accentTint = Color(0xFFEF4444),
                                    theme = theme,
                                    onHoverOrPress = ::updateTooltip,
                                    onClick = { callbacks.onPowerOff() }
                                )
                            }
                        }
                    }
                }
            }

            // On left-wing (isOnRightHalf == true), Spine hugs shell on the RIGHT and Drawer expands LEFTWARD!
            if (isOnRightHalf) {
                drawerSection()
                spineSection()
            } else {
                spineSection()
                drawerSection()
            }
        }
        }

        if (!includeTooltipHeadroom) {
            Box(
                modifier = Modifier
                    .align(Alignment.TopCenter)
                    .padding(top = 2.dp)
                    .zIndex(10f),
                contentAlignment = Alignment.TopCenter
            ) {
                tooltipPillContent()
            }
        }
    }
}
