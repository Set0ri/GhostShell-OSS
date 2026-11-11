package com.example.ui.components.overlay

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentHeight
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntOffset
import androidx.compose.ui.unit.dp
import com.example.tinyavatar.debugBounds

/**
 * MascotDialogWing
 *
 * Modular container for L2 Minimal Companion Speech Modal and L5 Antigravity-Style Talk Composer:
 *  - Standalone L2 Mode (`activeSubmenu != "TALK"`): `max-width: 248.dp` positioned `15.dp` above crown
 *    (or glided to opposite side / vertical-stack fallback in Variant B when 3-Button Tray is open!).
 *  - Paired L2 + L5 Mode (`activeSubmenu == "TALK"`): `288.dp` 1:1 width with `OverlaySpeechBubble`
 *    stacked `7.dp` above `OverlayTalkPanel` while keeping L2 visible above it!
 */
@Composable
fun MascotDialogWing(
    state: ShellRenderState,
    callbacks: ShellRenderCallbacks,
    mascotLeftDp: Dp,
    mascotTopDp: Dp,
    mascotSizeDp: Dp,
    isOnBottomHalf: Boolean,
    isTrayOnRight: Boolean = state.windowState.isTrayOnRight,
    modifier: Modifier = Modifier
) {
    val theme = state.theme
    val density = LocalDensity.current
    val configuration = LocalConfiguration.current
    val screenWidthDp = configuration.screenWidthDp.dp
    val screenHeightDp = configuration.screenHeightDp.dp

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

    var dialogHeightPx by remember { mutableIntStateOf(0) }
    val defaultHeightDp = when {
        isPairedTalk && showSpeechBubble -> OverlayGeometry.SpeechBubbleHeight + OverlayGeometry.PairedChatGap + OverlayGeometry.TalkPanelHeight
        isPairedTalk -> OverlayGeometry.TalkPanelHeight
        isPerfSubmenu -> OverlayGeometry.PerformancePanelHeight
        else -> OverlayGeometry.SpeechBubbleHeight
    }

    val mascotXPx = with(density) { mascotLeftDp.roundToPx() }
    val mascotYPx = with(density) { mascotTopDp.roundToPx() }
    val mascotSizePx = with(density) { mascotSizeDp.roundToPx() }
    val dialogWidthPx = with(density) { activeColumnWidth.roundToPx() }
    val effectiveHeightPx = if (dialogHeightPx > 0) dialogHeightPx else with(density) { defaultHeightDp.roundToPx() }

    val trayWidthDp = OverlayGeometry.trayTotalWidthDp(state.trayMode, state.showTray)
    val trayWidthPx = with(density) { trayWidthDp.roundToPx() }
    val trayHeightPx = with(density) { OverlayGeometry.ActionTrayHeight.roundToPx() }
    val gapPx = with(density) { OverlayGeometry.ElementGap.roundToPx() }
    val safePadPx = with(density) { OverlayGeometry.WindowPadding.roundToPx() }
    val screenWidthPx = with(density) { screenWidthDp.roundToPx() }
    val screenHeightPx = with(density) { screenHeightDp.roundToPx() }

    val rawTrayX = if (isTrayOnRight) mascotXPx + mascotSizePx + gapPx else mascotXPx - trayWidthPx - gapPx
    val trayX = rawTrayX.coerceIn(safePadPx, (screenWidthPx - trayWidthPx - safePadPx).coerceAtLeast(safePadPx))
    val trayY = (mascotYPx + (mascotSizePx - trayHeightPx) / 2).coerceIn(
        safePadPx,
        (screenHeightPx - trayHeightPx - safePadPx).coerceAtLeast(safePadPx)
    )

    val placement = OverlayGeometry.solveDialogPlacement(
        mascotX = mascotXPx,
        mascotY = mascotYPx,
        mascotVisualSizePx = mascotSizePx,
        dialogWidthPx = dialogWidthPx,
        dialogHeightPx = effectiveHeightPx,
        showMenu = state.showMenu,
        isPairedTalk = isPairedTalk || isPerfSubmenu,
        isTrayOnRight = isTrayOnRight,
        trayX = trayX,
        trayY = trayY,
        trayWidthPx = trayWidthPx,
        trayHeightPx = trayHeightPx,
        safeLeftPx = safePadPx,
        safeTopPx = safePadPx,
        safeRightPx = screenWidthPx - safePadPx,
        safeBottomPx = screenHeightPx - safePadPx,
        crownGapPx = with(density) { OverlayGeometry.BubbleCrownGap.roundToPx() },
        variantBClearancePx = with(density) { OverlayGeometry.VariantBLateralClearance.roundToPx() },
        verticalStackTrayGapPx = with(density) { OverlayGeometry.VerticalStackTrayGap.roundToPx() },
        cornerSafePx = with(density) { 26.dp.toPx() },
        headCrownOffsetPx = with(density) { OverlayGeometry.headCrownOffsetDp(mascotSizeDp, state.profile.selectedShellId).roundToPx() }
    )

    val tailOffsetDp = with(density) { placement.tailOffsetPx.toDp().value }

    Box(
        modifier = modifier
            .offset { IntOffset(placement.xPx, placement.yPx) }
            .width(activeColumnWidth)
            .wrapContentHeight()
            .onSizeChanged { size ->
                if (size.height > 0) {
                    dialogHeightPx = size.height
                    callbacks.onBubbleSizeChanged(size.width, size.height)
                }
            }
            .debugBounds(state.isTelemetryEnabled, "Dialog Wing Container", Color.Green)
    ) {
        Column(
            modifier = Modifier
                .width(activeColumnWidth)
                .wrapContentHeight(),
            verticalArrangement = Arrangement.Top,
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (showSpeechBubble) {
                OverlaySpeechBubble(
                    visible = state.showBubble,
                    text = state.bubbleSpeechText,
                    author = state.characterName,
                    onClose = { callbacks.onCloseBubble() },
                    theme = theme,
                    tailOffsetDp = tailOffsetDp,
                    isTailOnTop = placement.isTailOnTop,
                    isPairedWithTalk = isPairedTalk,
                    isThinking = state.loadingBrainSpeech && state.bubbleSpeechText.isBlank(),
                    onReply = { callbacks.onReplyBubbleClick() },
                    onHoverChanged = { callbacks.onBubbleHoverChanged(it) }
                )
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
